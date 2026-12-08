// Pengesan jadual gred KPM daripada teks halaman web / PDF.
// Digunakan oleh scripts/kpm-watch.mjs (GitHub Action) dan ujian unit.
import { gradeRank } from '../src/lib/kpmCompare.js';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', minus: '−', percnt: '%' };

export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    const v = ENTITIES[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}

/** HTML → teks; setiap baris jadual (<tr>) menjadi satu baris teks. */
export function htmlToText(html) {
  const s = String(html || '')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(td|th)\s*>/gi, ' | ')
    .replace(/<(br|hr)\b[^>]*>/gi, '\n')
    .replace(/<\/(p|li|tr|h[1-6]|div|table|thead|tbody|section|article|blockquote|pre|dd|dt|caption)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(s)
    .split('\n')
    .map((l) => l.replace(/[\s ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

const RANGE_RE = /(^|[^\d.,])(\d{1,3})\s*%?[\s|]*(?:-|–|—|−|~|hingga|sehingga|to|ke)[\s|]*(\d{1,3})\s*%?(?![\d])/gi;
const GRADE_RE = /(^|[\s|(:\[])(A\+|A-|A−|A|B\+|B|C\+|C|D|E|F|G)(?=$|[\s|),.:;\]])/g;

function gradeTokens(text, offset) {
  const out = [];
  GRADE_RE.lastIndex = 0;
  let m;
  while ((m = GRADE_RE.exec(text))) {
    out.push({ grade: m[2].replace('−', '-'), index: offset + m.index + m[1].length });
    if (GRADE_RE.lastIndex === m.index) GRADE_RE.lastIndex++;
  }
  return out;
}

/** Calon julat gred dalam satu baris, cth. "82 - 100 | A | Cemerlang" atau "A: 82–100". */
export function lineCandidates(line) {
  const ranges = [];
  RANGE_RE.lastIndex = 0;
  let m;
  while ((m = RANGE_RE.exec(line))) {
    const a = Number(m[2]);
    const b = Number(m[3]);
    const start = m.index + m[1].length;
    ranges.push({ start, end: RANGE_RE.lastIndex, min: Math.min(a, b), max: Math.max(a, b) });
  }
  if (!ranges.length) return [];
  const grades = gradeTokens(line, 0);
  if (!grades.length) return [];
  // Format: gred dahulu ("A 82–100") atau julat dahulu ("82–100 A")?
  const gradeFirst = grades[0].index < ranges[0].start;
  const out = [];
  ranges.forEach((r, i) => {
    if (r.max > 100) return;
    let g = null;
    if (gradeFirst) {
      const lo = i === 0 ? -1 : ranges[i - 1].end;
      const inGap = grades.filter((t) => t.index >= lo && t.index < r.start);
      g = inGap[inGap.length - 1] || null;
    } else {
      const hi = i === ranges.length - 1 ? Infinity : ranges[i + 1].start;
      g = grades.find((t) => t.index >= r.end && t.index < hi) || null;
    }
    if (g) out.push({ grade: g.grade, min: r.min, max: r.max });
  });
  return out;
}

export function extractCandidates(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) out.push(...lineCandidates(line));
  return out;
}

/** Himpun calon menjadi jadual lengkap 0–100 yang bersambung (tertib menaik atau menurun). */
export function assembleTables(cands) {
  const tables = [];
  const seen = new Set();
  for (let i = 0; i < cands.length; i++) {
    const c0 = cands[i];
    // Tertib menurun: 100 → 0
    if (c0.max === 100) {
      const t = [c0];
      for (let j = i + 1; j < cands.length && t.length < 12; j++) {
        const prev = t[t.length - 1];
        const c = cands[j];
        if (c.max === prev.min - 1 && gradeRank(c.grade) > gradeRank(prev.grade)) {
          t.push(c);
          if (c.min === 0) break;
        } else if (c.max === 100) break;
      }
      if (t.length >= 4 && t[t.length - 1].min === 0) {
        const key = JSON.stringify(t);
        if (!seen.has(key)) {
          seen.add(key);
          tables.push(t);
        }
      }
    }
    // Tertib menaik: 0 → 100
    if (c0.min === 0) {
      const t = [c0];
      for (let j = i + 1; j < cands.length && t.length < 12; j++) {
        const prev = t[t.length - 1];
        const c = cands[j];
        if (c.min === prev.max + 1 && gradeRank(c.grade) < gradeRank(prev.grade)) {
          t.push(c);
          if (c.max === 100) break;
        } else if (c.min === 0) break;
      }
      if (t.length >= 4 && t[t.length - 1].max === 100) {
        const desc = [...t].reverse();
        const key = JSON.stringify(desc);
        if (!seen.has(key)) {
          seen.add(key);
          tables.push(desc);
        }
      }
    }
  }
  return tables;
}

/** Kenal pasti jenis jadual: 'uasa' (A–F) atau 'spm' (A+ … G). */
export function classifyTable(t) {
  const grades = t.map((b) => b.grade);
  if (grades.includes('A+') || grades.includes('G')) return 'spm';
  if (grades.join(',') === 'A,B,C,D,E,F') return 'uasa';
  return null;
}

export function detectSchemes(text) {
  const tables = assembleTables(extractCandidates(text));
  const found = {};
  for (const t of tables) {
    const kind = classifyTable(t);
    if (kind && !found[kind]) found[kind] = t.map(({ grade, min, max }) => ({ grade, min, max }));
  }
  return { found, tables: tables.length };
}

/** Teks PDF (susunan baris dibina semula ikut koordinat y) — memerlukan pdfjs-dist. */
export async function pdfToText(data) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: new Uint8Array(data), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, verbosity: 0 });
  const doc = await task.promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const rows = [];
    for (const it of content.items) {
      if (!it.str || !it.str.trim()) continue;
      const y = it.transform[5];
      const x = it.transform[4];
      let row = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!row) {
        row = { y, items: [] };
        rows.push(row);
      }
      row.items.push({ x, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) lines.push(r.items.sort((a, b) => a.x - b.x).map((i) => i.s).join(' | '));
  }
  await task.destroy();
  return lines.join('\n');
}
