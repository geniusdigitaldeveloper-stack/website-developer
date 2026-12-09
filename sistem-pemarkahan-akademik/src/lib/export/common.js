// Model data laporan dikongsi oleh semua pengeksport (Excel / PDF / Word / Cetak)
import { buildSuggestions, VERDICT_TEXT } from '../analysis.js';
import { summarizeResult, stageLabel, isNum } from '../kpm.js';
import { latestResult } from '../snapshots.js';
import { subjectShort } from '../subjects.js';
import { fmt, fmtSigned } from '../text.js';

export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const OVERALL = '#2b1a1e';

export function trendLabel(t) {
  return t === 'naik' ? 'Naik' : t === 'turun' ? 'Menurun' : t === 'kekal' ? 'Kekal' : '–';
}

export function safeFileName(s) {
  return String(s || 'laporan')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'laporan';
}

/** Data lengkap setiap murid untuk laporan. */
export function buildReportData({ students, grading, classById = {}, filter = {} }) {
  return students.map((st) => {
    const latest = latestResult(st, filter);
    const summary = latest ? summarizeResult(latest, grading) : null;
    const sug = buildSuggestions(st, grading, filter.exam ? { examFilter: filter.exam } : {});
    return { student: st, cls: classById[st.classId] || null, latest, summary, sug };
  });
}

/** Subjek gabungan (ikut susunan) daripada keputusan terkini semua murid. */
export function subjectColumns(items) {
  const map = new Map();
  for (const it of items) {
    for (const s of it.summary?.subjects || []) {
      if (!map.has(s.key)) map.set(s.key, { key: s.key, name: s.name, order: s.order, short: subjectShort(s.key, s.name) });
      else map.get(s.key).order = Math.min(map.get(s.key).order, s.order);
    }
  }
  return [...map.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ms'));
}

/** Jadual senarai kelas — DUA bahagian berasingan: Peperiksaan & Tahap Penguasaan. */
export function classTables(items) {
  const subjects = subjectColumns(items);
  const examHead = ['Bil', 'Nama Murid', ...subjects.flatMap((s) => [`${s.short} (M)`, `${s.short} (G)`]), 'Purata %', 'Gred', 'Perubahan'];
  const examRows = items.map((it, i) => {
    const bySub = Object.fromEntries((it.summary?.subjects || []).map((s) => [s.key, s]));
    const cmp = it.sug.comparison;
    return [
      i + 1,
      it.student.name,
      ...subjects.flatMap((s) => {
        const v = bySub[s.key];
        return [v && isNum(v.mark) ? fmt(v.mark) : '–', v?.grade || '–'];
      }),
      isNum(it.summary?.exam.avgPct) ? fmt(it.summary.exam.avgPct) : '–',
      it.summary?.exam.avgGrade || '–',
      cmp.verdict === 'tiada' ? '–' : `${fmtSigned(cmp.overallDelta)} ${trendLabel(cmp.verdict)}`
    ];
  });
  const tpHead = ['Bil', 'Nama Murid', ...subjects.map((s) => `${s.short} TP`), 'Purata TP', '% TP', 'Perubahan TP'];
  const tpRows = items.map((it, i) => {
    const bySub = Object.fromEntries((it.summary?.subjects || []).map((s) => [s.key, s]));
    const cmp = it.sug.comparison;
    return [
      i + 1,
      it.student.name,
      ...subjects.map((s) => (isNum(bySub[s.key]?.tp) ? `TP${bySub[s.key].tp}` : '–')),
      isNum(it.summary?.tp.avg) ? fmt(it.summary.tp.avg, 2) : '–',
      isNum(it.summary?.tp.pct) ? `${fmt(it.summary.tp.pct)}%` : '–',
      isNum(cmp.tpOverallDelta) ? `${fmtSigned(cmp.tpOverallDelta, 2)} ${trendLabel(cmp.tpVerdict)}` : '–'
    ];
  });
  return { subjects, exam: { head: examHead, rows: examRows }, tp: { head: tpHead, rows: tpRows } };
}

/** Bahagian peperiksaan seorang murid. */
export function examTable(it) {
  const head = ['Subjek', 'Markah', 'Peratus', 'Gred', 'Tahap'];
  const rows = (it.summary?.subjects || []).filter((s) => isNum(s.mark) || s.grade).map((s) => [s.name, isNum(s.mark) ? `${fmt(s.mark)}${s.full !== 100 ? ` / ${s.full}` : ''}` : '–', isNum(s.percent) ? `${fmt(s.percent)}%` : '–', s.grade || '–', s.gradeLabel || '–']);
  return { head, rows };
}

/** Bahagian Tahap Penguasaan seorang murid (berasingan). */
export function tpTable(it, grading) {
  const head = ['Subjek', 'TP', 'Tafsiran', '% Penguasaan'];
  const rows = (it.summary?.subjects || [])
    .filter((s) => isNum(s.tp))
    .map((s) => {
      const lv = grading.tp.levels.find((l) => l.tp === s.tp);
      return [s.name, `TP${s.tp}`, lv ? `${lv.title} — ${lv.label}` : '–', `${fmt(s.tpPercent)}%`];
    });
  return { head, rows };
}

/** Jadual perbandingan tahun ke tahun (subjek di kiri, tahun di atas/bawah). */
export function comparisonTable(it) {
  const tl = it.sug.timeline;
  const cmp = it.sug.comparison;
  const head = ['Subjek', ...tl.periods.map((p) => p.label), 'Perbezaan', 'Keputusan'];
  const cell = (series, yoy, i) => {
    const v = series[i];
    if (!isNum(v)) return '–';
    const d = yoy?.[i];
    return isNum(d) ? `${fmt(v)}% (${fmtSigned(d)} ${d > 0 ? 'naik' : d < 0 ? 'menurun' : 'kekal'})` : `${fmt(v)}%`;
  };
  const rows = cmp.subjects.map((s) => [s.name, ...tl.periods.map((_, i) => cell(s.series, s.yoy, i)), isNum(s.delta) ? fmtSigned(s.delta) : '–', trendLabel(s.trend)]);
  const overallYoy = cmp.overallSeries.map((v, i) => (i > 0 && isNum(v) && isNum(cmp.overallSeries[i - 1]) ? Math.round((v - cmp.overallSeries[i - 1]) * 10) / 10 : null));
  rows.push(['PURATA KESELURUHAN', ...tl.periods.map((_, i) => cell(cmp.overallSeries, overallYoy, i)), isNum(cmp.overallDelta) ? fmtSigned(cmp.overallDelta) : '–', trendLabel(cmp.verdict)]);
  return { head, rows };
}

export function verdictText(it) {
  const v = VERDICT_TEXT[it.sug.verdict] || VERDICT_TEXT.tiada;
  return { title: v.title, tone: v.tone, summary: it.sug.summary };
}

export function infoLines(it, { teacher } = {}) {
  const r = it.latest;
  return [
    ['Nama', it.student.name],
    ['No. KP', it.student.ic || '–'],
    ['Kelas', it.cls?.name || 'Tanpa kelas'],
    ['Tahap', r ? stageLabel(r.stage) : it.cls ? stageLabel(it.cls.stage) : '–'],
    ['Peperiksaan', r ? `${r.exam} ${r.year}` : '–'],
    ['Guru', teacher?.name || '–']
  ];
}

export function headerInfo({ teacher, app, cls, filter }) {
  const school = cls?.schoolName || teacher?.schoolName || '';
  return {
    school,
    appName: app?.appName || 'Sistem Pemarkahan Akademik',
    teacherName: teacher?.name || '',
    logo: teacher?.schoolLogo || app?.logo || '',
    filterText: filter?.exam || filter?.year ? `${filter.exam || 'Semua peperiksaan'}${filter.year ? ` ${filter.year}` : ''}` : 'Keputusan terkini',
    generatedAt: new Date().toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur' })
  };
}

/** Siri graf: subjek (maks 8, ikut palet tetap) + garis purata keseluruhan. */
export function chartSeries(it, mode = 'exam') {
  const tl = it.sug.timeline;
  const cmp = it.sug.comparison;
  const subjects = cmp.subjects.slice(0, 8).map((s, i) => ({
    key: s.key,
    name: s.name,
    color: SERIES[i % SERIES.length],
    values: mode === 'tp' ? s.tpSeries : s.series
  }));
  const overall = { key: '_all', name: mode === 'tp' ? 'Purata TP' : 'Purata keseluruhan', color: OVERALL, values: mode === 'tp' ? cmp.tpOverallSeries : cmp.overallSeries, emphasis: true };
  return { labels: tl.periods.map((p) => p.label), series: [...subjects, overall] };
}

/** Data URL → Uint8Array (untuk docx). */
export function dataUrlToBytes(dataUrl) {
  const b64 = String(dataUrl).split(',')[1] || '';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Muat turun Blob sebagai fail (berfungsi pada iOS/Android/desktop). */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 4000);
}
