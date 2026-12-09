// =====================================================================
// Skim pemarkahan KPM (Kementerian Pendidikan Malaysia)
// ---------------------------------------------------------------------
// * Peperiksaan dan Tahap Penguasaan (TP) dikira BERASINGAN — TIDAK
//   digabungkan (PBD dan UASA/peperiksaan dilaporkan secara berasingan).
// * Skim lalai di bawah ialah salinan tempatan. Skim AKTIF dibaca secara
//   daripada tetapan.json di GitHub (atau suntingan admin) — apabila admin
//   mengemas kini skim selepas pekeliling KPM baharu, semua peranti
//   guru dikemas kini serta-merta tanpa muat semula.
// Sumber (semakan 8 Dis 2026):
//  - UASA / Matriks Pembelajaran Tahun 4 (MPT4): Panduan Pengurusan dan
//    Pentadbiran UASA (perkara 11.3) — A 82–100, B 66–81, C 50–65,
//    D 35–49, E 20–34, F 0–19. Tiada markah lulus/gagal.
//  - Tingkatan 4–5: skala gred lazim sekolah gaya SPM
//    (A+ 90–100 … G 0–39), nilai gred GP A+=0 … G=9. Lembaga Peperiksaan
//    TIDAK menerbitkan julat tetap — sempadan gred SPM sebenar ditetapkan
//    setiap tahun, jadi admin boleh menyunting skala ini dalam Panel Admin.
//  - TP 1–6: Panduan Pelaksanaan Pentaksiran Bilik Darjah (PBD).
// =====================================================================

export const LEVELS = {
  rendah: 'Sekolah Rendah',
  menengah: 'Sekolah Menengah'
};

export const STAGES = {
  rendah: [
    { id: 'Y1', label: 'Tahun 1', n: 1 },
    { id: 'Y2', label: 'Tahun 2', n: 2 },
    { id: 'Y3', label: 'Tahun 3', n: 3 },
    { id: 'Y4', label: 'Tahun 4', n: 4 },
    { id: 'Y5', label: 'Tahun 5', n: 5 },
    { id: 'Y6', label: 'Tahun 6', n: 6 }
  ],
  menengah: [
    { id: 'F1', label: 'Tingkatan 1', n: 1 },
    { id: 'F2', label: 'Tingkatan 2', n: 2 },
    { id: 'F3', label: 'Tingkatan 3', n: 3 },
    { id: 'F4', label: 'Tingkatan 4', n: 4 },
    { id: 'F5', label: 'Tingkatan 5', n: 5 }
  ]
};

export const EXAM_PRESETS = [
  'UASA',
  'Matriks Pembelajaran (MPT4)',
  'Peperiksaan Pertengahan Tahun (PPT)',
  'Peperiksaan Akhir Tahun (PAT)',
  'Percubaan SPM',
  'Ujian Bulanan',
  'Pentaksiran Bilik Darjah (PBD)'
];

export const DEFAULT_GRADING = {
  version: '2026.12',
  effectiveDate: '2025-01-01',
  reviewedAt: '2026-12-08',
  note: 'Skala UASA (perkara 11.3) juga digunakan untuk Matriks Pembelajaran Tahun 4 (MPT4) 2026. Tiada perubahan julat gred diumumkan KPM setakat semakan.',
  rounding: 'nearest',
  schemes: {
    uasa: {
      id: 'uasa',
      name: 'UASA & Matriks Pembelajaran',
      short: 'UASA',
      appliesTo: 'Tahun 1–6 & Tingkatan 1–3',
      source: 'KPM — Panduan Pengurusan dan Pentadbiran UASA (perkara 11.3)',
      hasPass: false,
      minimumGrade: 'E',
      bands: [
        { grade: 'A', min: 82, max: 100, label: 'Cemerlang', point: 1 },
        { grade: 'B', min: 66, max: 81, label: 'Kepujian', point: 2 },
        { grade: 'C', min: 50, max: 65, label: 'Baik', point: 3 },
        { grade: 'D', min: 35, max: 49, label: 'Memuaskan', point: 4 },
        { grade: 'E', min: 20, max: 34, label: 'Mencapai Tahap Minimum', point: 5 },
        { grade: 'F', min: 0, max: 19, label: 'Belum Mencapai Tahap Minimum', point: 6 }
      ]
    },
    spm: {
      id: 'spm',
      name: 'Skala Gred SPM (amalan sekolah)',
      short: 'SPM',
      appliesTo: 'Tingkatan 4–5',
      source: 'Skala lazim sekolah (GP: A+=0 … G=9). Lembaga Peperiksaan tidak menerbitkan julat tetap; sempadan gred SPM sebenar ditetapkan setiap tahun',
      hasPass: true,
      passMin: 40,
      minimumGrade: 'E',
      bands: [
        { grade: 'A+', min: 90, max: 100, label: 'Cemerlang Tertinggi', point: 0 },
        { grade: 'A', min: 80, max: 89, label: 'Cemerlang Tinggi', point: 1 },
        { grade: 'A-', min: 70, max: 79, label: 'Cemerlang', point: 2 },
        { grade: 'B+', min: 65, max: 69, label: 'Kepujian Tertinggi', point: 3 },
        { grade: 'B', min: 60, max: 64, label: 'Kepujian Tinggi', point: 4 },
        { grade: 'C+', min: 55, max: 59, label: 'Kepujian Atas', point: 5 },
        { grade: 'C', min: 50, max: 54, label: 'Kepujian', point: 6 },
        { grade: 'D', min: 45, max: 49, label: 'Lulus Atas', point: 7 },
        { grade: 'E', min: 40, max: 44, label: 'Lulus', point: 8 },
        { grade: 'G', min: 0, max: 39, label: 'Gagal', point: 9 }
      ]
    }
  },
  stageScheme: {
    Y1: 'uasa', Y2: 'uasa', Y3: 'uasa', Y4: 'uasa', Y5: 'uasa', Y6: 'uasa',
    F1: 'uasa', F2: 'uasa', F3: 'uasa', F4: 'spm', F5: 'spm'
  },
  tp: {
    minimum: 3,
    levels: [
      { tp: 1, label: 'Tahu', title: 'Sangat Terhad', desc: 'Murid tahu perkara asas, atau boleh melaksanakan kemahiran asas atau memberi respons terhadap perkara yang asas.' },
      { tp: 2, label: 'Tahu dan Faham', title: 'Terhad', desc: 'Murid menunjukkan kefahaman dengan menjelaskan sesuatu perkara yang dipelajari dalam bentuk komunikasi atau mentafsir.' },
      { tp: 3, label: 'Tahu, Faham dan Boleh Buat', title: 'Memuaskan', desc: 'Murid menggunakan pengetahuan untuk melaksanakan sesuatu kemahiran pada sesuatu situasi.' },
      { tp: 4, label: 'Tahu, Faham dan Boleh Buat dengan Beradab', title: 'Baik', desc: 'Murid melaksanakan sesuatu kemahiran dengan beradab iaitu mengikut prosedur atau secara sistematik.' },
      { tp: 5, label: 'Tahu, Faham dan Boleh Buat dengan Beradab Terpuji', title: 'Sangat Baik', desc: 'Murid melaksanakan sesuatu kemahiran pada situasi baharu dengan mengikut prosedur atau secara sistematik serta tekal dan bersikap positif.' },
      { tp: 6, label: 'Tahu, Faham dan Boleh Buat dengan Beradab Mithali', title: 'Cemerlang', desc: 'Murid berupaya menggunakan pengetahuan dan kemahiran sedia ada untuk digunakan pada situasi baharu secara sistematik, bersikap positif, kreatif dan inovatif serta boleh dicontohi.' }
    ]
  }
};

// ---------------------------------------------------------------------
// Utiliti nombor
// ---------------------------------------------------------------------
export function round(n, dp = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return null;
  const f = Math.pow(10, dp);
  return Math.round((n + Number.EPSILON) * f) / f;
}

export function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

export function mean(values) {
  const nums = values.filter(isNum);
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Peratus markah (0–100) daripada markah & markah penuh. */
export function toPercent(mark, full = 100) {
  if (!isNum(mark)) return null;
  const f = isNum(full) && full > 0 ? full : 100;
  const p = (mark / f) * 100;
  return Math.max(0, Math.min(100, round(p, 2)));
}

/** Peratus penguasaan TP (TP/6 × 100). Dikira berasingan daripada peperiksaan. */
export function tpPercent(tp) {
  if (!isNum(tp)) return null;
  const t = Math.max(1, Math.min(6, tp));
  return round((t / 6) * 100, 1);
}

// ---------------------------------------------------------------------
// Normalisasi konfigurasi (dari tetapan.json) — sentiasa selamat digunakan
// ---------------------------------------------------------------------
function validBands(bands) {
  if (!Array.isArray(bands) || bands.length < 2) return false;
  return bands.every((b) => b && typeof b.grade === 'string' && b.grade.trim() && isNum(Number(b.min)) && isNum(Number(b.max)) && Number(b.min) <= Number(b.max));
}

export function normalizeGrading(cfg) {
  const base = DEFAULT_GRADING;
  if (!cfg || typeof cfg !== 'object') return base;
  const schemes = { ...base.schemes };
  if (cfg.schemes && typeof cfg.schemes === 'object') {
    for (const [id, s] of Object.entries(cfg.schemes)) {
      if (!s || !validBands(s.bands)) continue;
      const bands = s.bands
        .map((b, i) => ({
          grade: String(b.grade).trim(),
          min: Number(b.min),
          max: Number(b.max),
          label: b.label ? String(b.label) : '',
          point: isNum(Number(b.point)) ? Number(b.point) : i
        }))
        .sort((a, b) => b.min - a.min);
      schemes[id] = { ...(base.schemes[id] || {}), ...s, id, bands };
    }
  }
  const tpLevels = Array.isArray(cfg?.tp?.levels) && cfg.tp.levels.length === 6 ? cfg.tp.levels : base.tp.levels;
  return {
    ...base,
    ...cfg,
    schemes,
    stageScheme: { ...base.stageScheme, ...(cfg.stageScheme || {}) },
    tp: { minimum: isNum(Number(cfg?.tp?.minimum)) ? Number(cfg.tp.minimum) : base.tp.minimum, levels: tpLevels }
  };
}

export function schemeIdForStage(stage, grading = DEFAULT_GRADING) {
  const id = grading?.stageScheme?.[stage];
  if (id && grading.schemes[id]) return id;
  if (typeof stage === 'string' && /^F[45]$/.test(stage)) return 'spm';
  return 'uasa';
}

export function schemeForStage(stage, grading = DEFAULT_GRADING) {
  return grading.schemes[schemeIdForStage(stage, grading)] || DEFAULT_GRADING.schemes.uasa;
}

export function stageLabel(stage) {
  for (const list of Object.values(STAGES)) {
    const s = list.find((x) => x.id === stage);
    if (s) return s.label;
  }
  return stage || '';
}

export function levelOfStage(stage) {
  if (typeof stage !== 'string') return null;
  if (stage.startsWith('Y')) return 'rendah';
  if (stage.startsWith('F')) return 'menengah';
  return null;
}

/** Cari jalur gred bagi peratus. Markah dibundarkan ke integer terdekat dahulu. */
export function gradeFor(percent, scheme) {
  if (!isNum(percent) || !scheme) return null;
  const r = Math.max(0, Math.min(100, Math.round(percent)));
  const band = scheme.bands.find((b) => r >= b.min && r <= b.max);
  if (band) return band;
  // jalur bertindih/berlubang: pilih jalur tertinggi yang min <= r
  return scheme.bands.find((b) => r >= b.min) || scheme.bands[scheme.bands.length - 1];
}

export function bandByGrade(grade, scheme) {
  if (!grade || !scheme) return null;
  const g = String(grade).trim().toUpperCase();
  return scheme.bands.find((b) => b.grade.toUpperCase() === g) || null;
}

export function tpInfo(tp, grading = DEFAULT_GRADING) {
  if (!isNum(tp)) return null;
  const t = Math.round(Math.max(1, Math.min(6, tp)));
  return grading.tp.levels.find((l) => l.tp === t) || DEFAULT_GRADING.tp.levels[t - 1];
}

/** Gred seterusnya (lebih baik) dalam skim, untuk sasaran. */
export function nextBand(band, scheme) {
  if (!band || !scheme) return null;
  const idx = scheme.bands.findIndex((b) => b.grade === band.grade);
  if (idx <= 0) return null;
  return scheme.bands[idx - 1];
}

/** Adakah gred ini di bawah tahap minimum / gagal? */
export function isWeakBand(band, scheme) {
  if (!band || !scheme) return false;
  const idx = scheme.bands.findIndex((b) => b.grade === band.grade);
  const n = scheme.bands.length;
  // 2 jalur terbawah UASA (E, F) & 3 terbawah SPM (D, E, G) dianggap lemah
  return scheme.id === 'spm' ? idx >= n - 3 : idx >= n - 2;
}

// ---------------------------------------------------------------------
// Ringkasan satu keputusan (satu peperiksaan) — PEPERIKSAAN & TP BERASINGAN
// ---------------------------------------------------------------------
export function summarizeResult(result, grading = DEFAULT_GRADING) {
  const g = normalizeGrading(grading);
  const stage = result?.stage || 'Y4';
  const scheme = schemeForStage(stage, g);
  const subjects = [];
  const entries = Object.entries(result?.subjects || {});
  for (const [key, s] of entries) {
    if (!s) continue;
    const full = isNum(s.full) && s.full > 0 ? s.full : 100;
    const percent = isNum(s.mark) ? toPercent(s.mark, full) : null;
    let band = percent !== null ? gradeFor(percent, scheme) : null;
    if (!band && s.grade) band = bandByGrade(s.grade, scheme);
    const tp = isNum(s.tp) ? Math.round(Math.max(1, Math.min(6, s.tp))) : null;
    subjects.push({
      key,
      name: s.name || key,
      mark: isNum(s.mark) ? s.mark : null,
      full,
      percent,
      grade: band ? band.grade : null,
      gradeLabel: band ? band.label : null,
      point: band ? band.point : null,
      weak: band ? isWeakBand(band, scheme) : false,
      tp,
      tpPercent: tp !== null ? tpPercent(tp) : null,
      tpBelowMin: tp !== null ? tp < g.tp.minimum : false,
      order: isNum(s.order) ? s.order : 999
    });
  }
  subjects.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ms'));

  // --- Bahagian 1: PEPERIKSAAN ---
  const withMark = subjects.filter((s) => s.percent !== null);
  const avgPct = mean(withMark.map((s) => s.percent));
  const withPoint = subjects.filter((s) => s.point !== null);
  const gp = mean(withPoint.map((s) => s.point));
  const avgBand = avgPct !== null ? gradeFor(avgPct, scheme) : null;
  const gradeCounts = {};
  for (const b of scheme.bands) gradeCounts[b.grade] = 0;
  for (const s of subjects) if (s.grade && gradeCounts[s.grade] !== undefined) gradeCounts[s.grade] += 1;
  const passCount = scheme.hasPass ? withMark.filter((s) => Math.round(s.percent) >= (scheme.passMin ?? 40)).length : null;
  const minimumBand = bandByGrade(scheme.minimumGrade, scheme);
  const reachedMinimum = minimumBand ? withMark.filter((s) => Math.round(s.percent) >= minimumBand.min).length : null;

  // --- Bahagian 2: TAHAP PENGUASAAN (TP) — tidak digabung dengan markah ---
  const withTp = subjects.filter((s) => s.tp !== null);
  const tpAvg = mean(withTp.map((s) => s.tp));
  const tpPct = tpAvg !== null ? round((tpAvg / 6) * 100, 1) : null;
  const tpCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const s of withTp) tpCounts[s.tp] += 1;

  return {
    stage,
    scheme,
    subjects,
    exam: {
      count: withMark.length,
      avgPct: avgPct !== null ? round(avgPct, 1) : null,
      avgGrade: avgBand ? avgBand.grade : null,
      avgGradeLabel: avgBand ? avgBand.label : null,
      gp: gp !== null ? round(gp, 2) : null,
      totalMarks: withMark.length ? round(withMark.reduce((a, s) => a + (s.mark ?? 0), 0), 1) : null,
      totalFull: withMark.length ? withMark.reduce((a, s) => a + s.full, 0) : null,
      gradeCounts,
      passCount,
      reachedMinimum
    },
    tp: {
      count: withTp.length,
      avg: tpAvg !== null ? round(tpAvg, 2) : null,
      level: tpAvg !== null ? Math.round(tpAvg) : null,
      pct: tpPct,
      counts: tpCounts,
      belowMin: withTp.filter((s) => s.tpBelowMin).length,
      atOrAboveMin: withTp.filter((s) => !s.tpBelowMin).length
    }
  };
}

/** Nilai gred mengikut skim untuk paparan legenda. */
export function describeScheme(scheme) {
  return scheme.bands.map((b) => `${b.grade} (${b.min}–${b.max})`).join(' · ');
}

/** Semak sama ada skim baharu meliputi 0–100 tanpa lubang (untuk editor admin). */
export function validateScheme(bands) {
  const errors = [];
  if (!Array.isArray(bands) || bands.length < 2) {
    errors.push('Skim mesti mempunyai sekurang-kurangnya 2 gred.');
    return errors;
  }
  const sorted = [...bands].map((b) => ({ ...b, min: Number(b.min), max: Number(b.max) })).sort((a, b) => a.min - b.min);
  if (sorted[0].min !== 0) errors.push('Gred terendah mesti bermula pada 0.');
  if (sorted[sorted.length - 1].max !== 100) errors.push('Gred tertinggi mesti berakhir pada 100.');
  for (let i = 0; i < sorted.length; i++) {
    const b = sorted[i];
    if (!String(b.grade || '').trim()) errors.push(`Baris ${i + 1}: huruf gred kosong.`);
    if (!Number.isFinite(b.min) || !Number.isFinite(b.max) || b.min > b.max) errors.push(`Gred ${b.grade}: julat tidak sah.`);
    if (i > 0 && b.min !== sorted[i - 1].max + 1) errors.push(`Julat antara ${sorted[i - 1].grade} dan ${b.grade} tidak bersambung (jangkaan bermula ${sorted[i - 1].max + 1}).`);
  }
  const names = bands.map((b) => String(b.grade || '').trim().toUpperCase());
  if (new Set(names).size !== names.length) errors.push('Huruf gred berulang.');
  return errors;
}
