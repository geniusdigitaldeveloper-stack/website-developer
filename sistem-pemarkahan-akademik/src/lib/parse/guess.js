// Tekaan tetapan import daripada nama fail & tajuk dokumen (peperiksaan, tahap, tahun, kelas)
import { norm } from '../text.js';

export function guessExam(text) {
  const t = norm(text);
  if (/\buasa\b/.test(t)) return 'UASA';
  if (/matriks|\bmpt4?\b/.test(t)) return 'Matriks Pembelajaran (MPT4)';
  if (/pertengahan|\bppt\b|\bmid\b/.test(t)) return 'Peperiksaan Pertengahan Tahun (PPT)';
  if (/percubaan|\btrial\b/.test(t)) return 'Percubaan SPM';
  if (/akhir tahun|\bpat\b|\bfinal\b|\bpeperiksaan akhir\b/.test(t)) return 'Peperiksaan Akhir Tahun (PAT)';
  if (/\bujian\b|bulanan|\bub\d\b/.test(t)) return 'Ujian Bulanan';
  return null;
}
export function guessStage(text, className = '') {
  const t = norm(text);
  let m = t.match(/\b(?:tingkatan|ting|form|tg)\s*([1-5])\b/);
  if (m) return `F${m[1]}`;
  m = t.match(/\b(?:tahun|thn|year|darjah)\s*([1-6])\b/);
  if (m) return `Y${m[1]}`;
  // Nama kelas bermula dengan nombor ("4 Bestari"): rendah melainkan ada petunjuk sekolah menengah
  const d = String(className || '').match(/^\s*([1-6])(?!\d)/);
  if (d) {
    const sec = /\b(smk|sms|smka|smjk|sbp|mrsm|sekolah menengah|tingkatan|form)\b/.test(t);
    return sec && Number(d[1]) <= 5 ? `F${d[1]}` : `Y${d[1]}`;
  }
  return null;
}
/** "Kelas: 4 Bestari" / "Tahun 4 Bestari" / "Tingkatan 2 Cempaka" → nama kelas */
export function guessClassName(text) {
  const s = String(text || '');
  let name = '';
  let m = s.match(/\b(?:kelas|class)\s*[:：=\-–]\s*([^\n|;,]{1,60})/i);
  if (m) name = m[1];
  else {
    m = s.match(/\b(?:Tahun|TAHUN|Tingkatan|TINGKATAN|Darjah|DARJAH|Form|FORM)\s*([1-6])\s+([A-Z][A-Za-z']{2,20}(?:\s+\d)?)\b/);
    if (m) name = `${m[1]} ${m[2]}`;
  }
  name = name.replace(/\s+(guru|tahun|sesi|tarikh|sekolah|peperiksaan|teacher|year|date|bil)\b.*$/i, '').replace(/[\s:–-]+$/, '').trim();
  if (!name || name.length > 40 || !/[A-Za-z0-9]/.test(name)) return '';
  return name;
}
export function guessYear(text) {
  const m = String(text || '').match(/\b(20[1-4]\d)\b/);
  return m ? Number(m[1]) : null;
}
