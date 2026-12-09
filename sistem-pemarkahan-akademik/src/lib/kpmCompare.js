// Perbandingan julat gred — fungsi tulen, dikongsi oleh skrip pemantau KPM
// (GitHub Action) dan Panel Admin. Tiada kebergantungan pelayar/Node.

export const GRADE_ORDER = ['A+', 'A', 'A-', 'B+', 'B', 'C+', 'C', 'D', 'E', 'F', 'G'];

export function gradeRank(g) {
  const i = GRADE_ORDER.indexOf(String(g || '').trim().toUpperCase());
  return i === -1 ? 99 : i;
}

export const rangeText = (b) => (b ? `${b.min}–${b.max}` : '—');

/** Julat gred dalam bentuk piawai (huruf besar, nombor, tertib menurun). */
export function normalizeBands(bands) {
  return (Array.isArray(bands) ? bands : [])
    .filter((b) => b && String(b.grade || '').trim())
    .map((b) => ({ grade: String(b.grade).trim().toUpperCase().replace('−', '-'), min: Number(b.min), max: Number(b.max) }))
    .sort((a, b) => b.min - a.min);
}

/** Senarai perbezaan antara skim semasa dan julat yang dikesan. */
export function diffBands(current, detected) {
  const cur = new Map(normalizeBands(current).map((b) => [b.grade, b]));
  const det = new Map(normalizeBands(detected).map((b) => [b.grade, b]));
  const grades = [...new Set([...det.keys(), ...cur.keys()])].sort((a, b) => gradeRank(a) - gradeRank(b));
  const out = [];
  for (const g of grades) {
    const a = cur.get(g);
    const b = det.get(g);
    if (!a || !b || a.min !== b.min || a.max !== b.max) out.push({ grade: g, from: a ? rangeText(a) : null, to: b ? rangeText(b) : null });
  }
  return out;
}

/** Gabung julat dikesan ke dalam skim sedia ada (kekalkan tafsiran & mata gred ikut huruf). */
export function mergeDetectedBands(currentScheme, detected) {
  const byGrade = new Map((currentScheme?.bands || []).map((b) => [String(b.grade).trim().toUpperCase(), b]));
  return normalizeBands(detected).map((b, i) => {
    const old = byGrade.get(b.grade);
    return { grade: b.grade, min: b.min, max: b.max, label: old?.label || '', point: old && Number.isFinite(Number(old.point)) ? Number(old.point) : i };
  });
}

/**
 * Bandingkan laporan pemantau dengan skim AKTIF (tetapan admin) — bukan skim lalai.
 * @returns {{ changes: Array<{scheme:string, name:string, grade:string, from:string|null, to:string|null}>, checked: string[] }}
 */
export function compareReport(report, grading) {
  const changes = [];
  const checked = [];
  const detected = report?.detected || {};
  for (const [id, bands] of Object.entries(detected)) {
    if (!Array.isArray(bands) || bands.length < 2) continue;
    const scheme = grading?.schemes?.[id];
    if (!scheme) continue;
    checked.push(id);
    for (const c of diffBands(scheme.bands, bands)) changes.push({ scheme: id, name: scheme.short || scheme.name || id, ...c });
  }
  return { changes, checked };
}
