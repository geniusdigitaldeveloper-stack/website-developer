#!/usr/bin/env node
// =====================================================================
// Pemantau KPM — Sistem Pemarkahan Akademik
// ---------------------------------------------------------------------
// Menyemak sumber rasmi KPM (dan sumber sekunder) untuk jadual julat gred
// UASA / Matriks Pembelajaran, kemudian menulis public/kpm-watch.json.
// Panel Admin membaca fail ini, membandingkannya dengan skim AKTIF dalam
// Firestore dan memberi amaran + butang "guna julat baharu" kepada admin.
//
// Dijalankan setiap minggu oleh .github/workflows/kpm-watch.yml
//   node scripts/kpm-watch.mjs                 # semak sumber dalam talian
//   node scripts/kpm-watch.mjs --fixtures dir  # guna fail tempatan <id>.html|pdf
//   node scripts/kpm-watch.mjs --force-write   # tulis walaupun tiada perubahan
//
// Nota: Lembaga Peperiksaan tidak menerbitkan julat gred SPM yang tetap
// (sempadan gred ditetapkan setiap tahun), jadi skala SPM tidak dipantau.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DEFAULT_GRADING } from '../src/lib/kpm.js';
import { diffBands } from '../src/lib/kpmCompare.js';
import { htmlToText, detectSchemes, pdfToText } from './kpm-watch-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UA = 'Mozilla/5.0 (compatible; kpm-watch/1.0)';
const HEARTBEAT_DAYS = 28;

export const SOURCES = [
  {
    id: 'moe-uasa',
    name: 'KPM — Panduan Pengurusan dan Pentadbiran UASA (PDF rasmi, perkara 11.3)',
    url: 'https://www.moe.gov.my/storage/files/shares/pentaksiran-berasaskan-sekolah/5.%20Panduan%20Pengurusan%20dan%20Pentadbiran%20UASA%20&%20FAQ%20UASA.pdf',
    type: 'pdf',
    official: true,
    expects: ['uasa']
  },
  {
    id: 'p360-uasa',
    name: 'Pendidikan360 — Gred UASA',
    url: 'https://pendidikan360.my/gred-uasa/',
    type: 'html',
    official: false,
    expects: ['uasa']
  },
  {
    id: 'p360-mpt4',
    name: 'Pendidikan360 — Matriks Pembelajaran Tahun 4 (MPT4)',
    url: 'https://pendidikan360.my/matriks-pembelajaran-tahun-4/',
    type: 'html',
    official: false,
    expects: ['uasa']
  }
];

function args(argv) {
  const out = { out: path.join(ROOT, 'public', 'kpm-watch.json'), fixtures: null, forceWrite: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') out.out = path.resolve(argv[++i]);
    else if (argv[i] === '--fixtures') out.fixtures = path.resolve(argv[++i]);
    else if (argv[i] === '--force-write') out.forceWrite = true;
  }
  return out;
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const normText = (t) => String(t).replace(/\s+/g, ' ').trim().toLowerCase();

async function download(src) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const res = await fetch(src.url, {
        redirect: 'follow',
        signal: ctrl.signal,
        headers: { 'user-agent': UA, accept: src.type === 'pdf' ? 'application/pdf,*/*;q=0.8' : 'text/html,*/*;q=0.8' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('Gagal memuat turun');
}

async function readSource(src, fixtures) {
  let buf;
  if (fixtures) {
    const f = path.join(fixtures, `${src.id}.${src.type}`);
    if (!fs.existsSync(f)) throw new Error('fixture tiada');
    buf = fs.readFileSync(f);
  } else {
    buf = await download(src);
  }
  return src.type === 'pdf' ? pdfToText(buf) : htmlToText(buf.toString('utf8'));
}

function mostCommon(list) {
  const counts = new Map();
  for (const bands of list) {
    const k = JSON.stringify(bands);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let best = null;
  let n = 0;
  for (const [k, c] of counts) if (c > n) [best, n] = [k, c];
  return best ? JSON.parse(best) : null;
}

export async function runWatch({ fixtures = null, previous = null, baseline = DEFAULT_GRADING, sources = SOURCES } = {}) {
  const prevSources = new Map((previous?.sources || []).map((s) => [s.id, s]));
  const results = [];
  for (const src of sources) {
    const r = { id: src.id, name: src.name, url: src.url, official: src.official, ok: false, error: null, found: [], matches: {} };
    try {
      const text = await readSource(src, fixtures);
      const { found } = detectSchemes(text);
      r.ok = true;
      r.found = Object.keys(found);
      r.bands = found;
      for (const id of src.expects) {
        if (found[id]) r.matches[id] = diffBands(baseline.schemes[id]?.bands || [], found[id]).length === 0;
        else r.matches[id] = null;
      }
      if (src.official) r.textHash = sha(normText(text)).slice(0, 16);
    } catch (e) {
      r.error = String(e?.message || e).slice(0, 200);
      const p = prevSources.get(src.id);
      if (p?.textHash) {
        r.textHash = p.textHash;
        r.stale = true;
      }
    }
    results.push(r);
  }

  // Konsensus: sumber rasmi diutamakan; jika tiada, sumber sekunder paling kerap.
  const detected = {};
  const notes = [];
  for (const id of Object.keys(baseline.schemes)) {
    const official = results.find((r) => r.official && r.bands?.[id]);
    const all = results.filter((r) => r.bands?.[id]).map((r) => r.bands[id]);
    if (official) detected[id] = official.bands[id];
    else if (all.length) detected[id] = mostCommon(all);
    else if (previous?.detected?.[id]) {
      detected[id] = previous.detected[id];
      notes.push(`${id.toUpperCase()}: tiada sumber berjaya dibaca kali ini — guna hasil semakan lepas.`);
    }
    if (new Set(all.map((b) => JSON.stringify(b))).size > 1) notes.push(`${id.toUpperCase()}: sumber tidak sepakat — sila semak manual.`);
  }

  const changes = [];
  for (const [id, bands] of Object.entries(detected)) {
    for (const c of diffBands(baseline.schemes[id]?.bands || [], bands)) changes.push({ scheme: id, ...c });
  }

  const officialHashes = Object.fromEntries(results.filter((r) => r.official && r.textHash).map((r) => [r.id, r.textHash]));
  const docChanged = results.some((r) => r.official && r.textHash && !r.stale && prevSources.get(r.id)?.textHash && prevSources.get(r.id).textHash !== r.textHash);
  if (docChanged) notes.push('Dokumen rasmi KPM telah dikemas kini sejak semakan lepas — sila baca semula dokumen tersebut.');

  const okCount = results.filter((r) => r.ok).length;
  let status = 'ok';
  if (!okCount) status = 'error';
  else if (changes.length) status = 'changed';
  else if (docChanged || notes.some((n) => n.includes('tidak sepakat'))) status = 'review';

  const hash = sha(JSON.stringify({ detected, officialHashes })).slice(0, 16);
  const summary =
    status === 'ok'
      ? 'Tiada perubahan: julat gred dalam sumber sepadan dengan skim KPM semasa.'
      : status === 'changed'
        ? `Perubahan julat gred dikesan (${changes.length} gred berbeza daripada skim ${baseline.version}).`
        : status === 'review'
          ? 'Perlu semakan admin: ' + notes.join(' ')
          : 'Semua sumber gagal dibaca — cuba lagi kemudian.';

  return {
    schema: 1,
    generator: 'sistem-pemarkahan-akademik/scripts/kpm-watch.mjs',
    checkedAt: new Date().toISOString(),
    baselineVersion: baseline.version,
    status,
    hash,
    summary,
    detected,
    changes,
    notes,
    sources: results.map(({ bands, ...r }) => r)
  };
}

function meaningful(report) {
  if (!report) return '';
  return JSON.stringify({
    status: report.status,
    hash: report.hash,
    notes: report.notes,
    sources: (report.sources || []).map((s) => [s.id, s.ok, s.found, s.matches, s.textHash || null])
  });
}

function ghOutput(pairs) {
  const f = process.env.GITHUB_OUTPUT;
  if (!f) return;
  fs.appendFileSync(f, Object.entries(pairs).map(([k, v]) => `${k}=${String(v).replace(/\n/g, ' ')}`).join('\n') + '\n');
}

function ghSummary(report) {
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (!f) return;
  const lines = [
    `## Pemantau KPM — ${report.status.toUpperCase()}`,
    '',
    report.summary,
    '',
    '| Sumber | Status | Jadual dikesan | Sepadan skim semasa |',
    '|---|---|---|---|',
    ...report.sources.map((s) => `| [${s.name}](${s.url}) | ${s.ok ? 'OK' : `Gagal: ${s.error}`} | ${s.found.join(', ') || '—'} | ${Object.entries(s.matches).map(([k, v]) => `${k}: ${v === null ? 'tiada jadual' : v ? 'ya' : 'TIDAK'}`).join(', ') || '—'} |`)
  ];
  if (report.changes.length) {
    lines.push('', '| Skim | Gred | Semasa | Dikesan |', '|---|---|---|---|', ...report.changes.map((c) => `| ${c.scheme} | ${c.grade} | ${c.from || '—'} | ${c.to || '—'} |`));
  }
  fs.appendFileSync(f, lines.join('\n') + '\n');
}

async function main() {
  const opt = args(process.argv.slice(2));
  let previous = null;
  try {
    previous = JSON.parse(fs.readFileSync(opt.out, 'utf8'));
  } catch {
    previous = null;
  }
  const report = await runWatch({ fixtures: opt.fixtures, previous });
  const ageDays = previous?.checkedAt ? (Date.now() - Date.parse(previous.checkedAt)) / 86400000 : Infinity;
  const changed = meaningful(report) !== meaningful(previous);
  const write = opt.forceWrite || changed || !(ageDays < HEARTBEAT_DAYS);
  if (write) {
    fs.mkdirSync(path.dirname(opt.out), { recursive: true });
    fs.writeFileSync(opt.out, JSON.stringify(report, null, 2) + '\n');
  }
  const alert = (report.status === 'changed' || report.status === 'review') && report.hash !== previous?.hash;
  ghOutput({ status: report.status, hash: report.hash, written: write, alert });
  ghSummary(report);
  console.log(`[kpm-watch] ${report.status} · ${report.summary} · hash ${report.hash} · ${write ? 'laporan ditulis' : 'tiada perubahan untuk ditulis'}`);
  for (const s of report.sources) console.log(`  - ${s.id}: ${s.ok ? `OK (${s.found.join(', ') || 'tiada jadual'})` : `GAGAL ${s.error}`}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error('[kpm-watch] ralat:', e);
    process.exitCode = 1;
  });
}
