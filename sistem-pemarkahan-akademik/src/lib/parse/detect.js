// =====================================================================
// Pengesan automatik jadual markah
// Input : baris sel (array of arrays) daripada Excel/CSV/Word/PDF/OCR
// Output: draf import { subjects, rows, warnings, meta } untuk disemak guru
// Mengesan: nama murid, No. KP, jantina, markah, gred & Tahap Penguasaan
// =====================================================================
import { norm, parseNumber, parseTP, parseGrade, looksLikeName, isBlank, titleName, uid } from '../text.js';
import { matchSubject, subjectKeyFor, stripQualifiers } from '../subjects.js';

const NAME_HDR = /\b(nama|name|murid|pelajar|student|calon|nama penuh)\b/;
const NAME_HDR_EXCLUDE = /\b(sekolah|kelas|guru|bapa|ibu|penjaga|school|class|teacher|parent|subjek)\b/;
const IC_HDR = /\b(kp|ic|mykid|mykad|nric|kad pengenalan|no pengenalan|pengenalan|sijil lahir|no id|id murid|id pelajar)\b/;
const BIL_HDR = /^(bil|no|#|bilangan|num|nombor|n|nº|no bil)$/;
const GENDER_HDR = /^(jantina|gender|sex|l p|j|lp|jan)$/;
const CLASS_HDR = /^(kelas|class)$/;
const IGNORE_HDR = /\b(jumlah|total|purata|average|mean|kedudukan|rank|ranking|gps|gpk|gp|gpmp|keputusan|catatan|ulasan|komen|remark|remarks|status|lulus|gagal|kehadiran|attendance|bil a|bil lulus|bil mp|bilangan mp)\b/;
const QUAL_ONLY = new Set(['tp', 'markah', 'mark', 'marks', 'gred', 'grade', 'm', 'g', '%', 'skor', 'score', 'peratus', 'tahap penguasaan', 'tahap', 'penguasaan', 'pbd', 'tp pbd', 'markah %', 'markah peratus', 'pct', 'mp', 'k1', 'k2', 'kertas 1', 'kertas 2', 'paper 1', 'paper 2']);
const NOT_DATA_NAME = /^(jumlah|purata|bilangan|min|maks|peratus|total|average|disediakan|disemak|guru|tandatangan|catatan|gps|gpmp|lulus|gagal|nama|name)\b/;

/** Buang nombor indeks di hadapan nama: "2. Aina binti Musa" → "Aina binti Musa" */
function stripIndex(name) {
  return String(name || '').replace(/^\s*\d{1,3}\s*[.)]\s+(?=\S)/, '').trim();
}

function cellStr(c) {
  if (c === null || c === undefined) return '';
  return typeof c === 'string' ? c.trim() : String(c);
}

function isQualifierOnly(c) {
  const t = norm(c);
  if (!t) return false;
  if (QUAL_ONLY.has(t)) return true;
  return stripQualifiers(t) === '' && t.length <= 24;
}

function headerQualifier(h) {
  const t = ` ${norm(h)} `;
  if (/\s(k1|k2|kertas 1|kertas 2|paper 1|paper 2|kertas i|kertas ii)\s/.test(t)) return 'part';
  if (/\s(tp|tahap penguasaan|tahap|pbd|penguasaan)\s/.test(t)) return 'tp';
  if (/\s(gred|grade|g)\s/.test(t)) return 'grade';
  if (/\s(markah|mark|marks|skor|score|m|peratus|pct|%)\s/.test(t) || /%/.test(String(h))) return 'mark';
  return null;
}

function detectFull(h) {
  const s = String(h || '');
  const m = s.match(/(?:\/|penuh|full|out of|daripada|drpd|max|maks)\s*(\d{2,3})\b/i) || s.match(/\((\d{2,3})\)/) || s.match(/\[(\d{2,3})\]/);
  if (m) {
    const n = Number(m[1]);
    if (n >= 10 && n <= 300 && n !== 100) return n;
    if (n === 100) return 100;
  }
  return null;
}

function cleanHeaderName(h) {
  const s = String(h || '').replace(/\s+/g, ' ').trim();
  const stripped = s
    .replace(/\((?:\d{2,3}|%|markah|tp|gred)\)/gi, '')
    .replace(/\b(markah|mark|marks|gred|grade|tp|skor|score|peratus)\b/gi, '')
    .replace(/[\s\-_/:]+$/g, '')
    .replace(/^[\s\-_/:]+/g, '')
    .trim();
  return stripped || s;
}

function scoreHeaderRow(row) {
  let score = 0;
  let subj = 0;
  let qual = 0;
  let nums = 0;
  let nameHdr = false;
  for (const c of row) {
    if (isBlank(c)) continue;
    if (typeof c === 'number') {
      nums += 1;
      continue;
    }
    const t = norm(c);
    if (NAME_HDR.test(t) && !NAME_HDR_EXCLUDE.test(t) && !matchSubject(c)) {
      nameHdr = true;
      score += 4;
      continue;
    }
    if (matchSubject(c)) {
      subj += 1;
      score += 2;
      continue;
    }
    if (isQualifierOnly(c)) {
      qual += 1;
      score += 1;
      continue;
    }
    if (IC_HDR.test(t) || BIL_HDR.test(t) || GENDER_HDR.test(t) || IGNORE_HDR.test(t)) {
      score += 0.5;
      continue;
    }
    if (parseNumber(c) !== null) nums += 1;
  }
  score -= nums * 1.5;
  return { score, subj, qual, nums, nameHdr };
}

function profile(values) {
  const p = { n: 0, num: 0, int16: 0, tpStr: 0, grade: 0, alpha: 0, nameLike: 0, max: -Infinity, min: Infinity, gender: 0 };
  for (const v of values) {
    if (isBlank(v)) continue;
    p.n += 1;
    const s = cellStr(v);
    if (/^(tp|t)\s*[1-6]$/i.test(s)) {
      p.tpStr += 1;
      continue;
    }
    const x = parseNumber(v);
    if (x !== null) {
      p.num += 1;
      p.max = Math.max(p.max, x);
      p.min = Math.min(p.min, x);
      if (Number.isInteger(x) && x >= 1 && x <= 6) p.int16 += 1;
      continue;
    }
    if (/^(l|p|lelaki|perempuan|m|f|male|female)$/i.test(s)) p.gender += 1;
    if (parseGrade(s)) {
      p.grade += 1;
      continue;
    }
    if (looksLikeName(s)) p.nameLike += 1;
    p.alpha += 1;
  }
  return p;
}

function genderOf(v) {
  const s = norm(v);
  if (/^(l|lelaki|m|male)$/.test(s)) return 'L';
  if (/^(p|perempuan|f|female)$/.test(s)) return 'P';
  return '';
}

/** Gabung baris pengepala berlapis (subjek di atas, Markah/Gred/TP di bawah). */
function combineHeader(top, sub) {
  const len = Math.max(top.length, sub.length);
  const out = [];
  let lastSubject = '';
  for (let j = 0; j < len; j++) {
    const t = cellStr(top[j]);
    const s = cellStr(sub[j]);
    if (t) {
      lastSubject = matchSubject(t) || (!NAME_HDR.test(norm(t)) && !IC_HDR.test(norm(t)) && !BIL_HDR.test(norm(t)) && !IGNORE_HDR.test(norm(t))) ? t : '';
    }
    if (t && s) out.push(`${t} ${s}`);
    else if (t) out.push(t);
    else if (s && lastSubject && isQualifierOnly(s)) out.push(`${lastSubject} ${s}`);
    else out.push(s);
  }
  return out;
}

function findHeader(rows) {
  let best = null;
  const limit = Math.min(rows.length, 30);
  for (let r = 0; r < limit; r++) {
    const sc = scoreHeaderRow(rows[r]);
    const ok = sc.nameHdr ? sc.score >= 4 : sc.subj >= 2 || (sc.subj >= 1 && sc.qual >= 1);
    if (ok && (!best || sc.score > best.sc.score)) best = { r, sc };
  }
  return best;
}

/**
 * @param {Array<Array>} rowsIn
 * @param {{ align?: 'grid'|'sequence', defaultSubjectName?: string, sourceLabel?: string }} opts
 */
export function detectTable(rowsIn, opts = {}) {
  const rows = (rowsIn || []).map((r) => (Array.isArray(r) ? r.map((c) => (typeof c === 'string' ? c.replace(/\s+/g, ' ').trim() : c)) : []));
  const warnings = [];
  const nonEmpty = rows.filter((r) => r.some((c) => !isBlank(c)));
  if (!nonEmpty.length) return emptyDraft(['Tiada data dijumpai dalam fail ini.']);

  const hdr = findHeader(rows);
  if (!hdr) return detectHeaderless(rows, opts);

  // --- pengepala berlapis ---
  let headerCells = rows[hdr.r].map(cellStr);
  let dataStart = hdr.r + 1;
  let headStart = hdr.r;
  const next = rows[hdr.r + 1] || [];
  const prev = rows[hdr.r - 1] || [];
  const nextSc = scoreHeaderRow(next);
  const prevSc = scoreHeaderRow(prev);
  if (nextSc.qual >= 2 && nextSc.nums <= 1 && !next.some((c) => looksLikeName(c) && !isQualifierOnly(c) && !matchSubject(c))) {
    headerCells = combineHeader(rows[hdr.r], next);
    dataStart = hdr.r + 2;
  } else if (hdr.sc.qual >= 2 && prevSc.subj >= 1) {
    headerCells = combineHeader(prev, rows[hdr.r]);
    headStart = hdr.r - 1;
  }

  // --- tentukan peranan setiap lajur ---
  const dataRows = rows.slice(dataStart).filter((r) => r.some((c) => !isBlank(c)));
  const width = Math.max(headerCells.length, ...dataRows.map((r) => r.length));
  const cols = [];
  for (let j = 0; j < width; j++) {
    const h = headerCells[j] || '';
    const t = norm(h);
    const col = { j, header: h, role: null, subject: null, kind: headerQualifier(h), full: detectFull(h) };
    const subj = matchSubject(h);
    if (!t) col.role = 'unknown';
    else if (NAME_HDR.test(t) && !NAME_HDR_EXCLUDE.test(t) && !subj) col.role = 'name';
    else if (IC_HDR.test(t) && !subj) col.role = 'ic';
    else if (BIL_HDR.test(t)) col.role = 'bil';
    else if (GENDER_HDR.test(t)) col.role = 'gender';
    else if (CLASS_HDR.test(t)) col.role = 'class';
    else if (IGNORE_HDR.test(t) && !subj) col.role = 'ignore';
    else if (subj) {
      col.role = 'subject';
      col.subject = { key: subj.key, name: subj.name, matched: true };
    } else if (isQualifierOnly(h)) {
      col.role = 'subject';
      col.subject = null; // helaian satu subjek
    } else {
      col.role = 'maybe-subject';
      const name = cleanHeaderName(h);
      col.subject = { key: subjectKeyFor(name), name, matched: false };
    }
    cols.push(col);
  }

  // Penjajaran ikut urutan (sumber teks: OCR/PDF/TXT) — sel data dipetakan ikut urutan nilai
  const align = opts.align || 'grid';
  let nameCol = cols.find((c) => c.role === 'name');
  if (!nameCol) {
    // pilih lajur paling "seperti nama"
    let bestCol = null;
    let bestScore = 0;
    for (const c of cols) {
      if (c.role === 'subject') continue;
      const p = profile(dataRows.map((r) => r[c.j]));
      const s = p.n ? p.nameLike / p.n : 0;
      if (s > bestScore) {
        bestScore = s;
        bestCol = c;
      }
    }
    if (bestCol && bestScore >= 0.4) {
      bestCol.role = 'name';
      nameCol = bestCol;
    }
  }
  if (!nameCol && align !== 'sequence') {
    warnings.push('Lajur nama tidak dijumpai secara pasti — sila semak.');
    return detectHeaderless(rows.slice(dataStart), opts, warnings);
  }

  // Bina sel mengikut penjajaran
  const valueColIdx = cols.filter((c) => nameCol && c.j > nameCol.j && ['subject', 'maybe-subject', 'gender', 'ignore', 'class', 'unknown'].includes(c.role) && !(c.role === 'unknown' && !dataRows.some((r) => !isBlank(r[c.j]))));
  const getRowCells = (r) => {
    if (align !== 'sequence' || !nameCol) return { nameRaw: r[nameCol?.j], cells: r };
    // cari sel nama dalam baris (sel pertama yang kelihatan seperti nama)
    const ni = r.findIndex((c) => looksLikeName(c));
    if (ni === -1) return { nameRaw: null, cells: [] };
    const mapped = [];
    const after = r.slice(ni + 1);
    valueColIdx.forEach((c, k) => {
      mapped[c.j] = after[k];
    });
    // sebelum nama: bil / No. KP
    for (const c of r.slice(0, ni)) {
      const s = cellStr(c);
      if (/^\d{6}-?\d{2}-?\d{4}$/.test(s)) {
        const ic = cols.find((x) => x.role === 'ic');
        if (ic) mapped[ic.j] = s;
      }
    }
    for (const c of after) {
      const s = cellStr(c);
      if (/^\d{6}-?\d{2}-?\d{4}$/.test(s)) {
        const ic = cols.find((x) => x.role === 'ic');
        if (ic) mapped[ic.j] = s;
      }
    }
    return { nameRaw: r[ni], cells: mapped };
  };

  const prepared = dataRows.map(getRowCells);

  // Profil nilai setiap lajur
  for (const c of cols) c.p = profile(prepared.map((x) => x.cells[c.j]));

  // maybe-subject → subjek jika data majoritinya nombor/TP/gred
  for (const c of cols) {
    if (c.role !== 'maybe-subject') continue;
    const p = c.p;
    if (p.n && (p.num + p.tpStr + p.grade) / p.n >= 0.6) c.role = 'subject';
    else if (p.n && p.gender / p.n >= 0.6) c.role = 'gender';
    else c.role = 'ignore';
  }
  // lajur tanpa pengepala yang mengandungi nombor bersebelahan lajur subjek → ikut subjek di kiri (cth. TP)
  for (const c of cols) {
    if (c.role !== 'unknown' || !c.p.n) continue;
    const left = cols[c.j - 1];
    if (left && left.role === 'subject' && left.subject && (c.p.num + c.p.tpStr + c.p.grade) / c.p.n >= 0.6) {
      c.role = 'subject';
      c.subject = left.subject;
    }
  }

  // helaian satu subjek
  const defaultSubject = (() => {
    const n = opts.defaultSubjectName ? String(opts.defaultSubjectName) : '';
    const m = n ? matchSubject(n) : null;
    if (m) return { key: m.key, name: m.name, matched: true };
    return { key: subjectKeyFor(n || 'Mata Pelajaran'), name: n || 'Mata Pelajaran', matched: false };
  })();
  for (const c of cols) if (c.role === 'subject' && !c.subject) c.subject = defaultSubject;

  // kenal pasti jenis (markah/TP/gred/bahagian kertas) setiap lajur subjek
  const subjCols = cols.filter((c) => c.role === 'subject');
  const allMaxes = subjCols.map((c) => c.p.max).filter((x) => Number.isFinite(x));
  const anyBig = allMaxes.some((x) => x > 6);
  for (const c of subjCols) {
    if (c.kind) continue;
    const p = c.p;
    if (!p.n) {
      c.kind = 'mark';
      continue;
    }
    const siblings = subjCols.filter((x) => x !== c && x.subject.key === c.subject.key);
    if (p.tpStr / p.n >= 0.5) c.kind = 'tp';
    else if (p.grade / p.n >= 0.5) c.kind = 'grade';
    else if (p.num / p.n >= 0.5) {
      const allTpRange = p.int16 === p.num && p.max <= 6;
      const siblingMark = siblings.some((s) => s.kind === 'mark' || (s.p.max > 6 && !s.kind));
      if (allTpRange && (siblingMark || (anyBig && p.n >= 2))) c.kind = 'tp';
      else c.kind = 'mark';
    } else c.kind = 'ignore';
  }

  // kumpulkan ikut subjek
  const subjMap = new Map();
  for (const c of subjCols) {
    if (c.kind === 'ignore') continue;
    const key = c.subject.key;
    if (!subjMap.has(key)) subjMap.set(key, { id: uid('s'), key, name: c.subject.name, matched: c.subject.matched, markCols: [], partCols: [], tpCol: null, gradeCol: null, full: null });
    const s = subjMap.get(key);
    if (c.kind === 'mark') {
      s.markCols.push(c);
      if (c.full) s.full = c.full;
    } else if (c.kind === 'part') {
      s.partCols.push(c);
    } else if (c.kind === 'tp') {
      if (!s.tpCol) s.tpCol = c;
    } else if (c.kind === 'grade') {
      if (!s.gradeCol) s.gradeCol = c;
    }
  }
  const subjects = [...subjMap.values()];
  // markah penuh: jika semua markah ≤ 50 dan pengepala menyebut 50
  for (const s of subjects) {
    if (s.partCols.length) {
      const fulls = s.partCols.map((c) => c.full || 100);
      s.full = fulls.reduce((a, b) => a + b, 0);
    }
    if (!s.full) s.full = 100;
  }
  if (!subjects.length) {
    warnings.push('Tiada lajur markah/TP dikenal pasti. Anda boleh menambah subjek secara manual dalam semakan.');
  }

  const icCol = cols.find((c) => c.role === 'ic');
  const genderCol = cols.find((c) => c.role === 'gender');

  const out = [];
  for (const { nameRaw, cells } of prepared) {
    const name = stripIndex(cellStr(nameRaw));
    if (!name) continue;
    if (NOT_DATA_NAME.test(norm(name))) continue;
    if (scoreHeaderRow(cells).nameHdr) continue; // pengepala berulang (halaman PDF baharu)
    if (!/[A-Za-zÀ-ɏ]{2,}/.test(name)) continue;
    const issues = [];
    if (!looksLikeName(name)) issues.push('Semak nama');
    const values = {};
    let any = false;
    for (const s of subjects) {
      let mark = null;
      if (s.partCols.length) {
        const parts = s.partCols.map((c) => parseNumber(cells[c.j]));
        if (parts.some((x) => x !== null)) mark = parts.reduce((a, b) => a + (b ?? 0), 0);
      } else {
        for (const c of s.markCols) {
          const x = parseNumber(cells[c.j]);
          if (x !== null) {
            mark = x;
            break;
          }
        }
      }
      const tp = s.tpCol ? parseTP(cells[s.tpCol.j]) ?? (parseNumber(cells[s.tpCol.j]) !== null ? clampTp(parseNumber(cells[s.tpCol.j])) : null) : null;
      const grade = s.gradeCol ? parseGrade(cells[s.gradeCol.j]) : null;
      if (mark !== null && (mark < 0 || mark > s.full)) issues.push(`${s.name}: markah ${mark} di luar julat 0–${s.full}`);
      if (mark !== null || tp !== null || grade) any = true;
      values[s.id] = { mark, tp, grade };
    }
    if (!any && subjects.length) issues.push('Tiada markah dikesan');
    out.push({
      id: uid('row'),
      name: titleName(name),
      ic: icCol ? cellStr(cells[icCol.j]) : '',
      gender: genderCol ? genderOf(cells[genderCol.j]) : '',
      values,
      issues
    });
  }

  if (!out.length) warnings.push('Tiada baris murid dikesan selepas pengepala.');

  return {
    subjects: subjects.map((s) => ({ id: s.id, key: s.key, name: s.name, matched: s.matched, full: s.full, hasMark: s.markCols.length > 0 || s.partCols.length > 0, hasTp: !!s.tpCol, hasGrade: !!s.gradeCol })),
    rows: out,
    warnings,
    meta: { method: 'header', headerRow: hdr.r, align, source: opts.sourceLabel || '', preamble: preambleText(rows.slice(0, headStart)) }
  };
}

/** Teks baris sebelum pengepala (tajuk, "Kelas: 4 Bestari", nama sekolah, tahun…) untuk tekaan tetapan. */
function preambleText(rows) {
  return rows
    .map((r) => r.map(cellStr).filter((c) => c !== '').join(' '))
    .filter(Boolean)
    .join('\n')
    .slice(0, 600);
}

function clampTp(n) {
  if (n === null || n === undefined) return null;
  const r = Math.round(n);
  return r >= 1 && r <= 6 ? r : null;
}

function emptyDraft(warnings = []) {
  return { subjects: [], rows: [], warnings, meta: { method: 'none' } };
}

/** Tanpa pengepala: setiap baris = nama + nombor (+ TP/gred). */
export function detectHeaderless(rows, opts = {}, warningsIn = []) {
  const warnings = [...warningsIn];
  const parsed = [];
  for (const r of rows) {
    const cells = r.map(cellStr).filter((c) => c !== '');
    const ni = cells.findIndex((c) => looksLikeName(c));
    if (ni === -1) continue;
    const name = stripIndex(cells[ni]);
    if (NOT_DATA_NAME.test(norm(name))) continue;
    let ic = '';
    const vals = [];
    for (const c of cells.slice(ni + 1)) {
      if (/^\d{6}-?\d{2}-?\d{4}$/.test(c)) {
        ic = c;
        continue;
      }
      if (/^(tp|t)\s*[1-6]$/i.test(c)) {
        vals.push({ type: 'tp', v: parseTP(c) });
        continue;
      }
      const n = parseNumber(c);
      if (n !== null) {
        vals.push({ type: 'num', v: n });
        continue;
      }
      if (parseGrade(c)) {
        vals.push({ type: 'grade', v: parseGrade(c) });
        continue;
      }
      if (/^(th|tidak hadir|ab|absent|-)$/i.test(c)) vals.push({ type: 'num', v: null });
    }
    parsed.push({ name, ic, vals });
  }
  if (!parsed.length) return { ...emptyDraft([...warnings, 'Tiada nama murid dikesan. Pastikan gambar/fail jelas dan mengandungi senarai nama.']) };

  // bentuk lazim: berapa nombor setiap baris & adakah TP mengikuti markah
  const numCounts = parsed.map((p) => p.vals.filter((v) => v.type === 'num').length);
  const freq = {};
  for (const n of numCounts) freq[n] = (freq[n] || 0) + 1;
  const modal = Number(Object.entries(freq).sort((a, b) => b[1] - a[1] || Number(b[0]) - Number(a[0]))[0][0]);
  const hasTpTokens = parsed.some((p) => p.vals.some((v) => v.type === 'tp'));

  const defaultName = opts.defaultSubjectName ? String(opts.defaultSubjectName) : '';
  const nSubj = Math.max(1, modal || (hasTpTokens ? Math.max(...parsed.map((p) => p.vals.filter((v) => v.type === 'tp').length)) : 1));
  const subjects = [];
  for (let k = 0; k < nSubj; k++) {
    const nm = nSubj === 1 && defaultName ? defaultName : `Subjek ${k + 1}`;
    const m = matchSubject(nm);
    subjects.push({ id: uid('s'), key: m ? m.key : subjectKeyFor(nm), name: m ? m.name : nm, matched: !!m, full: 100, hasMark: modal > 0, hasTp: hasTpTokens, hasGrade: false });
  }

  const out = parsed.map((p) => {
    const values = {};
    let si = -1;
    for (const v of p.vals) {
      if (v.type === 'num') {
        si += 1;
        if (si >= subjects.length) break;
        values[subjects[si].id] = { mark: v.v, tp: null, grade: null };
      } else if (v.type === 'tp') {
        const target = si >= 0 ? si : 0;
        if (target < subjects.length) {
          values[subjects[target].id] = { ...(values[subjects[target].id] || { mark: null, grade: null }), tp: v.v };
          if (si < 0) si = 0;
          else if (modal === 0) si += 1;
        }
      } else if (v.type === 'grade' && si >= 0 && si < subjects.length) {
        values[subjects[si].id] = { ...(values[subjects[si].id] || { mark: null, tp: null }), grade: v.v };
      }
    }
    const issues = [];
    const count = p.vals.filter((v) => v.type === 'num').length;
    if (count !== modal) issues.push(`Bilangan markah (${count}) berbeza daripada baris lain (${modal})`);
    return { id: uid('row'), name: titleName(p.name), ic: p.ic, gender: '', values, issues };
  });

  warnings.push('Pengepala subjek tidak dijumpai — sila namakan subjek dalam semakan.');
  return { subjects, rows: out, warnings, meta: { method: 'headerless' } };
}

/** Gabungkan beberapa draf (cth. beberapa gambar / helaian setiap subjek). */
export function mergeDrafts(drafts) {
  const list = drafts.filter((d) => d && d.rows);
  if (list.length <= 1) return list[0] || emptyDraft();
  const subjects = [];
  const subjByKey = new Map();
  const idMap = new Map(); // draftIdx:subjId → merged subj id
  list.forEach((d, di) => {
    for (const s of d.subjects) {
      let m = subjByKey.get(s.key);
      if (!m) {
        m = { ...s, id: uid('s') };
        subjByKey.set(s.key, m);
        subjects.push(m);
      } else {
        m.hasMark = m.hasMark || s.hasMark;
        m.hasTp = m.hasTp || s.hasTp;
        m.hasGrade = m.hasGrade || s.hasGrade;
      }
      idMap.set(`${di}:${s.id}`, m.id);
    }
  });
  const rows = [];
  const byName = new Map();
  list.forEach((d, di) => {
    for (const r of d.rows) {
      const k = norm(r.name).replace(/\s+/g, '');
      let target = byName.get(k);
      if (!target) {
        target = { ...r, id: uid('row'), values: {}, issues: [...(r.issues || [])] };
        byName.set(k, target);
        rows.push(target);
      } else {
        if (!target.ic && r.ic) target.ic = r.ic;
        if (!target.gender && r.gender) target.gender = r.gender;
      }
      for (const [sid, v] of Object.entries(r.values || {})) {
        const mid = idMap.get(`${di}:${sid}`);
        if (!mid) continue;
        const cur = target.values[mid] || { mark: null, tp: null, grade: null };
        target.values[mid] = { mark: v.mark ?? cur.mark, tp: v.tp ?? cur.tp, grade: v.grade ?? cur.grade };
      }
    }
  });
  const preamble = list.map((d) => d.meta?.preamble).filter(Boolean).join('\n').slice(0, 1200);
  return { subjects, rows, warnings: list.flatMap((d) => d.warnings || []), meta: { method: 'merged', parts: list.length, preamble } };
}
