// Analisis prestasi murid: tahun ke tahun, keputusan akhir, cadangan
import { DEFAULT_GRADING, normalizeGrading, schemeForStage, gradeFor, nextBand, isWeakBand, summarizeResult, mean, round, isNum, tpInfo } from './kpm.js';
import { subjectCategory } from './subjects.js';

const EXAM_ORDER = [
  /ujian\s*1|ujian bulanan|ub1|ujian pertama/i,
  /pertengahan|ppt|mid/i,
  /ujian\s*2|ub2/i,
  /matriks|mpt/i,
  /percubaan|trial/i,
  /uasa|akhir|pat|final|peperiksaan akhir/i
];

export function examRank(exam) {
  const e = String(exam || '');
  const idx = EXAM_ORDER.findIndex((re) => re.test(e));
  return idx === -1 ? 50 : idx * 10;
}

/** Senarai keputusan murid, disusun mengikut tahun & urutan peperiksaan. */
export function sortedResults(student) {
  const list = Object.entries(student?.results || {}).map(([id, r]) => ({ id, ...r }));
  list.sort((a, b) => (Number(a.year) || 0) - (Number(b.year) || 0) || examRank(a.exam) - examRank(b.exam) || String(a.exam).localeCompare(String(b.exam)) || (a.createdAtMs || 0) - (b.createdAtMs || 0));
  return list;
}

/** Senarai jenis peperiksaan unik murid / kelas. */
export function examTypes(students) {
  const set = new Set();
  for (const s of [].concat(students || [])) for (const r of Object.values(s?.results || {})) if (r?.exam) set.add(r.exam);
  return [...set].sort((a, b) => examRank(a) - examRank(b));
}

/**
 * Bina garis masa (siri) untuk graf.
 * mode = 'year'  → satu titik setiap tahun (purata semua peperiksaan dalam tahun itu)
 * mode = 'exam'  → satu titik setiap peperiksaan (cth. PPT 2025, PAT 2025, UASA 2026)
 * examFilter     → hanya peperiksaan tertentu (perbandingan setara, cth. UASA vs UASA)
 */
export function buildTimeline(student, grading = DEFAULT_GRADING, { mode = 'auto', examFilter = null } = {}) {
  const g = normalizeGrading(grading);
  let results = sortedResults(student);
  if (examFilter) results = results.filter((r) => r.exam === examFilter);
  const years = [...new Set(results.map((r) => Number(r.year)).filter(Boolean))];
  const effectiveMode = mode === 'auto' ? (years.length >= 2 ? 'year' : 'exam') : mode;

  const groups = [];
  if (effectiveMode === 'year') {
    for (const y of years) groups.push({ label: String(y), year: y, results: results.filter((r) => Number(r.year) === y) });
  } else {
    for (const r of results) groups.push({ label: `${shortExam(r.exam)} ${r.year}`, year: Number(r.year), results: [r] });
  }

  const subjectNames = new Map();
  const periods = groups.map((grp) => {
    const summaries = grp.results.map((r) => summarizeResult(r, g));
    const bySubject = {};
    for (const sum of summaries) {
      for (const s of sum.subjects) {
        subjectNames.set(s.key, s.name);
        if (!bySubject[s.key]) bySubject[s.key] = { pct: [], tp: [], name: s.name };
        if (s.percent !== null) bySubject[s.key].pct.push(s.percent);
        if (s.tp !== null) bySubject[s.key].tp.push(s.tp);
      }
    }
    const stage = grp.results[grp.results.length - 1]?.stage;
    const scheme = schemeForStage(stage, g);
    const subjects = {};
    for (const [key, v] of Object.entries(bySubject)) {
      const pct = v.pct.length ? round(mean(v.pct), 1) : null;
      const band = pct !== null ? gradeFor(pct, scheme) : null;
      const tp = v.tp.length ? round(mean(v.tp), 1) : null;
      subjects[key] = { name: v.name, pct, grade: band?.grade ?? null, tp, tpPct: tp !== null ? round((tp / 6) * 100, 1) : null };
    }
    const pctVals = Object.values(subjects).map((s) => s.pct).filter(isNum);
    const tpVals = Object.values(subjects).map((s) => s.tp).filter(isNum);
    const avg = pctVals.length ? round(mean(pctVals), 1) : null;
    const tpAvg = tpVals.length ? round(mean(tpVals), 2) : null;
    return {
      label: grp.label,
      year: grp.year,
      stage,
      scheme,
      exams: grp.results.map((r) => r.exam),
      subjects,
      avg,
      avgGrade: avg !== null ? gradeFor(avg, scheme)?.grade ?? null : null,
      tpAvg,
      tpPct: tpAvg !== null ? round((tpAvg / 6) * 100, 1) : null
    };
  });

  return { mode: effectiveMode, periods, subjectKeys: [...subjectNames.keys()], subjectNames: Object.fromEntries(subjectNames) };
}

export function shortExam(exam) {
  const e = String(exam || '').trim();
  const m = e.match(/\(([^)]+)\)/);
  if (m) return m[1];
  if (e.length <= 12) return e;
  return e.split(/\s+/).map((w) => w[0]).join('').toUpperCase();
}

const THRESHOLD = 1; // perubahan < 1 mata peratus dianggap kekal

export function trendWord(delta, threshold = THRESHOLD) {
  if (!isNum(delta)) return 'tiada';
  if (delta >= threshold) return 'naik';
  if (delta <= -threshold) return 'turun';
  return 'kekal';
}

/** Kecerunan regresi linear (mata/tempoh) untuk ≥ 2 titik. */
export function slope(values) {
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => isNum(v));
  if (pts.length < 2) return null;
  const n = pts.length;
  const sx = pts.reduce((a, [x]) => a + x, 0);
  const sy = pts.reduce((a, [, y]) => a + y, 0);
  const sxx = pts.reduce((a, [x]) => a + x * x, 0);
  const sxy = pts.reduce((a, [x, y]) => a + x * y, 0);
  const d = n * sxx - sx * sx;
  if (d === 0) return 0;
  return (n * sxy - sx * sy) / d;
}

/**
 * Bandingkan tempoh terkini dengan tempoh sebelumnya.
 * Pulangkan perbezaan setiap subjek, keseluruhan, dan keputusan akhir.
 */
export function compareTimeline(timeline) {
  const ps = timeline.periods;
  const last = ps[ps.length - 1] || null;
  const prev = ps.length >= 2 ? ps[ps.length - 2] : null;
  const subjects = timeline.subjectKeys.map((key) => {
    const series = ps.map((p) => p.subjects[key]?.pct ?? null);
    const tpSeries = ps.map((p) => p.subjects[key]?.tp ?? null);
    // perbandingan: nilai terkini vs nilai sebelumnya yang wujud
    const idxLast = lastIndex(series);
    const idxPrev = idxLast > 0 ? lastIndex(series.slice(0, idxLast)) : -1;
    const delta = idxLast >= 0 && idxPrev >= 0 ? round(series[idxLast] - series[idxPrev], 1) : null;
    const tIdxLast = lastIndex(tpSeries);
    const tIdxPrev = tIdxLast > 0 ? lastIndex(tpSeries.slice(0, tIdxLast)) : -1;
    const tpDelta = tIdxLast >= 0 && tIdxPrev >= 0 ? round(tpSeries[tIdxLast] - tpSeries[tIdxPrev], 1) : null;
    const yoy = series.map((v, i) => {
      if (i === 0 || !isNum(v)) return null;
      const j = lastIndex(series.slice(0, i));
      return j >= 0 ? round(v - series[j], 1) : null;
    });
    return {
      key,
      name: timeline.subjectNames[key] || key,
      series,
      tpSeries,
      yoy,
      latest: idxLast >= 0 ? series[idxLast] : null,
      previous: idxPrev >= 0 ? series[idxPrev] : null,
      latestGrade: idxLast >= 0 ? ps[idxLast].subjects[key]?.grade ?? null : null,
      delta,
      trend: trendWord(delta),
      tpLatest: tIdxLast >= 0 ? tpSeries[tIdxLast] : null,
      tpDelta,
      tpTrend: trendWord(tpDelta, 0.5),
      slope: slope(series)
    };
  });

  const overallSeries = ps.map((p) => p.avg);
  const tpOverallSeries = ps.map((p) => p.tpAvg);
  // Keseluruhan: banding purata subjek yang SAMA dalam kedua-dua tempoh (adil)
  let overallDelta = null;
  if (last && prev) {
    const common = timeline.subjectKeys.filter((k) => isNum(last.subjects[k]?.pct) && isNum(prev.subjects[k]?.pct));
    const countIn = (p) => timeline.subjectKeys.filter((k) => isNum(p.subjects[k]?.pct)).length;
    const sameSet = common.length > 0 && common.length === countIn(last) && common.length === countIn(prev);
    if (sameSet && isNum(last.avg) && isNum(prev.avg)) {
      // Subjek sama: guna purata yang dipaparkan supaya beza konsisten dengan nombor di skrin (61.3 → 65.5 = +4.2)
      overallDelta = round(last.avg - prev.avg, 1);
    } else if (common.length) {
      overallDelta = round(mean(common.map((k) => last.subjects[k].pct)) - mean(common.map((k) => prev.subjects[k].pct)), 1);
    } else if (isNum(last.avg) && isNum(prev.avg)) {
      overallDelta = round(last.avg - prev.avg, 1);
    }
  }
  const tpOverallDelta = last && prev && isNum(last.tpAvg) && isNum(prev.tpAvg) ? round(last.tpAvg - prev.tpAvg, 2) : null;
  const verdict = trendWord(overallDelta);

  return {
    last,
    prev,
    subjects,
    overallSeries,
    tpOverallSeries,
    overallDelta,
    tpOverallDelta,
    tpVerdict: trendWord(tpOverallDelta, 0.25),
    verdict,
    improved: subjects.filter((s) => s.trend === 'naik').sort((a, b) => b.delta - a.delta),
    declined: subjects.filter((s) => s.trend === 'turun').sort((a, b) => a.delta - b.delta),
    steady: subjects.filter((s) => s.trend === 'kekal'),
    overallSlope: slope(overallSeries)
  };
}

function lastIndex(arr) {
  for (let i = arr.length - 1; i >= 0; i--) if (isNum(arr[i])) return i;
  return -1;
}

export const VERDICT_TEXT = {
  naik: { title: 'MENINGKAT', tone: 'up', sentence: 'Prestasi keseluruhan meningkat berbanding tempoh sebelumnya.' },
  turun: { title: 'MENURUN', tone: 'down', sentence: 'Prestasi keseluruhan menurun berbanding tempoh sebelumnya.' },
  kekal: { title: 'KEKAL', tone: 'flat', sentence: 'Prestasi keseluruhan kekal stabil berbanding tempoh sebelumnya.' },
  tiada: { title: 'BELUM CUKUP DATA', tone: 'none', sentence: 'Perlukan sekurang-kurangnya dua tempoh keputusan (cth. tahun lepas dan tahun ini) untuk perbandingan.' }
};

// ---------------------------------------------------------------------
// Cadangan penambahbaikan (berasaskan peraturan, Bahasa Melayu)
// ---------------------------------------------------------------------
const TIPS = {
  bahasa: [
    'Membaca 20–30 minit setiap hari (akhbar, novel, bahan KOMSAS/literature) untuk menambah kosa kata.',
    'Menulis sekurang-kurangnya 2 karangan/esei seminggu dan minta guru menyemak serta memberi maklum balas.',
    'Membina buku nota kosa kata, peribahasa/idiom dan tatabahasa; ulang kaji dengan kad imbas.',
    'Latih tubi soalan pemahaman dan penulisan mengikut format UASA/SPM terkini.'
  ],
  matematik: [
    'Kuasai konsep asas setiap topik sebelum latih tubi; tanya guru jika ada konsep yang tidak jelas.',
    'Selesaikan 10–15 soalan setiap hari bagi topik yang lemah dan tunjukkan langkah kerja lengkap.',
    'Semak semula kesilapan lazim (tanda, unit, pengiraan) dalam buku catatan kesilapan.',
    'Gunakan kertas soalan tahun lepas dan soalan KBAT; hafal formula dengan kad imbas.'
  ],
  sains: [
    'Fahami konsep melalui peta minda, rajah dan video eksperimen.',
    'Latih soalan kemahiran proses sains: pemboleh ubah, hipotesis, inferens dan kesimpulan.',
    'Ulang kaji istilah saintifik dan definisi penting setiap minggu.',
    'Jawab soalan berstruktur dan KBAT daripada kertas tahun lepas.'
  ],
  kemanusiaan: [
    'Buat nota ringkas, garis masa dan peta minda bagi setiap bab.',
    'Latih menjawab soalan esei dengan struktur isi + huraian + contoh.',
    'Ulang kaji secara berkala (ulang kaji berselang) untuk mengukuhkan ingatan fakta.',
    'Kaitkan fakta dengan peristiwa semasa supaya lebih mudah difahami.'
  ],
  agama: [
    'Hafal dan fahami dalil/nilai murni serta maksudnya; ulang bersama rakan.',
    'Latih soalan aplikasi berasaskan situasi kehidupan harian.',
    'Amalkan nilai yang dipelajari dan lakukan hafazan/tasmik berkala bersama guru.'
  ],
  teknikal: [
    'Latih kerja amali/projek secara konsisten dan simpan portfolio.',
    'Fahami carta alir, algoritma atau lakaran teknikal langkah demi langkah.',
    'Ulang kaji istilah teknikal dan latih soalan berasaskan projek.'
  ],
  akaun: [
    'Latih penyediaan akaun lengkap (jurnal, lejar, imbangan duga, penyata) setiap minggu.',
    'Fahami persamaan perakaunan dan semak setiap catatan dua kali.',
    'Gunakan soalan tahun lepas untuk membiasakan format jawapan.'
  ],
  seni: [
    'Latih kemahiran praktikal secara konsisten dan bina portfolio hasil kerja.',
    'Fahami teori asas dan istilah serta minta maklum balas guru tentang hasil kerja.'
  ],
  jasmani: [
    'Latih kemahiran fizikal secara berkala dan fahami teori kesihatan/kecergasan.',
    'Catat kemajuan kecergasan dan tetapkan sasaran mingguan.'
  ],
  umum: [
    'Kenal pasti topik lemah bersama guru subjek dan sediakan pelan ulang kaji khusus.',
    'Latih tubi soalan mengikut format pentaksiran terkini setiap minggu.'
  ]
};

const GENERAL_PLAN = [
  'Tetapkan sasaran SMART bagi setiap subjek fokus (contoh: naik 10 markah atau satu gred dalam peperiksaan akan datang).',
  'Sediakan jadual ulang kaji mingguan 30–45 minit sehari dan utamakan subjek yang menurun.',
  'Latih tubi soalan format UASA/SPM terkini serta kertas tahun lepas sekurang-kurangnya seminggu sekali.',
  'Berjumpa guru subjek sebulan sekali untuk menyemak kemajuan dan pembetulan.',
  'Sertai kelas tambahan, bimbingan rakan sebaya atau program intervensi PBD bagi subjek TP di bawah tahap minimum.',
  'Jaga kehadiran ke sekolah, tidur yang cukup dan hadkan masa skrin semasa minggu peperiksaan.',
  'Libatkan ibu bapa: semak buku latihan secara berkala dan beri galakan positif.'
];

/**
 * Hasilkan cadangan untuk murid.
 * @returns {{ focus: Array, strengths: Array, plan: string[], targets: Array, tpAlerts: Array, summary: string }}
 */
export function buildSuggestions(student, grading = DEFAULT_GRADING, timelineOpts = {}) {
  const g = normalizeGrading(grading);
  const tl = buildTimeline(student, g, timelineOpts);
  const cmp = compareTimeline(tl);
  const last = cmp.last;
  const scheme = last ? last.scheme : schemeForStage('Y4', g);
  const nextYear = (last?.year || new Date().getFullYear()) + 1;

  const focusMap = new Map();
  const addFocus = (s, reason, severity) => {
    const cur = focusMap.get(s.key);
    if (cur) {
      cur.reasons.push(reason);
      cur.severity = Math.max(cur.severity, severity);
    } else {
      focusMap.set(s.key, { key: s.key, name: s.name, reasons: [reason], severity, latest: s.latest, delta: s.delta, grade: s.latestGrade, tp: s.tpLatest, cat: subjectCategory(s.key) });
    }
  };

  for (const s of cmp.subjects) {
    if (s.trend === 'turun') addFocus(s, `Menurun ${Math.abs(s.delta)} mata peratus (${s.previous}% → ${s.latest}%).`, 2 + Math.min(3, Math.abs(s.delta) / 10));
    const band = isNum(s.latest) ? gradeFor(s.latest, scheme) : null;
    if (band && isWeakBand(band, scheme)) addFocus(s, `Gred semasa ${band.grade} (${band.label}) — perlu intervensi.`, 3);
    if (isNum(s.tpLatest) && s.tpLatest < g.tp.minimum) addFocus(s, `TP ${round(s.tpLatest, 1)} di bawah tahap minimum TP${g.tp.minimum}.`, 2.5);
    if (s.tpTrend === 'turun') addFocus(s, `Tahap Penguasaan menurun (${s.tpDelta}).`, 1.5);
  }

  const focus = [...focusMap.values()]
    .sort((a, b) => b.severity - a.severity || (a.latest ?? 101) - (b.latest ?? 101))
    .map((f) => ({ ...f, tips: (TIPS[f.cat] || TIPS.umum).slice(0, 3) }));

  const strengths = cmp.improved.slice(0, 3).map((s) => ({ key: s.key, name: s.name, delta: s.delta, latest: s.latest, text: `${s.name} meningkat ${s.delta} mata peratus — kekalkan momentum dan strategi yang sama.` }));

  // Sasaran tahun hadapan bagi subjek fokus (atau semua subjek jika tiada fokus)
  const targetBase = focus.length ? focus.map((f) => cmp.subjects.find((s) => s.key === f.key)) : cmp.subjects;
  const targets = targetBase
    .filter((s) => s && isNum(s.latest))
    .slice(0, 8)
    .map((s) => {
      const band = gradeFor(s.latest, scheme);
      const nb = nextBand(band, scheme);
      const target = Math.min(100, Math.max(Math.ceil(s.latest + 5), nb ? nb.min : Math.ceil(s.latest)));
      const targetBand = gradeFor(target, scheme);
      return { key: s.key, name: s.name, current: s.latest, currentGrade: band?.grade, target, targetGrade: targetBand?.grade, gap: round(target - s.latest, 1), year: nextYear };
    });

  const tpAlerts = cmp.subjects
    .filter((s) => isNum(s.tpLatest) && s.tpLatest < g.tp.minimum)
    .map((s) => ({ key: s.key, name: s.name, tp: s.tpLatest, info: tpInfo(s.tpLatest, g) }));

  const v = VERDICT_TEXT[cmp.verdict];
  let summary = v.sentence;
  if (cmp.verdict !== 'tiada' && isNum(cmp.overallDelta)) {
    summary = `${v.sentence} Purata ${cmp.prev?.label} ${cmp.prev?.avg ?? '–'}% → ${cmp.last?.label} ${cmp.last?.avg ?? '–'}% (${cmp.overallDelta > 0 ? '+' : ''}${cmp.overallDelta}).`;
  }
  if (focus.length) summary += ` Fokus utama: ${focus.slice(0, 3).map((f) => f.name).join(', ')}.`;

  return { timeline: tl, comparison: cmp, focus, strengths, targets, tpAlerts, plan: GENERAL_PLAN, summary, nextYear, verdict: cmp.verdict };
}

/** Ringkasan kelas (untuk papan pemuka & analitik). */
export function classOverview(students, grading = DEFAULT_GRADING, { year = null, exam = null } = {}) {
  const g = normalizeGrading(grading);
  const perStudent = [];
  const subjectAgg = {};
  const gradeDist = {};
  const tpDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let scheme = null;
  for (const st of students) {
    const list = sortedResults(st).filter((r) => (year ? Number(r.year) === Number(year) : true) && (exam ? r.exam === exam : true));
    const r = list[list.length - 1];
    if (!r) continue;
    const sum = summarizeResult(r, g);
    scheme = scheme || sum.scheme;
    perStudent.push({ student: st, result: r, summary: sum });
    for (const s of sum.subjects) {
      if (!subjectAgg[s.key]) subjectAgg[s.key] = { key: s.key, name: s.name, pct: [], tp: [] };
      if (s.percent !== null) subjectAgg[s.key].pct.push(s.percent);
      if (s.tp !== null) subjectAgg[s.key].tp.push(s.tp);
      if (s.grade) gradeDist[s.grade] = (gradeDist[s.grade] || 0) + 1;
      if (s.tp !== null) tpDist[s.tp] += 1;
    }
  }
  const subjects = Object.values(subjectAgg).map((s) => ({ key: s.key, name: s.name, avg: s.pct.length ? round(mean(s.pct), 1) : null, tpAvg: s.tp.length ? round(mean(s.tp), 2) : null, n: s.pct.length }));
  const avgs = perStudent.map((p) => p.summary.exam.avgPct).filter(isNum);
  const tps = perStudent.map((p) => p.summary.tp.avg).filter(isNum);
  return {
    scheme: scheme || schemeForStage('Y4', g),
    perStudent,
    subjects,
    gradeDist,
    tpDist,
    count: perStudent.length,
    avg: avgs.length ? round(mean(avgs), 1) : null,
    tpAvg: tps.length ? round(mean(tps), 2) : null,
    tpPct: tps.length ? round((mean(tps) / 6) * 100, 1) : null
  };
}
