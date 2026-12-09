import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, School, GraduationCap, Users, ChevronRight, UserX, Search } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard.jsx';
import { Sparkline } from '../components/ui/Charts.jsx';
import { SectionTitle, EmptyState, TPBadge, GradeBadge, Avatar } from '../components/ui/Misc.jsx';
import ClassFormModal from '../components/classes/ClassFormModal.jsx';
import AddStudentsPanel from '../components/students/AddStudentsPanel.jsx';
import { useData } from '../context/DataContext.jsx';
import { useSnapshots, aggregate, yearlySeries } from '../lib/snapshots.js';
import { stageLabel, LEVELS, gradeFor, schemeForStage } from '../lib/kpm.js';
import { fmt, norm } from '../lib/text.js';
import { navigate } from '../lib/router.js';
import { stagger, item } from '../components/ui/motion.js';

export default function Classes() {
  const { classes, students, classById, grading } = useData();
  const [modal, setModal] = useState({ open: false, level: 'rendah' });
  const [q, setQ] = useState('');
  const unassigned = students.filter((s) => !s.classId || !classById[s.classId]);
  const found = useMemo(() => {
    const t = norm(q);
    if (t.length < 2) return [];
    return students.filter((s) => norm(s.name).includes(t) || String(s.ic || '').includes(q.trim())).slice(0, 12);
  }, [q, students]);

  return (
    <motion.div variants={stagger(0.07)} initial="initial" animate="animate" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink sm:text-2xl">Kelas & Murid</h2>
          <p className="text-sm text-ink-mute">Dua bahagian: Sekolah Rendah dan Sekolah Menengah.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-wine-700/60" />
          <input className="field pl-10" placeholder="Cari nama murid / No. KP…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari murid" />
        </div>
      </div>

      {found.length > 0 && (
        <GlassCard className="p-3">
          <ul className="divide-y divide-wine-900/5">
            {found.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => navigate(`/murid/${s.id}`)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/50">
                  <Avatar name={s.name} size={32} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.name}</span>
                  <span className="text-xs text-ink-mute">{classById[s.classId]?.name || 'Tanpa kelas'}</span>
                  <ChevronRight size={15} className="text-ink-mute" />
                </button>
              </li>
            ))}
          </ul>
        </GlassCard>
      )}

      <AddStudentsPanel />

      {['rendah', 'menengah'].map((lv) => {
        const list = classes.filter((c) => (c.level || 'rendah') === lv);
        return (
          <motion.section key={lv} variants={item} aria-label={LEVELS[lv]}>
            <SectionTitle
              title={
                <span className="inline-flex items-center gap-2">
                  {lv === 'rendah' ? <School size={18} className="text-wine-700" /> : <GraduationCap size={18} className="text-wine-700" />}
                  {LEVELS[lv]}
                </span>
              }
              subtitle={lv === 'rendah' ? 'Tahun 1–6 · Skala UASA (A–F)' : 'Tingkatan 1–3 skala UASA · Tingkatan 4–5 skala SPM (A+–G)'}
              right={
                <button type="button" className="btn btn-sm btn-wine" onClick={() => setModal({ open: true, level: lv })}>
                  <Plus size={15} /> Kelas {lv === 'rendah' ? 'rendah' : 'menengah'}
                </button>
              }
            />
            {list.length === 0 ? (
              <GlassCard className="p-2">
                <EmptyState icon={lv === 'rendah' ? School : GraduationCap} title={`Tiada kelas ${LEVELS[lv].toLowerCase()}`} text="Cipta kelas, atau terus tambah murid — nama kelas boleh diisi kemudian." />
              </GlassCard>
            ) : (
              <motion.div variants={stagger(0.05)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4">
                {list.map((c) => (
                  <ClassCard key={c.id} cls={c} students={students.filter((s) => s.classId === c.id)} grading={grading} />
                ))}
              </motion.div>
            )}
          </motion.section>
        );
      })}

      {unassigned.length > 0 && (
        <motion.section variants={item}>
          <SectionTitle title={<span className="inline-flex items-center gap-2"><UserX size={18} className="text-amber-700" />Murid tanpa kelas</span>} subtitle="Tetapkan kelas untuk laporan yang lebih kemas (tidak wajib)." />
          <ClassCard cls={{ id: '_tanpa', name: 'Tanpa kelas', stage: '', year: '' }} students={unassigned} grading={grading} />
        </motion.section>
      )}
      <ClassFormModal open={modal.open} defaultLevel={modal.level} onClose={() => setModal({ ...modal, open: false })} />
    </motion.div>
  );
}

function ClassCard({ cls, students, grading }) {
  const snaps = useSnapshots(students, grading);
  const agg = aggregate(snaps);
  const series = yearlySeries(snaps);
  const scheme = schemeForStage(cls.stage || 'Y1', grading);
  const grade = agg.examAvg !== null ? gradeFor(agg.examAvg, scheme)?.grade : null;
  const noName = !cls.name || /^kelas( baharu)?$/i.test(cls.name.trim());
  return (
    <motion.button
      type="button"
      variants={item}
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => navigate(`/kelas/${cls.id}`)}
      className="glass-card flex w-full flex-col gap-3 rounded-3xl p-4 text-left sm:p-5"
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-lg font-bold text-ink">{cls.name || 'Kelas tanpa nama'}</div>
          <div className="text-xs text-ink-mute">
            {cls.stage ? stageLabel(cls.stage) : 'Pelbagai tahap'}
            {cls.year ? ` · ${cls.year}` : ''}
          </div>
          {noName && cls.id !== '_tanpa' && <span className="chip mt-1 bg-amber-100 text-amber-800">Isi nama kelas</span>}
        </div>
        <span className="chip chip-wine shrink-0">
          <Users size={12} /> {students.length}
        </span>
      </div>
      <div className="flex w-full items-end justify-between gap-2">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-[0.68rem] font-semibold uppercase tracking-wide text-ink-mute">Peperiksaan</div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold tabular-nums text-ink">{agg.examAvg !== null ? `${fmt(agg.examAvg)}%` : '–'}</span>
              {grade && <GradeBadge grade={grade} scheme={scheme} />}
            </div>
          </div>
          <div>
            <div className="text-[0.68rem] font-semibold uppercase tracking-wide text-ink-mute">Tahap Penguasaan</div>
            <div className="mt-0.5">
              <TPBadge tp={agg.tpAvg} />
            </div>
          </div>
        </div>
        <Sparkline data={series.exam} className="h-10 w-24 shrink-0" />
      </div>
    </motion.button>
  );
}
