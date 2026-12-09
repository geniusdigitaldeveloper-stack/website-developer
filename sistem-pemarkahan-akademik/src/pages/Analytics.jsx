import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Users, Percent, Target, ShieldCheck, Trophy, BarChart3 } from 'lucide-react';
import StatsCard from '../components/ui/StatsCard.jsx';
import GlassCard from '../components/ui/GlassCard.jsx';
import { BarChart, Donut, LineChart, EXAM_COLOR, TP_COLOR, EMPHASIS_COLOR } from '../components/ui/Charts.jsx';
import { Segmented, SectionTitle, Avatar, GradeBadge, TPBadge, TrendChip, EmptyState } from '../components/ui/Misc.jsx';
import { useData, usePref } from '../context/DataContext.jsx';
import { examOptions } from '../components/reports/ExportModal.jsx';
import { useSnapshots, aggregate, yearlySeries, studentLevel } from '../lib/snapshots.js';
import { classOverview } from '../lib/analysis.js';
import { subjectShort } from '../lib/subjects.js';
import { LEVELS, stageLabel, isNum, round } from '../lib/kpm.js';
import { fmt } from '../lib/text.js';
import { navigate } from '../lib/router.js';
import { stagger } from '../components/ui/motion.js';

// Rampa ordinal satu rona (gred terbaik paling gelap); label & jadual sentiasa disertakan
const GRADE_RAMP = ['#4a1029', '#68193b', '#7d1f46', '#962c56', '#b13f69', '#cc6489'];
const SPM_GROUPS = [
  { label: 'A+ / A / A-', grades: ['A+', 'A', 'A-'] },
  { label: 'B+ / B', grades: ['B+', 'B'] },
  { label: 'C+ / C', grades: ['C+', 'C'] },
  { label: 'D', grades: ['D'] },
  { label: 'E', grades: ['E'] },
  { label: 'G', grades: ['G'] }
];

export default function Analytics() {
  const { classes, classById, students, grading } = useData();
  const [level, setLevel] = usePref('ana-level', 'rendah');
  const [classId, setClassId] = useState('');
  const [examKey, setExamKey] = useState('');
  const [rankBy, setRankBy] = useState('exam');
  const [trendMode, setTrendMode] = useState('exam');

  const levelClasses = classes.filter((c) => (c.level || 'rendah') === level);
  const pool = useMemo(() => {
    let list = students.filter((s) => studentLevel(s, classById) === level);
    if (classId) list = list.filter((s) => s.classId === classId);
    return list;
  }, [students, classById, level, classId]);
  const filter = useMemo(() => {
    if (!examKey) return {};
    const [year, ...rest] = examKey.split('|');
    return { year: Number(year), exam: rest.join('|') };
  }, [examKey]);
  const options = useMemo(() => examOptions(pool), [pool]);
  const snaps = useSnapshots(pool, grading, filter);
  const agg = useMemo(() => aggregate(snaps), [snaps]);
  const ov = useMemo(() => classOverview(pool, grading, filter), [pool, grading, filter]);
  const series = useMemo(() => yearlySeries(snaps), [snaps]);

  // Taburan gred: hanya skim majoriti (elak campur UASA & SPM)
  const scheme = ov.scheme;
  const sameScheme = ov.perStudent.filter((p) => p.summary.scheme.id === scheme.id);
  const counts = {};
  for (const p of sameScheme) for (const s of p.summary.subjects) if (s.grade) counts[s.grade] = (counts[s.grade] || 0) + 1;
  const segments = (scheme.id === 'spm' ? SPM_GROUPS : scheme.bands.map((b) => ({ label: b.grade, grades: [b.grade] })))
    .slice(0, 6)
    .map((g, i) => ({ label: g.label, value: g.grades.reduce((a, x) => a + (counts[x] || 0), 0), color: GRADE_RAMP[i] }));
  const totalGrades = segments.reduce((a, s) => a + s.value, 0);
  const minBand = scheme.bands.find((b) => b.grade === scheme.minimumGrade);
  const subjMarks = sameScheme.flatMap((p) => p.summary.subjects.filter((s) => isNum(s.percent)));
  const reachedPct = subjMarks.length && minBand ? round((subjMarks.filter((s) => Math.round(s.percent) >= minBand.min).length / subjMarks.length) * 100, 1) : null;
  const tpAll = ov.perStudent.flatMap((p) => p.summary.subjects.filter((s) => isNum(s.tp)));
  const tpMinPct = tpAll.length ? round((tpAll.filter((s) => s.tp >= grading.tp.minimum).length / tpAll.length) * 100, 1) : null;

  const examBars = ov.subjects.filter((s) => s.avg !== null).sort((a, b) => b.avg - a.avg).map((s) => ({ label: subjectShort(s.key, s.name), fullLabel: s.name, v: s.avg }));
  const tpBars = ov.subjects.filter((s) => s.tpAvg !== null).sort((a, b) => b.tpAvg - a.tpAvg).map((s) => ({ label: subjectShort(s.key, s.name), fullLabel: s.name, v: s.tpAvg }));
  const tpDistBars = [1, 2, 3, 4, 5, 6].map((t) => ({ label: `TP${t}`, v: ov.tpDist[t] || 0 }));
  const tpDistMax = Math.max(4, ...tpDistBars.map((b) => b.v));

  const ranked = [...snaps]
    .filter((s) => (rankBy === 'exam' ? isNum(s.summary?.exam.avgPct) : isNum(s.summary?.tp.avg)))
    .sort((a, b) => (rankBy === 'exam' ? b.summary.exam.avgPct - a.summary.exam.avgPct : b.summary.tp.avg - a.summary.tp.avg));

  return (
    <motion.div variants={stagger(0.07)} initial="initial" animate="animate" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink sm:text-2xl">Analitik</h2>
          <p className="text-sm text-ink-mute">Peperiksaan dan Tahap Penguasaan dianalisis secara berasingan.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={level} onChange={(v) => { setLevel(v); setClassId(''); setExamKey(''); }} size="sm" options={[{ value: 'rendah', label: LEVELS.rendah }, { value: 'menengah', label: LEVELS.menengah }]} />
          <select className="field !min-h-[2.4rem] !w-auto !py-1.5 text-sm" value={classId} onChange={(e) => { setClassId(e.target.value); setExamKey(''); }} aria-label="Pilih kelas">
            <option value="">Semua kelas</option>
            {levelClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {stageLabel(c.stage)} · {c.year}
              </option>
            ))}
          </select>
          <select className="field !min-h-[2.4rem] !w-auto !py-1.5 text-sm" value={examKey} onChange={(e) => setExamKey(e.target.value)} aria-label="Pilih peperiksaan">
            <option value="">Keputusan terkini</option>
            {options.map((o) => (
              <option key={`${o.year}|${o.exam}`} value={`${o.year}|${o.exam}`}>
                {o.exam} {o.year}
              </option>
            ))}
          </select>
        </div>
      </div>

      {pool.length === 0 ? (
        <GlassCard className="p-2">
          <EmptyState icon={BarChart3} title={`Tiada data ${LEVELS[level].toLowerCase()}`} text="Tambah murid & markah untuk melihat analitik." />
        </GlassCard>
      ) : (
        <>
          <motion.div variants={stagger(0.08)} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatsCard title="Murid dianalisis" value={ov.count} icon={Users} gradient subtitle={classId ? classById[classId]?.name : `${levelClasses.length} kelas`} />
            <StatsCard title="Purata peperiksaan" value={isNum(ov.avg) ? fmt(ov.avg) : '–'} suffix={isNum(ov.avg) ? '%' : ''} icon={Percent} spark={series.exam} subtitle={`Skim ${scheme.short}`} />
            <StatsCard title="Mencapai tahap minimum" value={isNum(reachedPct) ? fmt(reachedPct) : '–'} suffix={isNum(reachedPct) ? '%' : ''} icon={ShieldCheck} subtitle={`Subjek bergred ${scheme.minimumGrade} ke atas`} />
            <StatsCard title={`TP${grading.tp.minimum} ke atas`} value={isNum(tpMinPct) ? fmt(tpMinPct) : '–'} suffix={isNum(tpMinPct) ? '%' : ''} icon={Target} spark={series.tp} subtitle={isNum(ov.tpAvg) ? `Purata TP${fmt(ov.tpAvg, 2)} (berasingan)` : 'Tiada data TP'} />
          </motion.div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,1.1fr)]">
            <GlassCard className="p-4 sm:p-5">
              <SectionTitle title="Taburan gred peperiksaan" subtitle={`${scheme.name} · ${totalGrades} gred subjek`} />
              <div className="flex flex-col items-center gap-4 sm:flex-row 2xl:flex-col">
                <Donut segments={segments} center={totalGrades ? `${Math.round(((segments[0]?.value || 0) / totalGrades) * 100)}%` : '–'} sub={`gred ${segments[0]?.label || ''}`} />
                <table className="tbl w-full max-w-xs text-sm">
                  <tbody>
                    {segments.map((s) => (
                      <tr key={s.label}>
                        <td className="!py-1.5">
                          <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: s.color }} />
                          Gred {s.label}
                        </td>
                        <td className="!py-1.5 text-right font-semibold tabular-nums">{s.value}</td>
                        <td className="!py-1.5 text-right text-xs tabular-nums text-ink-mute">{totalGrades ? `${Math.round((s.value / totalGrades) * 100)}%` : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
            <GlassCard className="p-4 sm:p-5">
              <SectionTitle title="Bahagian 1 · Purata peperiksaan ikut subjek" subtitle="Peratus markah (0–100)" />
              <BarChart data={examBars} series={[{ key: 'v', name: 'Purata markah', color: EXAM_COLOR }]} max={100} />
            </GlassCard>
            <GlassCard className="p-4 sm:p-5 lg:col-span-2 2xl:col-span-1">
              <SectionTitle title="Bahagian 2 · Tahap Penguasaan" subtitle="Purata TP ikut subjek (1–6) & bilangan setiap TP" />
              <BarChart data={tpBars} series={[{ key: 'v', name: 'Purata TP', color: TP_COLOR, suffix: '' }]} max={6} valueSuffix="" height={190} />
              <div className="mt-3">
                <BarChart data={tpDistBars} series={[{ key: 'v', name: 'Bilangan', color: TP_COLOR, suffix: '' }]} max={tpDistMax} valueSuffix="" height={150} ticks={[0, Math.round(tpDistMax / 2), tpDistMax]} />
              </div>
            </GlassCard>
          </div>

          <GlassCard className="p-4 sm:p-5">
            <SectionTitle title="Trend tahun ke tahun (purata kumpulan)" subtitle="Bawah: tahun" right={<Segmented value={trendMode} onChange={setTrendMode} size="sm" options={[{ value: 'exam', label: 'Peperiksaan %' }, { value: 'tp', label: 'TP' }]} />} />
            <LineChart labels={series.years.map(String)} series={[{ key: 'avg', name: trendMode === 'exam' ? 'Purata peperiksaan' : 'Purata TP', color: trendMode === 'exam' ? EMPHASIS_COLOR : TP_COLOR, emphasis: true, values: trendMode === 'exam' ? series.exam : series.tp }]} yMax={trendMode === 'exam' ? 100 : 6} yTicks={trendMode === 'exam' ? undefined : [0, 1, 2, 3, 4, 5, 6]} valueSuffix={trendMode === 'exam' ? '%' : ''} height={240} />
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <SectionTitle
              title={<span className="inline-flex items-center gap-2"><Trophy size={17} className="text-amber-600" />Kedudukan murid</span>}
              subtitle="Disusun berasingan: markah peperiksaan ATAU Tahap Penguasaan"
              right={<Segmented value={rankBy} onChange={setRankBy} size="sm" options={[{ value: 'exam', label: 'Peperiksaan' }, { value: 'tp', label: 'Tahap Penguasaan' }]} />}
            />
            <div className="scroll-thin overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Nama</th>
                    <th>Kelas</th>
                    <th className="text-center">{rankBy === 'exam' ? 'Purata %' : 'Purata TP'}</th>
                    <th className="text-center">{rankBy === 'exam' ? 'Gred' : '% TP'}</th>
                    <th>Perubahan</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.slice(0, 50).map((s, i) => (
                    <tr key={s.student.id} className="cursor-pointer" onClick={() => navigate(`/murid/${s.student.id}`)}>
                      <td className="font-bold text-ink-mute">{i + 1}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar name={s.student.name} size={28} />
                          <span className="max-w-[16rem] truncate font-semibold">{s.student.name}</span>
                        </div>
                      </td>
                      <td className="text-ink-mute">{classById[s.student.classId]?.name || '–'}</td>
                      <td className="text-center font-bold tabular-nums">{rankBy === 'exam' ? `${fmt(s.summary.exam.avgPct)}%` : <TPBadge tp={s.summary.tp.avg} />}</td>
                      <td className="text-center">{rankBy === 'exam' ? <GradeBadge grade={s.summary.exam.avgGrade} scheme={s.summary.scheme} /> : `${fmt(s.summary.tp.pct)}%`}</td>
                      <td>
                        <TrendChip delta={rankBy === 'exam' ? s.comparison.overallDelta : s.comparison.tpOverallDelta} trend={rankBy === 'exam' ? s.comparison.verdict : s.comparison.tpVerdict} words={false} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {agg.compared > 0 && (
              <p className="mt-3 text-xs text-ink-mute">
                {agg.up.length} murid meningkat, {agg.down.length} menurun, {agg.flat.length} kekal berbanding tempoh sebelumnya (purata perubahan {isNum(agg.examDelta) ? `${agg.examDelta > 0 ? '+' : ''}${fmt(agg.examDelta)}` : '–'} mata peratus).
              </p>
            )}
          </GlassCard>
        </>
      )}
    </motion.div>
  );
}

