// Utiliti teks & nilai sel (digunakan oleh pengesan import dan UI)

/** Huruf kecil, buang aksen & tanda baca → ruang tunggal. */
export function norm(s) {
  return String(s ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[‘’“”]/g, "'")
    .replace(/[._\-/\\()[\]{}:;,|*#+=<>"]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Kunci selamat untuk laluan medan Firestore (a-z0-9_). */
export function slug(s, max = 40) {
  const out = norm(s).replace(/[^a-z0-9 ]/g, '').trim().replace(/\s+/g, '_').slice(0, max);
  return out || 'subjek';
}

/** Kunci nama untuk padanan pelajar (abaikan bin/binti, tanda baca, ruang). */
export function nameKey(name) {
  return norm(name)
    .replace(/\b(bin|binti|bt|bte|b|a l|a p|al|ap|anak|ak)\b/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, '')
    .slice(0, 80);
}

/** Huruf besar setiap perkataan, kekalkan BIN/BINTI/A/L dsb. */
export function titleName(name) {
  const s = String(name ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  // Jika semuanya huruf besar (biasa dalam senarai sekolah) kekalkan
  if (s === s.toUpperCase()) return s;
  return s
    .split(' ')
    .map((w) => (/^(bin|binti|a\/l|a\/p|bt|bte)$/i.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

const ABSENT = /^(th|t\/h|tidak hadir|absent|ab|x|-+|—|–|tiada|n\/a|na|nil|kosong)$/i;

/** Tukar nilai sel kepada nombor (markah). Menyokong "85%", "85,5", "85.5/100". */
export function parseNumber(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim();
  if (!s || ABSENT.test(s)) return null;
  s = s.replace(/\s+/g, '');
  // "45/50" → kekalkan pembilang sahaja (penyebut diurus oleh markah penuh)
  const frac = s.match(/^(-?\d+(?:[.,]\d+)?)\/(\d+(?:[.,]\d+)?)$/);
  if (frac) {
    const a = parseFloat(frac[1].replace(',', '.'));
    const b = parseFloat(frac[2].replace(',', '.'));
    if (b > 0) return Math.round((a / b) * 1000) / 10; // jadikan peratus terus
  }
  s = s.replace(/%$/, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

/** "TP3", "T3", "3", "TP 3" → 3 (1–6). */
export function parseTP(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1 && v <= 6 ? v : null;
  const s = String(v).trim().toUpperCase().replace(/\s+/g, '');
  const m = s.match(/^(?:TP|T|TAHAP)?([1-6])$/);
  return m ? Number(m[1]) : null;
}

const GRADE_RE = /^(A\+|A-|A|B\+|B-|B|C\+|C-|C|D\+|D|E|F|G|TH)$/;
/** Huruf gred (A+, A, A-, B+, … G). */
export function parseGrade(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().toUpperCase().replace(/\s+/g, '').replace('−', '-');
  return GRADE_RE.test(s) && s !== 'TH' ? s : null;
}

const NOT_NAME = /^(jumlah|purata|bilangan|bil|min|maks|maksimum|minimum|peratus|total|average|mean|disediakan|disemak|guru|tandatangan|catatan|gps|gpmp|gpk|kelas|nama|name|no|tarikh|sekolah|markah|gred|grade|tp|subjek|mata pelajaran|lulus|gagal|kehadiran|cop)\b/i;

/** Adakah teks kelihatan seperti nama murid? */
export function looksLikeName(v) {
  const s = String(v ?? '').trim();
  if (s.length < 3 || s.length > 120) return false;
  if (/\d{3,}/.test(s)) return false;
  const letters = (s.match(/[A-Za-zÀ-ɏ؀-ۿ一-鿿]/g) || []).length;
  if (letters < 3 || letters / s.replace(/\s/g, '').length < 0.6) return false;
  if (NOT_NAME.test(norm(s))) return false;
  if (parseGrade(s) || parseTP(s)) return false;
  return true;
}

export function isBlank(v) {
  return v === null || v === undefined || String(v).trim() === '';
}

/** Format nombor ringkas untuk paparan. */
export function fmt(n, dp = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return '–';
  const f = Math.pow(10, dp);
  const r = Math.round(n * f) / f;
  return Number.isInteger(r) ? String(r) : r.toFixed(dp);
}

export function fmtSigned(n, dp = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return '–';
  const s = fmt(Math.abs(n), dp);
  if (n > 0) return `+${s}`;
  if (n < 0) return `−${s}`;
  return '0';
}

export function uid(prefix = 'id') {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rnd}`;
}
