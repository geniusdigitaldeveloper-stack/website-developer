// Ringkasan setiap murid untuk papan pemuka, senarai kelas & laporan
import { useMemo } from 'react';
import { sortedResults, buildTimeline, compareTimeline, examTypes } from './analysis.js';
import { summarizeResult, levelOfStage, mean, round, isNum } from './kpm.js';

export function latestResult(student, { year = null, exam = null } = {}) {
  const list = sortedResults(student).filter((r) => (year ? Number(r.year) === Number(year) : true) && (exam ? r.exam === exam : true));
  return list[list.length - 1] || null;
}

export function studentLevel(student, classById = {}) {
  return classById[student.classId]?.level || levelOfStage(latestResult(student)?.stage) || 'rendah';
}

export function snapshot(student, grading, filter = {}) {
  const latest = latestResult(student, filter);
  const summary = latest ? summarizeResult(latest, grading) : null;
  const timeline = buildTimeline(student, grading, filter.exam ? { examFilter: filter.exam } : {});
  const comparison = compareTimeline(timeline);
  return { student, latest, summary, timeline, comparison };
}

export function useSnapshots(students, grading, filter = {}) {
  const key = `${filter.year || ''}|${filter.exam || ''}`;
  return useMemo(
    () => students.map((s) => snapshot(s, grading, filter)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [students, grading, key]
  );
}

/** Agregat siri tahunan: purata peperiksaan & TP bagi setiap tahun (untuk sparkline/graf kelas). */
export function yearlySeries(snaps) {
  const byYear = new Map();
  for (const sn of snaps) {
    for (const p of sn.timeline.periods) {
      const y = p.year;
      if (!y) continue;
      if (!byYear.has(y)) byYear.set(y, { exam: [], tp: [] });
      if (isNum(p.avg)) byYear.get(y).exam.push(p.avg);
      if (isNum(p.tpAvg)) byYear.get(y).tp.push(p.tpAvg);
    }
  }
  const years = [...byYear.keys()].sort((a, b) => a - b);
  return {
    years,
    exam: years.map((y) => (byYear.get(y).exam.length ? round(mean(byYear.get(y).exam), 1) : null)),
    tp: years.map((y) => (byYear.get(y).tp.length ? round(mean(byYear.get(y).tp), 2) : null))
  };
}

export function aggregate(snaps) {
  const withExam = snaps.filter((s) => isNum(s.summary?.exam.avgPct));
  const withTp = snaps.filter((s) => isNum(s.summary?.tp.avg));
  const compared = snaps.filter((s) => s.comparison.verdict !== 'tiada');
  const deltas = compared.map((s) => s.comparison.overallDelta).filter(isNum);
  const tpDeltas = compared.map((s) => s.comparison.tpOverallDelta).filter(isNum);
  return {
    count: snaps.length,
    examAvg: withExam.length ? round(mean(withExam.map((s) => s.summary.exam.avgPct)), 1) : null,
    tpAvg: withTp.length ? round(mean(withTp.map((s) => s.summary.tp.avg)), 2) : null,
    tpPct: withTp.length ? round(mean(withTp.map((s) => s.summary.tp.pct)), 1) : null,
    examDelta: deltas.length ? round(mean(deltas), 1) : null,
    tpDelta: tpDeltas.length ? round(mean(tpDeltas), 2) : null,
    up: compared.filter((s) => s.comparison.verdict === 'naik'),
    down: compared.filter((s) => s.comparison.verdict === 'turun'),
    flat: compared.filter((s) => s.comparison.verdict === 'kekal'),
    compared: compared.length
  };
}

export { examTypes };
