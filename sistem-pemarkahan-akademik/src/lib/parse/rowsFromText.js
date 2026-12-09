// Tukar teks bebas (OCR, PDF, Word, TXT) kepada baris sel
import { parseNumber, parseTP, parseGrade, norm } from '../text.js';
import { matchSubject } from '../subjects.js';

const HEADER_WORDS = /^(bil|no|nama|name|murid|pelajar|student|jantina|kp|ic|mykid|kelas|markah|gred|grade|tp|jumlah|purata|peratus|catatan|kedudukan|gps)$/;

/** Pecah baris pengepala tanpa pemisah secara tamak: "NAMA BAHASA MELAYU MATEMATIK" → ['NAMA','BAHASA MELAYU','MATEMATIK'] */
function splitHeaderTokens(toks) {
  const cells = [];
  let recognized = 0;
  let i = 0;
  while (i < toks.length) {
    let taken = 0;
    for (let len = Math.min(5, toks.length - i); len >= 1; len--) {
      const phrase = toks.slice(i, i + len).join(' ');
      const n = norm(phrase);
      if ((len === 1 && HEADER_WORDS.test(n)) || (matchSubject(phrase) && (len > 1 || n.length <= 6 || matchSubject(phrase).aliases.includes(n)))) {
        cells.push(phrase);
        recognized += 1;
        taken = len;
        break;
      }
    }
    if (!taken) {
      cells.push(toks[i]);
      taken = 1;
    }
    i += taken;
  }
  return { cells, recognized };
}

const IC_RE = /^\d{6}-?\d{2}-?\d{4}$/;

function splitDelimited(line) {
  if (line.includes('\t')) return line.split('\t');
  if (line.includes('|')) return line.split('|');
  const semis = (line.match(/;/g) || []).length;
  if (semis >= 2) return line.split(';');
  const commas = (line.match(/,/g) || []).length;
  // CSV: banyak koma dan bukan nombor perpuluhan gaya Eropah "85,5"
  if (commas >= 2 && !/^\s*[\d\s,]+$/.test(line)) return splitCsvLine(line);
  if (/\S {2,}\S/.test(line)) return line.split(/ {2,}/);
  return null;
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === ',' && !q) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function tokenKind(tok) {
  if (IC_RE.test(tok)) return 'ic';
  if (parseTP(tok) !== null && /^(tp|t)/i.test(tok)) return 'tp';
  if (parseNumber(tok) !== null) return 'num';
  if (/^(th|t\/h|ab|absent|-)$/i.test(tok)) return 'absent';
  if (parseGrade(tok)) return 'grade';
  return 'word';
}

/**
 * Pecah satu baris tanpa pemisah: bahagian nama (perkataan sebelum nombor
 * pertama) digabungkan; token selepasnya menjadi sel berasingan.
 * "1. Ahmad bin Ali 85 A TP4 72" → ['1', 'Ahmad bin Ali', '85', 'A', 'TP4', '72']
 */
export function smartSplitLine(line) {
  const delimited = splitDelimited(line);
  if (delimited && delimited.filter((c) => c.trim()).length >= 2) return delimited.map((c) => c.trim());
  const toks = line
    .trim()
    .replace(/\b(TP|T)\s+([1-6])\b/gi, '$1$2')
    .split(/\s+/)
    .filter(Boolean);
  // baris pengepala (tiada nombor): pecah ikut subjek/kata kunci
  if (!toks.some((t) => ['num', 'tp', 'ic'].includes(tokenKind(t)))) {
    const h = splitHeaderTokens(toks);
    if (h.recognized >= 2) return h.cells;
  }
  const cells = [];
  let i = 0;
  // indeks baris di hadapan ("1.", "01)", "12")
  if (toks[0] && /^\d{1,3}[.)]?$/.test(toks[0]) && toks.length > 2 && tokenKind(toks[1]) === 'word') {
    cells.push(toks[0].replace(/[.)]$/, ''));
    i = 1;
  }
  const nameParts = [];
  while (i < toks.length) {
    const k = tokenKind(toks[i]);
    if (k === 'num' || k === 'tp' || k === 'ic' || k === 'absent') break;
    // huruf gred tunggal selepas sekurang-kurangnya dua perkataan nama & diikuti nombor/TP → anggap gred
    if (k === 'grade' && nameParts.length >= 2 && i + 1 < toks.length && ['num', 'tp'].includes(tokenKind(toks[i + 1]))) break;
    nameParts.push(toks[i]);
    i++;
  }
  if (nameParts.length) cells.push(nameParts.join(' '));
  for (; i < toks.length; i++) cells.push(toks[i]);
  return cells;
}

// ------------------------------------------------ format sebaris "Nama  BM 67  MT 72"
const VALUE_KINDS = ['num', 'tp', 'absent'];

function lineTokens(line) {
  return line
    .trim()
    .replace(/\b(TP|T)\s+([1-6])\b/gi, '$1$2')
    .split(/[\s,;|]+/)
    .filter(Boolean)
    .flatMap((t) => {
      // "BM:67", "BM=67", "BM-67" → "BM", "67"
      const m = t.match(/^([A-Za-z][A-Za-z.&]{0,11})[:=-]([\d.]+%?|TP[1-6])$/i);
      return m ? [m[1], m[2]] : [t.replace(/[:=]$/, '')].filter(Boolean);
    });
}

/** Subjek (1–4 perkataan, tanpa digit) pada kedudukan i yang diikuti nilai (markah/TP/TH). */
function subjectAt(toks, i) {
  for (let len = Math.min(4, toks.length - i - 1); len >= 1; len--) {
    const words = toks.slice(i, i + len);
    if (words.some((w) => /\d/.test(w))) continue;
    const next = toks[i + len];
    if (!next || !VALUE_KINDS.includes(tokenKind(next))) continue;
    const subject = matchSubject(words.join(' '));
    if (subject) return { len, subject };
  }
  return null;
}

/** Hurai satu baris sebaris: { bil, name, pairs: [{ subject, mark, grade, tp }] } atau null. */
export function parseInlinePairs(line) {
  let toks = lineTokens(line);
  let bil = '';
  if (toks[0] && /^\d{1,3}[.)]?$/.test(toks[0]) && toks.length > 2) {
    bil = toks[0].replace(/[.)]$/, '');
    toks = toks.slice(1);
  }
  let i = 0;
  while (i < toks.length && !subjectAt(toks, i)) i += 1;
  if (i === 0 || i >= toks.length) return null;
  const name = toks.slice(0, i).join(' ');
  if (/\d/.test(name)) return null;
  // "Ahmad bin Mat 80": "Mat" sebahagian nama, bukan Matematik
  if (/^(bin|binti|bt|bte|b|a\/l|a\/p|al|ap|@)\.?$/i.test(toks[i - 1])) return null;
  const pairs = [];
  while (i < toks.length) {
    const hit = subjectAt(toks, i);
    if (!hit) return null; // token tidak dijangka → bukan format sebaris
    const pair = { subject: hit.subject, mark: '', grade: '', tp: '' };
    let j = i + hit.len;
    for (let n = 0; j < toks.length && n < 3 && !subjectAt(toks, j); n++, j++) {
      const k = tokenKind(toks[j]);
      if ((k === 'num' || k === 'absent') && pair.mark === '') pair.mark = toks[j];
      else if (k === 'tp' && !pair.tp) pair.tp = toks[j];
      else if (k === 'grade' && !pair.grade) pair.grade = toks[j];
      else break;
    }
    if (j === i + hit.len) return null;
    pairs.push(pair);
    i = j;
  }
  return pairs.length ? { bil, name, pairs } : null;
}

/**
 * Jika kebanyakan baris berbentuk "Nama  BM 67  MT 72 …", bina jadual biasa
 * (pengepala + baris) supaya pengesan jadual boleh membacanya. Jika tidak, null.
 */
export function inlinePairsTable(lines) {
  const parsed = lines.map(parseInlinePairs);
  const hits = parsed.filter(Boolean);
  if (!hits.length) return null;
  const first = parsed.findIndex(Boolean);
  const body = lines.length - first; // baris selepas mukadimah
  if (hits.length < Math.max(1, Math.ceil(body * 0.5))) return null;
  const cols = []; // { key, name, grade, tp }
  for (const h of hits) {
    for (const p of h.pairs) {
      let c = cols.find((x) => x.key === p.subject.key);
      if (!c) cols.push((c = { key: p.subject.key, name: p.subject.name, grade: false, tp: false }));
      if (p.grade) c.grade = true;
      if (p.tp) c.tp = true;
    }
  }
  const withBil = hits.some((h) => h.bil);
  const header = [...(withBil ? ['Bil'] : []), 'Nama'];
  for (const c of cols) {
    header.push(c.name);
    if (c.grade) header.push(`${c.name} Gred`);
    if (c.tp) header.push(`${c.name} TP`);
  }
  const out = lines.slice(0, first).map(smartSplitLine); // mukadimah (tajuk, kelas…)
  out.push(header);
  lines.slice(first).forEach((line, k) => {
    const h = parsed[first + k];
    if (!h) {
      // baris nama tanpa markah (cth. "3. Badrul bin Ali") dikekalkan; nota kaki dll. diabaikan
      const t = lineTokens(line);
      const bil = t[0] && /^\d{1,3}[.)]?$/.test(t[0]) ? t.shift().replace(/[.)]$/, '') : '';
      const name = t.join(' ');
      if (name && !/\d/.test(name) && t.length >= 2) out.push([...(withBil ? [bil] : []), name]);
      return;
    }
    const row = [...(withBil ? [h.bil] : []), h.name];
    for (const c of cols) {
      const p = h.pairs.find((x) => x.subject.key === c.key);
      row.push(p ? p.mark : '');
      if (c.grade) row.push(p ? p.grade : '');
      if (c.tp) row.push(p ? p.tp : '');
    }
    out.push(row);
  });
  return out;
}

export function rowsFromText(text) {
  const lines = String(text || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/ /g, ' ').trimEnd())
    .filter((l) => l.trim().length);
  return inlinePairsTable(lines) || lines.map(smartSplitLine);
}

/**
 * Bina baris sel daripada perkataan berkedudukan (OCR / PDF).
 * words: [{ text, x0, x1, y0, y1 }]
 */
export function rowsFromPositionedWords(words) {
  const ws = words.filter((w) => w && String(w.text || '').trim());
  if (!ws.length) return [];
  const heights = ws.map((w) => Math.max(1, w.y1 - w.y0)).sort((a, b) => a - b);
  const medH = heights[Math.floor(heights.length / 2)] || 10;
  // kumpulkan ikut garis (pusat Y)
  const sorted = [...ws].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const lines = [];
  for (const w of sorted) {
    const cy = (w.y0 + w.y1) / 2;
    const line = lines.find((l) => Math.abs(l.cy - cy) <= medH * 0.55);
    if (line) {
      line.words.push(w);
      line.cy = (line.cy * (line.words.length - 1) + cy) / line.words.length;
    } else lines.push({ cy, words: [w] });
  }
  lines.sort((a, b) => a.cy - b.cy);
  return lines.map((l) => {
    const lw = l.words.sort((a, b) => a.x0 - b.x0);
    const charW = lw.reduce((a, w) => a + (w.x1 - w.x0) / Math.max(1, String(w.text).length), 0) / lw.length || 6;
    const cells = [];
    let cur = null;
    for (const w of lw) {
      if (cur && w.x0 - cur.x1 <= charW * 1.6) {
        cur.text += ` ${w.text}`;
        cur.x1 = w.x1;
      } else {
        cur = { text: String(w.text), x0: w.x0, x1: w.x1 };
        cells.push(cur);
      }
    }
    // satu sel panjang → cuba pecah pintar (nama + nombor)
    const out = cells.map((c) => c.text.trim());
    if (out.length === 1) return smartSplitLine(out[0]);
    // sel yang mengandungi nama + nombor bercampur → pecahkan
    return out.flatMap((c) => (/[A-Za-z]{2,}.*\s\d{1,3}(\s|$)/.test(c) ? smartSplitLine(c) : [c]));
  });
}
