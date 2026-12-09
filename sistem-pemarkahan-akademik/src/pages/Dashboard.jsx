import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Users, Percent, Target, School, TrendingUp, TrendingDown, ChevronRight, GraduationCap, AlertTriangle, Layers } from 'lucide-react';
import StatsCard from '../components/ui/StatsCard.jsx';
import GlassCard from '../components/ui/GlassCard.jsx';
import { Ring, BarChart, EXAM_COLOR, TP_COLOR } from '../components/ui/Charts.jsx';
import { Avatar, EmptyState, Reminder, Segmented, SectionTitle, TrendChip, GradeBadge, TPBadge, initials } from '../components/ui/Misc.jsx';
import AddStudentsPanel from '../components/students/AddStudentsPanel.jsx';
import ProfileModal from '../components/teacher/ProfileModal.jsx';
import { useData, usePref } from '../context/DataContext.jsx';
import { useSnapshots, aggregate, yearlySeries, studentLevel } from '../lib/snapshots.js';
import { classOverview } from '../lib/analysis.js';
import { subjectShort } from '../lib/subjects.js';
import { stageLabel } from '../lib/kpm.js';
import { fmt, fmtSigned } from '../lib/text.js';
import { navigate } from '../lib/router.js';
import { stagger } from '../components/ui/motion.js';

export default function Dashboard() {
  const { teacher, classes, classById, students, grading, ready, error } = useData();
  const [level, setLevel] = usePref('dash-level', 'semua');
  const [skipSchool, setSkipSchool] = usePref('skip-school', false);
  const [skipClass, setSkipClass] = usePref('skip-class', false);
  const [profileOpen, setProfileOpen] = useState(false);

  const list = useMemo(() => (level === 'semua' ? students : students.filter((s) => studentLevel(s, classById) === level)), [students, level, classById]);
  const snaps = useSnapshots(list, grading);
  const agg = useMemo(() => aggregate(snaps), [snaps]);
  const series = useMemo(() => yearlySeries(snaps), [snaps]);
  const overview = useMemo(() => classOverview(list, grading), [list, grading]);
  const unassigned = students.filter((s) => !s.classId || !classById[s.classId]).length;

  const examBars = overview.subjects
    .filter((s) => s.avg !== null)
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 10)
    .map((s) => ({ label: subjectShort(s.key, s.name), fullLabel: s.name, exam: s.avg }));
  const tpBars = overview.subjects
    .filter((s) => s.tpAvg !== null)
    .sort((a, b) => b.tpAvg - a.tpAvg)
    .slice(0, 10)
    .map((s) => ({ label: subjectShort(s.key, s.name), fullLabel: s.name, tp: s.tpAvg }));

  const upPct = agg.compared ? Math.round((agg.up.length / agg.compared) * 100) : 0;
  const topUp = [...agg.up].sort((a, b) => b.comparison.overallDelta - a.comparison.overallDelta);
  const attention = snaps
    .filter((s) => s.comparison.verdict === 'turun' || (s.summary && s.summary.subjects.some((x) => x.weak || x.tpBelowMin)))
    .sort((a, b) => (a.comparison.overallDelta ?? 0) - (b.comparison.overallDelta ?? 0));

  const levelOptions = [
    { value: 'semua', label: 'Semua' },
    { value: 'rendah', label: 'Sekolah Rendah' },
    { value: 'menengah', label: 'Sekolah Menengah' }
  ];

  return (
    <motion.div variants={stagger(0.07)} initial="initial" animate="animate" className="space-y-5">
      {error && (
        <div className="flex items-center gap-2 rounded-2xl bg-red-50/90 px-4 py-3 text-sm text-red-800">
          <AlertTriangle size={16} /> {error}
        </div>
      )}
      <Reminder show={ready && !teacher?.schoolName && !skipSchool} title="Nama sekolah belum diisi" text="Tidak wajib — tetapi nama sekolah akan dipaparkan pada laporan & cetakan." action={<button type="button" className="btn btn-sm btn-wine" onClick={() => setProfileOpen(true)}><School size={14} /> Isi sekarang</button>} onDismiss={() => setSkipSchool(true)} />
      <Reminder show={ready && unassigned > 0 && !skipClass} tone="amber" title={`${unassigned} murid belum mempunyai nama kelas`} text="Anda boleh terus menggunakan sistem; tetapkan kelas bila-bila masa untuk laporan yang lebih kemas." action={<button type="button" className="btn btn-sm btn-dark" onClick={() => navigate('/kelas')}><Layers size={14} /> Tetapkan kelas</button>} onDismiss={() => setSkipClass(true)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={level} onChange={setLevel} options={levelOptions} size="sm" />
        <div className="text-xs text-ink-mute">
          {teacher?.schoolName ? <span className="font-semibold text-ink-soft">{teacher.schoolName}</span> : null} · Skim KPM {grading.version}
        </div>
      </div>

      <motion.div variants={stagger(0.08)} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatsCard title="Jumlah Murid" value={agg.count} icon={Users} gradient subtitle={`${classes.length} kelas${unassigned ? ` · ${unassigned} tanpa kelas` : ''}`} onClick={() => navigate('/kelas')} />
        <StatsCard title="Purata Peperiksaan" value={agg.examAvg !== null ? fmt(agg.examAvg) : '–'} suffix={agg.examAvg !== null ? '%' : ''} icon={Percent} change={agg.examDelta !== null ? fmtSigned(agg.examDelta) : undefined} trend={agg.examDelta > 0 ? 'up' : agg.examDelta < 0 ? 'down' : 'flat'} spark={series.exam} subtitle="Markah peperiksaan sahaja" />
        <StatsCard title="Purata Tahap Penguasaan" value={agg.tpAvg !== null ? `TP${fmt(agg.tpAvg)}` : '–'} icon={Target} change={agg.tpDelta !== null ? fmtSigned(agg.tpDelta, 2) : undefined} trend={agg.tpDelta > 0 ? 'up' : agg.tpDelta < 0 ? 'down' : 'flat'} spark={series.tp} subtitle={agg.tpPct !== null ? `${fmt(agg.tpPct)}% penguasaan (berasingan)` : 'Dikira berasingan daripada markah'} />
        <StatsCard title="Murid Meningkat" value={agg.up.length} icon={TrendingUp} change={agg.compared ? `${upPct}%` : undefined} trend={upPct >= 50 ? 'up' : 'down'} subtitle={agg.compared ? `${agg.down.length} menurun · ${agg.flat.length} kekal` : 'Perlu ≥2 tahun/peperiksaan'} onClick={() => navigate('/analitik')} />
      </motion.div>

      {/* Satu kedudukan tetap: panel tidak dipasang semula apabila data dimuatkan / murid pertama disimpan
          (jika dipasang semula, aliran import yang sedang dibuka akan hilang). */}
      <AddStudentsPanel title={students.length === 0 && ready ? 'Mula di sini: tambah senarai murid anda' : undefined} />

      {students.length === 0 && ready ? (
        <>
          <GlassCard className="p-2">
            <EmptyState icon={GraduationCap} title="Belum ada murid" text="Muat naik fail Excel/PDF/Word, ambil gambar senarai markah dengan kamera, atau pilih gambar dari galeri. Nama, markah, gred & TP akan dikesan secara automatik." />
          </GlassCard>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,1.1fr)]">
            <GlassCard variant="wine" className="flex flex-col items-center justify-between gap-4 p-5 sm:flex-row xl:flex-col">
              <div className="self-start">
                <h3 className="text-base font-bold">Peratus murid meningkat</h3>
                <p className="text-xs text-white/75">Berbanding tahun / peperiksaan sebelumnya</p>
              </div>
              <div className="py-3">
                <Ring value={upPct} size={170} sub={agg.compared ? `${agg.up.length} / ${agg.compared} murid` : 'Belum cukup data'} avatars={topUp.slice(0, 5).map((s) => initials(s.student.name))} />
              </div>
              <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-2xl bg-white/12 py-2">
                  <div className="text-lg font-bold">{agg.up.length}</div>Naik
                </div>
                <div className="rounded-2xl bg-white/12 py-2">
                  <div className="text-lg font-bold">{agg.flat.length}</div>Kekal
                </div>
                <div className="rounded-2xl bg-white/12 py-2">
                  <div className="text-lg font-bold">{agg.down.length}</div>Menurun
                </div>
              </div>
            </GlassCard>
            <GlassCard className="p-4 sm:p-5">
              <SectionTitle title="Bahagian 1 · Peperiksaan" subtitle="Purata markah (%) mengikut subjek — keputusan terkini" right={<span className="chip chip-wine"><span className="h-2 w-2 rounded-full" style={{ background: EXAM_COLOR }} />Markah %</span>} />
              <BarChart data={examBars} series={[{ key: 'exam', name: 'Purata markah', color: EXAM_COLOR }]} max={100} emptyText="Tiada markah peperiksaan lagi" />
            </GlassCard>
            <GlassCard className="p-4 sm:p-5">
              <SectionTitle title="Bahagian 2 · Tahap Penguasaan" subtitle="Purata TP (1–6) mengikut subjek — tidak digabung dengan markah" right={<span className="chip chip-wine"><span className="h-2 w-2 rounded-full" style={{ background: TP_COLOR }} />TP</span>} />
              <BarChart data={tpBars} series={[{ key: 'tp', name: 'Purata TP', color: TP_COLOR, suffix: '' }]} max={6} valueSuffix="" emptyText="Tiada data TP lagi" />
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <StudentList title="Perlu perhatian" subtitle="Menurun, gred lemah atau TP di bawah tahap minimum" icon={TrendingDown} items={attention.slice(0, 6)} grading={grading} classById={classById} empty="Tiada murid yang memerlukan perhatian segera." />
            <StudentList title="Peningkatan terbaik" subtitle="Perbezaan purata berbanding tempoh sebelumnya" icon={TrendingUp} items={topUp.slice(0, 6)} grading={grading} classById={classById} empty="Tambah keputusan tahun/peperiksaan kedua untuk melihat peningkatan." />
          </div>

          {classes.length > 0 && (
            <GlassCard className="p-4 sm:p-5">
              <SectionTitle title="Kelas saya" subtitle="Klik untuk lihat senarai murid" right={<button type="button" className="btn btn-sm btn-outline" onClick={() => navigate('/kelas')}>Semua kelas <ChevronRight size={14} /></button>} />
              <div className="flex gap-3 overflow-x-auto pb-1">
                {classes.map((c) => {
                  const n = students.filter((s) => s.classId === c.id).length;
                  return (
                    <motion.button key={c.id} type="button" whileHover={{ y: -3 }} onClick={() => navigate(`/kelas/${c.id}`)} className="min-w-[11rem] rounded-2xl border border-white/70 bg-white/55 p-3 text-left hover:bg-white/80">
                      <div className="truncate font-bold text-ink">{c.name}</div>
                      <div className="text-xs text-ink-mute">
                        {stageLabel(c.stage)} · {c.year}
                      </div>
                      <div className="mt-2 text-xs font-semibold text-wine-700">{n} murid</div>
                    </motion.button>
                  );
                })}
              </div>
            </GlassCard>
          )}
        </>
      )}
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </motion.div>
  );
}

function StudentList({ title, subtitle, icon: Icon, items, classById, empty }) {
  return (
    <GlassCard className="p-4 sm:p-5">
      <SectionTitle title={<span className="inline-flex items-center gap-2"><Icon size={17} className="text-wine-700" />{title}</span>} subtitle={subtitle} />
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-mute">{empty}</p>
      ) : (
        <ul className="divide-y divide-wine-900/5">
          {items.map((s) => (
            <li key={s.student.id}>
              <button type="button" onClick={() => navigate(`/murid/${s.student.id}`)} className="flex w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left hover:bg-white/40">
                <Avatar name={s.student.name} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-ink">{s.student.name}</div>
                  <div className="truncate text-xs text-ink-mute">{classById[s.student.classId]?.name || 'Tanpa kelas'} · {s.latest ? `${s.latest.exam} ${s.latest.year}` : 'tiada keputusan'}</div>
                </div>
                <div className="hidden items-center gap-1.5 xs:flex">
                  {s.summary?.exam.avgPct !== null && s.summary?.exam.avgPct !== undefined && <span className="text-sm font-bold tabular-nums text-ink">{fmt(s.summary.exam.avgPct)}%</span>}
                  <GradeBadge grade={s.summary?.exam.avgGrade} scheme={s.summary?.scheme} />
                  <TPBadge tp={s.summary?.tp.avg ?? null} />
                </div>
                <TrendChip delta={s.comparison.overallDelta} trend={s.comparison.verdict} words={false} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}
