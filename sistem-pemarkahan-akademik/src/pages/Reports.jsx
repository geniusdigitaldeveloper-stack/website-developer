import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Printer, Search, FileSpreadsheet, FileText, FileType2, Users } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard.jsx';
import { Avatar, Check, EmptyState, SectionTitle, GradeBadge, TPBadge } from '../components/ui/Misc.jsx';
import ExportModal from '../components/reports/ExportModal.jsx';
import { useData } from '../context/DataContext.jsx';
import { useRoute } from '../lib/router.js';
import { useSnapshots } from '../lib/snapshots.js';
import { stageLabel } from '../lib/kpm.js';
import { fmt, norm } from '../lib/text.js';
import { stagger, item } from '../components/ui/motion.js';

/** Laporan & cetak: pilih kelas, pilih murid (satu, beberapa atau semua), pilih format. */
export default function Reports() {
  const route = useRoute();
  const { classes, classById, students, grading } = useData();
  const [classId, setClassId] = useState(route.params.kelas || '');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [open, setOpen] = useState(false);

  useEffect(() => setSelected(new Set()), [classId]);

  const pool = useMemo(() => {
    if (classId === '_tanpa') return students.filter((s) => !s.classId || !classById[s.classId]);
    if (classId) return students.filter((s) => s.classId === classId);
    return students;
  }, [students, classId, classById]);
  const snaps = useSnapshots(pool, grading);
  const shown = useMemo(() => {
    const t = norm(q);
    return t ? snaps.filter((s) => norm(s.student.name).includes(t)) : snaps;
  }, [snaps, q]);
  const allSel = shown.length > 0 && shown.every((s) => selected.has(s.student.id));
  const selList = pool.filter((s) => selected.has(s.id));
  const cls = classId && classId !== '_tanpa' ? classById[classId] : null;

  const toggle = (sid) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (n.has(sid)) n.delete(sid);
      else n.add(sid);
      return n;
    });

  return (
    <motion.div variants={stagger(0.07)} initial="initial" animate="animate" className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink sm:text-2xl">Laporan & Cetak</h2>
        <p className="text-sm text-ink-mute">Pilih murid yang hendak dicetak — Excel, PDF, Word atau terus ke pencetak.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <GlassCard className="p-3 sm:p-5">
          <div className="mb-3 flex flex-wrap gap-2">
            <select className="field !w-auto max-w-full" value={classId} onChange={(e) => setClassId(e.target.value)} aria-label="Pilih kelas">
              <option value="">Semua murid ({students.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {stageLabel(c.stage)} · {c.year}
                </option>
              ))}
              <option value="_tanpa">Tanpa kelas</option>
            </select>
            <div className="relative min-w-[12rem] flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-wine-700/60" />
              <input className="field pl-10" placeholder="Cari murid…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari murid" />
            </div>
          </div>
          {pool.length === 0 ? (
            <EmptyState icon={Users} title="Tiada murid" text="Tambah murid dahulu di halaman Kelas & Murid." />
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-wine-900/10 px-1 pb-2">
                <Check checked={allSel} indeterminate={selected.size > 0 && !allSel} onChange={(v) => setSelected(v ? new Set(shown.map((s) => s.student.id)) : new Set())} label={`Pilih semua (${shown.length})`} />
                <span className="text-xs font-semibold text-wine-700">{selected.size} dipilih</span>
              </div>
              <ul className="scroll-thin max-h-[60vh] divide-y divide-wine-900/5 overflow-y-auto">
                {shown.map((s) => (
                  <li key={s.student.id}>
                    <div className="flex cursor-pointer items-center gap-3 rounded-xl px-1 py-2 hover:bg-white/40" onClick={() => toggle(s.student.id)}>
                      <span onClick={(e) => e.stopPropagation()}>
                        <Check checked={selected.has(s.student.id)} onChange={() => toggle(s.student.id)} />
                      </span>
                      <Avatar name={s.student.name} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{s.student.name}</span>
                        <span className="block truncate text-xs text-ink-mute">{classById[s.student.classId]?.name || 'Tanpa kelas'} · {s.latest ? `${s.latest.exam} ${s.latest.year}` : 'tiada keputusan'}</span>
                      </span>
                      <span className="hidden items-center gap-1.5 sm:flex">
                        <span className="text-sm font-bold tabular-nums">{s.summary?.exam.avgPct !== null && s.summary?.exam.avgPct !== undefined ? `${fmt(s.summary.exam.avgPct)}%` : '–'}</span>
                        <GradeBadge grade={s.summary?.exam.avgGrade} scheme={s.summary?.scheme} />
                        <TPBadge tp={s.summary?.tp.avg ?? null} />
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </GlassCard>
        <motion.div variants={item} className="lg:sticky lg:top-6 lg:self-start">
          <GlassCard variant="wine" className="p-5">
            <SectionTitle light title="Eksport murid terpilih" subtitle={`${selected.size || 0} murid${cls ? ` · ${cls.name}` : ''}`} />
            <ul className="mb-4 space-y-2 text-sm text-white/85">
              <li className="flex items-center gap-2"><FileSpreadsheet size={15} /> Excel — helaian Peperiksaan & TP berasingan</li>
              <li className="flex items-center gap-2"><FileText size={15} /> PDF — senarai kelas / laporan individu</li>
              <li className="flex items-center gap-2"><FileType2 size={15} /> Word — boleh disunting semula</li>
              <li className="flex items-center gap-2"><Printer size={15} /> Cetak terus / simpan sebagai PDF</li>
            </ul>
            <button type="button" className="btn btn-light w-full" disabled={!selected.size} onClick={() => setOpen(true)}>
              <Printer size={16} /> Pilih format & cetak
            </button>
            {!selected.size && <p className="mt-2 text-center text-xs text-white/70">Tandakan sekurang-kurangnya seorang murid.</p>}
          </GlassCard>
        </motion.div>
      </div>
      <ExportModal open={open} onClose={() => setOpen(false)} students={selList} cls={cls} />
    </motion.div>
  );
}
