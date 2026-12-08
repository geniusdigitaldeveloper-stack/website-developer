import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Pencil, Trash2, Download, Search, ChevronRight, Users, Percent, Target, School, ArrowRightLeft, Check as CheckIcon, X } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard.jsx';
import { Avatar, GradeBadge, TPBadge, TrendChip, Reminder, EmptyState, Check } from '../components/ui/Misc.jsx';
import { ConfirmDialog } from '../components/ui/Modal.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import AddStudentsPanel from '../components/students/AddStudentsPanel.jsx';
import ClassFormModal from '../components/classes/ClassFormModal.jsx';
import ExportModal, { examOptions } from '../components/reports/ExportModal.jsx';
import ProfileModal from '../components/teacher/ProfileModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useData, usePref } from '../context/DataContext.jsx';
import { useSnapshots, aggregate } from '../lib/snapshots.js';
import { deleteClass, deleteStudents, updateClass, updateStudentInfo } from '../lib/store.js';
import { stageLabel, LEVELS } from '../lib/kpm.js';
import { fmt, norm } from '../lib/text.js';
import { navigate } from '../lib/router.js';
import { stagger, item } from '../components/ui/motion.js';

export default function ClassDetail({ id }) {
  const { uid } = useAuth();
  const { classById, classes, students, grading, teacher, ready } = useData();
  const toast = useToast();
  const isNone = id === '_tanpa';
  const cls = isNone ? null : classById[id];
  const list = useMemo(() => (isNone ? students.filter((s) => !s.classId || !classById[s.classId]) : students.filter((s) => s.classId === id)), [students, id, isNone, classById]);
  const [q, setQ] = useState('');
  const [examKey, setExamKey] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [editOpen, setEditOpen] = useState(false);
  const [exportScope, setExportScope] = useState(null); // 'all' | 'selected'
  const [confirm, setConfirm] = useState(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [skipName, setSkipName] = usePref(`skip-classname-${id}`, false);
  const [nameEdit, setNameEdit] = useState(null);
  const [busy, setBusy] = useState(false);

  const filter = useMemo(() => {
    if (!examKey) return {};
    const [year, ...rest] = examKey.split('|');
    return { year: Number(year), exam: rest.join('|') };
  }, [examKey]);
  const snaps = useSnapshots(list, grading, filter);
  const agg = aggregate(snaps);
  const options = useMemo(() => examOptions(list), [list]);
  const shown = useMemo(() => {
    const t = norm(q);
    return t ? snaps.filter((s) => norm(s.student.name).includes(t) || String(s.student.ic || '').includes(q.trim())) : snaps;
  }, [snaps, q]);

  if (!isNone && !cls) {
    return ready ? (
      <EmptyState icon={School} title="Kelas tidak dijumpai" text="Kelas ini mungkin telah dipadam." action={<button type="button" className="btn btn-dark" onClick={() => navigate('/kelas')}><ArrowLeft size={15} /> Kembali</button>} />
    ) : null;
  }

  const selList = list.filter((s) => selected.has(s.id));
  const allSel = shown.length > 0 && shown.every((s) => selected.has(s.student.id));
  const toggle = (sid) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (n.has(sid)) n.delete(sid);
      else n.add(sid);
      return n;
    });
  const noName = cls && (!cls.name || /^kelas( baharu)?$/i.test(cls.name.trim()));
  const preset = cls ? { classId: cls.id, level: cls.level, stage: cls.stage, year: cls.year } : {};

  const saveName = async () => {
    const v = nameEdit?.trim();
    setNameEdit(null);
    if (!cls || !v || v === cls.name) return;
    const status = await updateClass(uid, cls.id, { name: v });
    toast.saved(status, 'Nama kelas dikemas kini');
  };

  const doDeleteStudents = async () => {
    setBusy(true);
    try {
      const status = await deleteStudents(uid, [...selected]);
      toast.saved(status, `${selected.size} murid dipadam`);
      setSelected(new Set());
      setConfirm(null);
    } catch (e) {
      toast.error(`Gagal memadam: ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const doDeleteClass = async (withStudents) => {
    setBusy(true);
    try {
      const status = await deleteClass(uid, cls.id, students, { deleteStudents: withStudents });
      toast.saved(status, 'Kelas dipadam');
      navigate('/kelas', { replace: true });
    } catch (e) {
      toast.error(`Gagal memadam kelas: ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const moveTo = async (targetId) => {
    setBusy(true);
    try {
      await Promise.all([...selected].map((sid) => updateStudentInfo(uid, sid, { classId: targetId })));
      toast.success(`${selected.size} murid dipindahkan`);
      setSelected(new Set());
      setMoveOpen(false);
    } catch (e) {
      toast.error(`Gagal memindahkan: ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div variants={stagger(0.07)} initial="initial" animate="animate" className="space-y-5">
      <button type="button" onClick={() => navigate('/kelas')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-wine-700">
        <ArrowLeft size={16} /> Semua kelas
      </button>

      {/* Hero kelas */}
      <GlassCard variant="wine" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/75">
              <span className="chip chip-white">{cls ? LEVELS[cls.level || 'rendah'] : 'Pelbagai'}</span>
              {cls && <span className="chip chip-white">{stageLabel(cls.stage)}</span>}
              {cls && <span className="chip chip-white">{cls.year}</span>}
            </div>
            {nameEdit !== null ? (
              <div className="mt-2 flex items-center gap-2">
                <input className="field field-dark !text-xl font-bold" value={nameEdit} onChange={(e) => setNameEdit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveName()} autoFocus aria-label="Nama kelas" />
                <button type="button" className="btn btn-icon btn-light" onClick={saveName} aria-label="Simpan nama">
                  <CheckIcon size={17} />
                </button>
                <button type="button" className="btn btn-icon btn-ghost" onClick={() => setNameEdit(null)} aria-label="Batal">
                  <X size={17} />
                </button>
              </div>
            ) : (
              <h2 className="mt-2 flex items-center gap-2 text-2xl font-bold sm:text-3xl">
                {cls ? cls.name || 'Kelas tanpa nama' : 'Murid tanpa kelas'}
                {cls && (
                  <button type="button" className="rounded-full p-1.5 text-white/80 hover:bg-white/15" onClick={() => setNameEdit(cls.name || '')} aria-label="Edit nama kelas">
                    <Pencil size={16} />
                  </button>
                )}
              </h2>
            )}
            <button type="button" className="mt-1 inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white" onClick={() => (cls ? setEditOpen(true) : setProfileOpen(true))}>
              <School size={14} /> {cls?.schoolName || teacher?.schoolName || 'Tambah nama sekolah'} <Pencil size={12} />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-light" onClick={() => setExportScope('all')} disabled={!list.length}>
              <Download size={16} /> Eksport / Cetak
            </button>
            {cls && (
              <>
                <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(true)}>
                  <Pencil size={15} /> Edit
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setConfirm('class')} aria-label="Padam kelas">
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <HeroStat icon={Users} label="Murid" value={list.length} />
          <HeroStat icon={Percent} label="Purata peperiksaan" value={agg.examAvg !== null ? `${fmt(agg.examAvg)}%` : '–'} />
          <HeroStat icon={Target} label="Purata TP (berasingan)" value={agg.tpAvg !== null ? `TP${fmt(agg.tpAvg)}` : '–'} />
        </div>
      </GlassCard>

      <Reminder show={!!noName && !skipName} tone="amber" title="Nama kelas belum diisi" text="Tidak wajib, tetapi nama kelas memudahkan laporan & cetakan." action={<button type="button" className="btn btn-sm btn-dark" onClick={() => setNameEdit(cls?.name === 'Kelas Baharu' ? '' : cls?.name || '')}><Pencil size={14} /> Isi nama kelas</button>} onDismiss={() => setSkipName(true)} />

      <AddStudentsPanel preset={preset} title={`Tambah murid${cls ? ` ke ${cls.name}` : ''}`} />

      {/* Senarai murid */}
      <motion.section variants={item} className="glass-card rounded-3xl p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-wine-700/60" />
            <input className="field pl-10" placeholder="Cari murid…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari murid dalam kelas" />
          </div>
          <select className="field !w-auto max-w-full" value={examKey} onChange={(e) => setExamKey(e.target.value)} aria-label="Pilih keputusan">
            <option value="">Keputusan terkini</option>
            {options.map((o) => (
              <option key={`${o.year}|${o.exam}`} value={`${o.year}|${o.exam}`}>
                {o.exam} {o.year}
              </option>
            ))}
          </select>
        </div>

        <AnimatePresence>
          {selected.size > 0 && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-3 py-2 text-white">
              <span className="text-sm font-semibold">{selected.size} dipilih</span>
              <button type="button" className="btn btn-sm btn-light ml-auto" onClick={() => setExportScope('selected')}>
                <Download size={14} /> Eksport / Cetak
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setMoveOpen(true)}>
                <ArrowRightLeft size={14} /> Pindah kelas
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirm('students')}>
                <Trash2 size={14} /> Padam
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSelected(new Set())} aria-label="Nyahpilih">
                <X size={14} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {list.length === 0 ? (
          <EmptyState icon={Users} title="Belum ada murid dalam kelas ini" text="Gunakan butang di atas: fail Excel, fail dari peranti, kamera atau galeri gambar." />
        ) : (
          <>
            {/* Jadual (tablet/desktop/TV) */}
            <div className="scroll-thin hidden overflow-x-auto md:block">
              <table className="tbl">
                <thead>
                  <tr>
                    <th rowSpan={2} className="w-10">
                      <Check checked={allSel} indeterminate={selected.size > 0 && !allSel} onChange={(v) => setSelected(v ? new Set(shown.map((s) => s.student.id)) : new Set())} />
                    </th>
                    <th rowSpan={2}>Bil</th>
                    <th rowSpan={2}>Nama murid</th>
                    <th colSpan={3} className="border-b border-wine-900/10 text-center text-wine-700">
                      Bahagian 1 · Peperiksaan
                    </th>
                    <th colSpan={2} className="border-b border-wine-900/10 text-center" style={{ color: '#4b5bd0' }}>
                      Bahagian 2 · Tahap Penguasaan
                    </th>
                    <th rowSpan={2}>Keputusan akhir</th>
                    <th rowSpan={2} />
                  </tr>
                  <tr>
                    <th className="text-center">Purata %</th>
                    <th className="text-center">Gred</th>
                    <th className="text-center">Subjek</th>
                    <th className="text-center">Purata TP</th>
                    <th className="text-center">% TP</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s, i) => (
                    <tr key={s.student.id} className="cursor-pointer" onClick={() => navigate(`/murid/${s.student.id}`)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Check checked={selected.has(s.student.id)} onChange={() => toggle(s.student.id)} />
                      </td>
                      <td className="text-ink-mute">{i + 1}</td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={s.student.name} size={32} />
                          <div className="min-w-0">
                            <div className="max-w-[18rem] truncate font-semibold text-ink lg:max-w-[26rem]">{s.student.name}</div>
                            <div className="text-xs text-ink-mute">{s.latest ? `${s.latest.exam} ${s.latest.year}` : 'Tiada keputusan'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="text-center font-bold tabular-nums">{s.summary?.exam.avgPct !== null && s.summary?.exam.avgPct !== undefined ? `${fmt(s.summary.exam.avgPct)}%` : '–'}</td>
                      <td className="text-center">
                        <GradeBadge grade={s.summary?.exam.avgGrade} scheme={s.summary?.scheme} />
                      </td>
                      <td className="text-center text-ink-mute">{s.summary?.exam.count ?? 0}</td>
                      <td className="text-center">
                        <TPBadge tp={s.summary?.tp.avg ?? null} />
                      </td>
                      <td className="text-center tabular-nums text-ink-soft">{s.summary?.tp.pct !== null && s.summary?.tp.pct !== undefined ? `${fmt(s.summary.tp.pct)}%` : '–'}</td>
                      <td>
                        <TrendChip delta={s.comparison.overallDelta} trend={s.comparison.verdict} />
                      </td>
                      <td>
                        <ChevronRight size={16} className="text-ink-mute" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Kad (telefon) */}
            <div className="space-y-2 md:hidden">
              <div className="flex items-center justify-between px-1 pb-1">
                <Check checked={allSel} indeterminate={selected.size > 0 && !allSel} onChange={(v) => setSelected(v ? new Set(shown.map((s) => s.student.id)) : new Set())} label="Pilih semua" />
                <span className="text-xs text-ink-mute">{shown.length} murid</span>
              </div>
              {shown.map((s) => (
                <div key={s.student.id} className="flex items-center gap-2 rounded-2xl bg-white/55 p-2.5">
                  <Check checked={selected.has(s.student.id)} onChange={() => toggle(s.student.id)} />
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => navigate(`/murid/${s.student.id}`)}>
                    <Avatar name={s.student.name} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-ink">{s.student.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold tabular-nums">{s.summary?.exam.avgPct !== null && s.summary?.exam.avgPct !== undefined ? `${fmt(s.summary.exam.avgPct)}%` : '–'}</span>
                        <GradeBadge grade={s.summary?.exam.avgGrade} scheme={s.summary?.scheme} />
                        <TPBadge tp={s.summary?.tp.avg ?? null} />
                        <TrendChip delta={s.comparison.overallDelta} trend={s.comparison.verdict} words={false} />
                      </div>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-ink-mute" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </motion.section>

      <ClassFormModal open={editOpen} onClose={() => setEditOpen(false)} cls={cls} goToNew={false} />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <ExportModal open={!!exportScope} onClose={() => setExportScope(null)} students={exportScope === 'selected' && selList.length ? selList : list} cls={cls} />
      <ConfirmDialog open={confirm === 'students'} onClose={() => setConfirm(null)} onConfirm={doDeleteStudents} busy={busy} danger title={`Padam ${selected.size} murid?`} message="Semua keputusan murid terpilih akan dipadam. Tindakan ini tidak boleh dibatalkan." confirmText="Padam" />
      <Modal open={confirm === 'class'} onClose={() => setConfirm(null)} title="Padam kelas?" size="sm" icon={Trash2}>
        <p className="text-sm text-ink-soft">Pilih apa yang berlaku kepada {list.length} murid dalam kelas ini.</p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" className="btn btn-outline" disabled={busy} onClick={() => doDeleteClass(false)}>
            Padam kelas sahaja (murid → "Tanpa kelas")
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => doDeleteClass(true)}>
            Padam kelas & semua murid
          </button>
        </div>
      </Modal>
      <Modal open={moveOpen} onClose={() => setMoveOpen(false)} title={`Pindah ${selected.size} murid`} size="sm" icon={ArrowRightLeft}>
        <div className="flex flex-col gap-2">
          {classes
            .filter((c) => c.id !== id)
            .map((c) => (
              <button key={c.id} type="button" disabled={busy} className="btn btn-outline justify-between" onClick={() => moveTo(c.id)}>
                <span className="truncate">{c.name}</span>
                <span className="text-xs text-ink-mute">
                  {stageLabel(c.stage)} · {c.year}
                </span>
              </button>
            ))}
          {!isNone && (
            <button type="button" disabled={busy} className="btn btn-outline" onClick={() => moveTo('')}>
              Tanpa kelas
            </button>
          )}
        </div>
      </Modal>
    </motion.div>
  );
}

function HeroStat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white/12 p-3">
      <div className="flex items-center gap-1.5 text-[0.7rem] text-white/75">
        <Icon size={13} /> {label}
      </div>
      <div className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{value}</div>
    </div>
  );
}

