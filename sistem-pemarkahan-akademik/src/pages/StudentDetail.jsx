import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Pencil, Plus, Download, Trash2, Target, Percent, Lightbulb, TrendingUp, AlertTriangle, ListChecks, Award, ClipboardList, UserX, Eye, EyeOff } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard.jsx';
import { Ring, LineChart, TrendMini, HBar, SERIES_COLORS, EMPHASIS_COLOR, OTHER_COLOR, TP_COLOR } from '../components/ui/Charts.jsx';
import { Avatar, GradeBadge, TPBadge, TrendChip, Segmented, SectionTitle, EmptyState } from '../components/ui/Misc.jsx';
import Scramble from '../components/ui/Scramble.jsx';
import { ConfirmDialog } from '../components/ui/Modal.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import ResultEditor from '../components/students/ResultEditor.jsx';
import StudentInfoModal from '../components/students/StudentInfoModal.jsx';
import ExportModal from '../components/reports/ExportModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';
import { buildSuggestions, sortedResults, examTypes, VERDICT_TEXT } from '../lib/analysis.js';
import { summarizeResult, stageLabel, tpInfo, isNum } from '../lib/kpm.js';
import { deleteStudent, deleteResult } from '../lib/store.js';
import { fmt, fmtSigned } from '../lib/text.js';
import { navigate } from '../lib/router.js';
import { stagger, item } from '../components/ui/motion.js';

export default function StudentDetail({ id }) {
  const { uid } = useAuth();
  const { students, classById, grading, ready } = useData();
  const toast = useToast();
  const student = students.find((s) => s.id === id);
  const [mode, setMode] = useState('exam');
  const [view, setView] = useState('auto');
  const [examFilter, setExamFilter] = useState('');
  const [hidden, setHidden] = useState(() => new Set());
  const [resultSel, setResultSel] = useState('');
  const [editor, setEditor] = useState({ open: false, rid: null });
  const [infoOpen, setInfoOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const results = useMemo(() => (student ? sortedResults(student) : []), [student]);
  const exams = useMemo(() => (student ? examTypes([student]) : []), [student]);
  const sug = useMemo(() => (student ? buildSuggestions(student, grading, { mode: view, examFilter: examFilter || null }) : null), [student, grading, view, examFilter]);
  const current = resultSel ? results.find((r) => r.id === resultSel) : results[results.length - 1];
  const summary = useMemo(() => (current ? summarizeResult(current, grading) : null), [current, grading]);

  if (!student) {
    return ready ? <EmptyState icon={UserX} title="Murid tidak dijumpai" text="Rekod murid ini mungkin telah dipadam." action={<button type="button" className="btn btn-dark" onClick={() => navigate('/kelas')}><ArrowLeft size={15} /> Kembali</button>} /> : null;
  }

  const cls = classById[student.classId];
  const cmp = sug.comparison;
  const tl = sug.timeline;
  const v = VERDICT_TEXT[cmp.verdict];
  const isTp = mode === 'tp';

  // Siri graf: subjek ikut susunan (maks 8 berwarna) + purata (penekanan)
  const subjectRows = cmp.subjects.map((s, i) => ({ ...s, color: i < 8 ? SERIES_COLORS[i] : OTHER_COLOR, extra: i >= 8 }));
  const visible = (s) => (s.extra ? hidden.has(`+${s.key}`) : !hidden.has(s.key));
  const chartSeries = [
    ...subjectRows.filter(visible).map((s) => ({ key: s.key, name: s.name, color: s.color, values: isTp ? s.tpSeries : s.series })),
    { key: '_all', name: isTp ? 'Purata TP' : 'Purata keseluruhan', color: EMPHASIS_COLOR, values: isTp ? cmp.tpOverallSeries : cmp.overallSeries, emphasis: true }
  ];
  const toggleSubject = (s) =>
    setHidden((h) => {
      const n = new Set(h);
      const k = s.extra ? `+${s.key}` : s.key;
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const removeStudent = async () => {
    setBusy(true);
    try {
      const status = await deleteStudent(uid, student.id);
      toast.saved(status, 'Murid dipadam');
      navigate(cls ? `/kelas/${cls.id}` : '/kelas', { replace: true });
    } catch (e) {
      toast.error(`Gagal memadam: ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };
  const removeResult = async () => {
    setBusy(true);
    try {
      const status = await deleteResult(uid, student.id, confirm.rid);
      toast.saved(status, 'Keputusan dipadam');
      setConfirm(null);
      if (resultSel === confirm.rid) setResultSel('');
    } catch (e) {
      toast.error(`Gagal memadam: ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const ex = summary?.exam;
  const tp = summary?.tp;
  const tpLevel = tp?.level ? tpInfo(tp.level, grading) : null;
  const toneCls = v.tone === 'up' ? 'from-emerald-600 to-emerald-800' : v.tone === 'down' ? 'from-red-600 to-rose-800' : 'from-stone-500 to-stone-700';

  return (
    <motion.div variants={stagger(0.07)} initial="initial" animate="animate" className="space-y-5">
      <button type="button" onClick={() => navigate(cls ? `/kelas/${cls.id}` : '/kelas')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-wine-700">
        <ArrowLeft size={16} /> {cls ? cls.name : 'Kelas & Murid'}
      </button>

      {/* Kepala */}
      <motion.div variants={item} className="flex flex-wrap items-center gap-4">
        <Avatar name={student.name} size={60} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold leading-tight text-ink sm:text-2xl">{student.name}</h2>
          <p className="text-sm text-ink-mute">
            {student.ic ? `${student.ic} · ` : ''}
            {cls ? `${cls.name} · ${stageLabel(cls.stage)}` : 'Tanpa kelas'}
            {student.gender ? ` · ${student.gender === 'L' ? 'Lelaki' : 'Perempuan'}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm btn-outline" onClick={() => setInfoOpen(true)}>
            <Pencil size={14} /> Maklumat
          </button>
          <button type="button" className="btn btn-sm btn-wine" onClick={() => setEditor({ open: true, rid: null })}>
            <Plus size={14} /> Keputusan
          </button>
          <button type="button" className="btn btn-sm btn-dark" onClick={() => setExportOpen(true)}>
            <Download size={14} /> Eksport / Cetak
          </button>
          <button type="button" className="btn btn-sm btn-outline text-red-700" onClick={() => setConfirm({ type: 'student' })} aria-label="Padam murid">
            <Trash2 size={14} />
          </button>
        </div>
      </motion.div>

      {results.length === 0 ? (
        <GlassCard className="p-2">
          <EmptyState icon={ClipboardList} title="Belum ada keputusan" text="Tambah markah peperiksaan & TP secara manual, atau import fail/gambar di halaman kelas." action={<button type="button" className="btn btn-wine" onClick={() => setEditor({ open: true, rid: null })}><Plus size={15} /> Tambah keputusan</button>} />
        </GlassCard>
      ) : (
        <>
          {results.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-mute">Ringkasan untuk:</span>
              <select className="field !w-auto" value={resultSel || current?.id} onChange={(e) => setResultSel(e.target.value)} aria-label="Pilih keputusan">
                {[...results].reverse().map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.exam} {r.year}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Atas: % Peperiksaan & % TP (BERASINGAN) + Keputusan akhir */}
          <motion.div variants={stagger(0.08)} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <GlassCard variant="wine" className="flex items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-white/75">
                  <Percent size={13} /> Peratus Peperiksaan
                </div>
                <div className="mt-2 text-4xl font-bold tracking-tight">{isNum(ex?.avgPct) ? <><Scramble value={fmt(ex.avgPct)} />%</> : '–'}</div>
                <div className="mt-1 text-sm text-white/85">{ex?.avgGrade ? `Gred purata ${ex.avgGrade} · ${ex.avgGradeLabel}` : 'Tiada markah'}</div>
                <div className="mt-2 text-xs text-white/65">
                  {current.exam} {current.year} · {ex?.count || 0} subjek{isNum(ex?.gp) ? ` · GP ${fmt(ex.gp, 2)}` : ''}
                </div>
              </div>
              <Ring value={ex?.avgPct || 0} size={112} stroke={9} label={ex?.avgGrade || '–'} sub="Gred" />
            </GlassCard>
            <GlassCard className="p-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: '#4b5bd0' }}>
                <Target size={13} /> Peratus Tahap Penguasaan (TP)
              </div>
              <div className="mt-2 flex items-end gap-3">
                <span className="text-4xl font-bold tracking-tight text-ink">{isNum(tp?.pct) ? <><Scramble value={fmt(tp.pct)} />%</> : '–'}</span>
                {isNum(tp?.avg) && <TPBadge tp={tp.avg} className="mb-1.5" />}
              </div>
              <div className="mt-1 text-sm text-ink-soft">{tpLevel ? `${tpLevel.title} — ${tpLevel.label}` : 'Tiada data TP'}</div>
              <div className="mt-3 flex items-end gap-1.5" aria-label="Taburan TP">
                {[1, 2, 3, 4, 5, 6].map((t) => {
                  const n = tp?.counts?.[t] || 0;
                  const max = Math.max(1, ...Object.values(tp?.counts || { 1: 0 }));
                  return (
                    <div key={t} className="flex flex-1 flex-col items-center gap-1">
                      <motion.div className="w-full rounded-md" style={{ background: t < grading.tp.minimum ? '#ec4647' : TP_COLOR, opacity: n ? 1 : 0.18 }} initial={{ height: 0 }} animate={{ height: 6 + (n / max) * 34 }} transition={{ delay: 0.3 + t * 0.05 }} title={`TP${t}: ${n} subjek`} />
                      <span className="text-[0.62rem] font-semibold text-ink-mute">TP{t}</span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[0.7rem] text-ink-mute">Dikira berasingan — tidak digabung dengan markah peperiksaan.</p>
            </GlassCard>
            <motion.div variants={item} className={`relative overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white shadow-wine md:col-span-2 xl:col-span-1 ${toneCls}`}>
              <div className="text-xs font-semibold uppercase tracking-wide text-white/75">Keputusan akhir</div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="break-words text-3xl font-extrabold tracking-tight">{v.title}</div>
                  {isNum(cmp.overallDelta) && (
                    <div className="mt-1 text-sm text-white/90">
                      {fmtSigned(cmp.overallDelta)} mata peratus · {cmp.prev?.label} → {cmp.last?.label}
                    </div>
                  )}
                </div>
                <div className="shrink-0 rounded-2xl bg-white/90 p-1.5">
                  <TrendMini values={cmp.overallSeries} tone={v.tone === 'none' ? 'flat' : v.tone} className="h-14 w-32" />
                </div>
              </div>
              <p className="mt-3 text-sm leading-snug text-white/90">{sug.summary}</p>
              {isNum(cmp.tpOverallDelta) && <p className="mt-1 text-xs text-white/75">TP: {fmtSigned(cmp.tpOverallDelta, 2)} ({cmp.tpVerdict === 'naik' ? 'meningkat' : cmp.tpVerdict === 'turun' ? 'menurun' : 'kekal'})</p>}
            </motion.div>
          </motion.div>

          {/* Graf garis tahun ke tahun */}
          <GlassCard className="p-4 sm:p-5">
            <SectionTitle
              title="Graf peningkatan tahun ke tahun"
              subtitle={tl.mode === 'year' ? 'Bawah: tahun · Kiri: subjek mengikut susunan · Garis tebal: purata keseluruhan' : 'Bawah: peperiksaan · Kiri: subjek mengikut susunan'}
              right={
                <div className="flex flex-wrap gap-2">
                  <Segmented value={mode} onChange={setMode} size="sm" options={[{ value: 'exam', label: 'Peperiksaan %' }, { value: 'tp', label: 'Tahap Penguasaan' }]} />
                  <Segmented value={view} onChange={setView} size="sm" options={[{ value: 'auto', label: 'Auto' }, { value: 'year', label: 'Ikut tahun' }, { value: 'exam', label: 'Ikut peperiksaan' }]} />
                  {exams.length > 1 && (
                    <select className="field !min-h-[2.25rem] !w-auto !py-1 text-sm" value={examFilter} onChange={(e) => setExamFilter(e.target.value)} aria-label="Tapis peperiksaan">
                      <option value="">Semua peperiksaan</option>
                      {exams.map((x) => (
                        <option key={x} value={x}>
                          {x} sahaja
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              }
            />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[17.5rem_minmax(0,1fr)] 3xl:grid-cols-[22rem_minmax(0,1fr)]">
              {/* Kiri: susunan subjek */}
              <ul className="scroll-thin flex max-h-[19rem] flex-col gap-1 overflow-y-auto pr-1 max-lg:flex-row max-lg:flex-wrap max-lg:max-h-none" aria-label="Subjek">
                <li className="flex items-center gap-2 rounded-xl bg-white/60 px-2.5 py-1.5 text-sm font-bold max-lg:w-full">
                  <span className="h-1 w-5 shrink-0 rounded-full" style={{ background: EMPHASIS_COLOR }} />
                  <span className="min-w-0 flex-1 truncate">{isTp ? 'Purata TP' : 'Purata keseluruhan'}</span>
                  <TrendChip delta={isTp ? cmp.tpOverallDelta : cmp.overallDelta} trend={isTp ? cmp.tpVerdict : cmp.verdict} words={false} />
                </li>
                {subjectRows.map((s) => {
                  const on = visible(s);
                  const d = isTp ? s.tpDelta : s.delta;
                  const t = isTp ? s.tpTrend : s.trend;
                  const latest = isTp ? s.tpLatest : s.latest;
                  return (
                    <li key={s.key} className="max-lg:w-[calc(50%-0.25rem)] max-sm:w-full">
                      <button type="button" onClick={() => toggleSubject(s)} className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm transition ${on ? 'bg-white/45 hover:bg-white/70' : 'opacity-50 hover:opacity-80'}`} aria-pressed={on} title={on ? 'Sembunyikan garis' : 'Tunjukkan garis'}>
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                        <span className="min-w-0 flex-1 truncate font-medium text-ink">{s.name}</span>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-ink-soft">{isNum(latest) ? (isTp ? `TP${fmt(latest)}` : `${fmt(latest)}%`) : '–'}</span>
                        {isNum(d) ? <TrendChip delta={d} trend={t} words={false} /> : on ? <Eye size={13} className="text-ink-mute" /> : <EyeOff size={13} className="text-ink-mute" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {/* Kanan: graf */}
              <div className="min-w-0">
                <LineChart labels={tl.periods.map((p) => p.label)} series={chartSeries} yMax={isTp ? 6 : 100} yMin={0} yTicks={isTp ? [0, 1, 2, 3, 4, 5, 6] : undefined} valueSuffix={isTp ? '' : '%'} height={300} />
                {tl.periods.length < 2 && <p className="mt-2 text-center text-xs text-ink-mute">Tambah keputusan tahun / peperiksaan lain untuk melihat garis peningkatan.</p>}
              </div>
            </div>
          </GlassCard>

          {/* Perbezaan tahun ke tahun */}
          <GlassCard className="p-4 sm:p-5">
            <SectionTitle title="Perbezaan tahun ke tahun" subtitle={`Setiap subjek (kiri) dibandingkan dengan ${tl.mode === 'year' ? 'tahun' : 'peperiksaan'} sebelumnya (bawah) — ${isTp ? 'Tahap Penguasaan' : 'peratus markah'}.`} />
            <div className="scroll-thin overflow-x-auto">
              <table className="tbl min-w-max">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-[2] bg-[#fbf3f4]">Subjek</th>
                    {tl.periods.map((p) => (
                      <th key={p.label} className="text-center">
                        {p.label}
                      </th>
                    ))}
                    <th className="text-center">Keputusan</th>
                  </tr>
                </thead>
                <tbody>
                  {subjectRows.map((s) => {
                    const series = isTp ? s.tpSeries : s.series;
                    return (
                      <tr key={s.key}>
                        <td className="sticky left-0 z-[1] bg-[#fdf7f8] font-semibold">
                          <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                          {s.name}
                        </td>
                        {series.map((val, i) => (
                          <DiffCell key={i} values={series} i={i} isTp={isTp} />
                        ))}
                        <td className="text-center">
                          <TrendChip delta={isTp ? s.tpDelta : s.delta} trend={isTp ? s.tpTrend : s.trend} />
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="font-bold">
                    <td className="sticky left-0 z-[1] bg-[#f6e8ec]">PURATA KESELURUHAN</td>
                    {(isTp ? cmp.tpOverallSeries : cmp.overallSeries).map((val, i, arr) => (
                      <DiffCell key={i} values={arr} i={i} isTp={isTp} strong />
                    ))}
                    <td className="text-center">
                      <TrendChip delta={isTp ? cmp.tpOverallDelta : cmp.overallDelta} trend={isTp ? cmp.tpVerdict : cmp.verdict} />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </GlassCard>

          {/* Cadangan */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <GlassCard className="p-4 sm:p-5">
              <SectionTitle title={<span className="inline-flex items-center gap-2"><Lightbulb size={17} className="text-amber-600" />Subjek perlu fokus untuk {sug.nextYear}</span>} subtitle="Subjek menurun, gred lemah atau TP di bawah tahap minimum — dan apa yang perlu dibuat." />
              {sug.focus.length === 0 ? (
                <p className="rounded-2xl bg-emerald-50/80 p-4 text-sm text-emerald-800">Tiada subjek kritikal. Kekalkan momentum & strategi ulang kaji sedia ada. 🎉</p>
              ) : (
                <div className="space-y-3">
                  {sug.focus.map((f, i) => {
                    const tg = sug.targets.find((x) => x.key === f.key);
                    return (
                      <motion.div key={f.key} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.06 }} className="rounded-2xl border-l-4 border-wine-600 bg-white/60 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-ink">{f.name}</div>
                          <div className="flex items-center gap-1.5">
                            {isNum(f.latest) && <span className="text-sm font-bold tabular-nums">{fmt(f.latest)}%</span>}
                            {f.grade && <GradeBadge grade={f.grade} scheme={cmp.last?.scheme} />}
                            {isNum(f.delta) && <TrendChip delta={f.delta} />}
                          </div>
                        </div>
                        <ul className="mt-1 text-xs text-red-800/90">
                          {f.reasons.map((r) => (
                            <li key={r} className="flex items-start gap-1.5">
                              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {r}
                            </li>
                          ))}
                        </ul>
                        <ul className="mt-2 space-y-1 text-sm text-ink-soft">
                          {f.tips.map((t) => (
                            <li key={t} className="flex items-start gap-1.5">
                              <ListChecks size={14} className="mt-0.5 shrink-0 text-wine-600" /> {t}
                            </li>
                          ))}
                        </ul>
                        {tg && (
                          <div className="mt-2.5">
                            <div className="mb-1 flex justify-between text-xs">
                              <span className="font-semibold text-ink-soft">
                                Sasaran {tg.year}: {tg.target}% (Gred {tg.targetGrade})
                              </span>
                              <span className="text-ink-mute">jurang {fmt(tg.gap)}%</span>
                            </div>
                            <HBar value={tg.current} max={100} delay={0.2 + i * 0.05} />
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </GlassCard>
            <div className="space-y-4">
              {sug.strengths.length > 0 && (
                <GlassCard className="p-4 sm:p-5">
                  <SectionTitle title={<span className="inline-flex items-center gap-2"><Award size={17} className="text-emerald-600" />Kekuatan</span>} />
                  <ul className="space-y-2 text-sm">
                    {sug.strengths.map((s) => (
                      <li key={s.key} className="flex items-start gap-2">
                        <TrendingUp size={15} className="mt-0.5 shrink-0 text-emerald-600" /> {s.text}
                      </li>
                    ))}
                  </ul>
                </GlassCard>
              )}
              {sug.tpAlerts.length > 0 && (
                <GlassCard className="p-4 sm:p-5">
                  <SectionTitle title={<span className="inline-flex items-center gap-2"><Target size={17} className="text-red-600" />TP di bawah tahap minimum (TP{grading.tp.minimum})</span>} />
                  <ul className="space-y-2 text-sm">
                    {sug.tpAlerts.map((a) => (
                      <li key={a.key} className="flex items-center gap-2">
                        <TPBadge tp={a.tp} /> <span className="font-semibold">{a.name}</span> <span className="text-xs text-ink-mute">— {a.info?.title}</span>
                      </li>
                    ))}
                  </ul>
                </GlassCard>
              )}
              <GlassCard className="p-4 sm:p-5">
                <SectionTitle title={<span className="inline-flex items-center gap-2"><ListChecks size={17} className="text-wine-700" />Pelan tindakan {sug.nextYear}</span>} />
                <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-soft">
                  {sug.plan.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ol>
              </GlassCard>
            </div>
          </div>

          {/* Sejarah keputusan */}
          <section>
            <SectionTitle title="Semua keputusan" subtitle="Bahagian peperiksaan dan Tahap Penguasaan dipaparkan berasingan." right={<button type="button" className="btn btn-sm btn-wine" onClick={() => setEditor({ open: true, rid: null })}><Plus size={14} /> Tambah</button>} />
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {[...results].reverse().map((r) => (
                <ResultCard key={r.id} result={r} grading={grading} onEdit={() => setEditor({ open: true, rid: r.id })} onDelete={() => setConfirm({ type: 'result', rid: r.id, label: `${r.exam} ${r.year}` })} />
              ))}
            </div>
          </section>
        </>
      )}

      <ResultEditor open={editor.open} onClose={() => setEditor({ open: false, rid: null })} student={student} resultId={editor.rid} />
      <StudentInfoModal open={infoOpen} onClose={() => setInfoOpen(false)} student={student} />
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} students={[student]} cls={cls} defaultKind="individual" />
      <ConfirmDialog open={confirm?.type === 'student'} onClose={() => setConfirm(null)} onConfirm={removeStudent} busy={busy} danger title="Padam murid ini?" message={`${student.name} dan semua keputusannya akan dipadam.`} confirmText="Padam" />
      <ConfirmDialog open={confirm?.type === 'result'} onClose={() => setConfirm(null)} onConfirm={removeResult} busy={busy} danger title="Padam keputusan?" message={`Keputusan ${confirm?.label || ''} akan dipadam.`} confirmText="Padam" />
    </motion.div>
  );
}

function DiffCell({ values, i, isTp, strong = false }) {
  const v = values[i];
  if (!isNum(v)) return <td className="text-center text-ink-mute">–</td>;
  let prev = null;
  for (let j = i - 1; j >= 0; j--) {
    if (isNum(values[j])) {
      prev = values[j];
      break;
    }
  }
  const d = prev === null ? null : Math.round((v - prev) * 10) / 10;
  const th = isTp ? 0.5 : 1;
  const trend = d === null ? null : d >= th ? 'naik' : d <= -th ? 'turun' : 'kekal';
  return (
    <td className="text-center">
      <div className={`tabular-nums ${strong ? 'font-extrabold' : 'font-semibold'} text-ink`}>{isTp ? `TP${fmt(v)}` : `${fmt(v)}%`}</div>
      {trend && (
        <div className="mt-0.5">
          <TrendChip delta={d} trend={trend} />
        </div>
      )}
    </td>
  );
}

function ResultCard({ result, grading, onEdit, onDelete }) {
  const sum = summarizeResult(result, grading);
  return (
    <GlassCard className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold text-ink">
            {result.exam} {result.year}
          </div>
          <div className="text-xs text-ink-mute">
            {stageLabel(result.stage)} · {sum.scheme.short} · {result.className || 'Tanpa kelas'}
          </div>
        </div>
        <div className="flex gap-1.5">
          <button type="button" className="btn btn-sm btn-outline" onClick={onEdit}>
            <Pencil size={13} /> Edit
          </button>
          <button type="button" className="btn btn-sm btn-outline text-red-700" onClick={onDelete} aria-label="Padam keputusan">
            <Trash2 size={13} />
          </button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="rounded-2xl bg-white/50 p-2">
          <div className="px-1 pb-1 text-[0.68rem] font-bold uppercase tracking-wide text-wine-700">Peperiksaan</div>
          <table className="tbl">
            <tbody>
              {sum.subjects
                .filter((s) => isNum(s.mark) || s.grade)
                .map((s) => (
                  <tr key={s.key}>
                    <td className="!py-1.5">{s.name}</td>
                    <td className="!py-1.5 text-right tabular-nums">{isNum(s.mark) ? `${fmt(s.mark)}${s.full !== 100 ? `/${s.full}` : ''}` : '–'}</td>
                    <td className="!py-1.5 text-right">
                      <GradeBadge grade={s.grade} scheme={sum.scheme} />
                    </td>
                  </tr>
                ))}
              <tr>
                <td className="!py-1.5 font-bold">Purata</td>
                <td className="!py-1.5 text-right font-bold tabular-nums">{isNum(sum.exam.avgPct) ? `${fmt(sum.exam.avgPct)}%` : '–'}</td>
                <td className="!py-1.5 text-right">
                  <GradeBadge grade={sum.exam.avgGrade} scheme={sum.scheme} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="rounded-2xl bg-white/50 p-2">
          <div className="px-1 pb-1 text-[0.68rem] font-bold uppercase tracking-wide" style={{ color: '#4b5bd0' }}>
            Tahap Penguasaan
          </div>
          <table className="tbl">
            <tbody>
              {sum.subjects
                .filter((s) => isNum(s.tp))
                .map((s) => (
                  <tr key={s.key}>
                    <td className="!py-1.5">{s.name}</td>
                    <td className="!py-1.5 text-right">
                      <TPBadge tp={s.tp} />
                    </td>
                  </tr>
                ))}
              {sum.tp.count === 0 && (
                <tr>
                  <td className="!py-2 text-center text-xs text-ink-mute">Tiada TP</td>
                </tr>
              )}
              {sum.tp.count > 0 && (
                <tr>
                  <td className="!py-1.5 font-bold">Purata · {fmt(sum.tp.pct)}%</td>
                  <td className="!py-1.5 text-right">
                    <TPBadge tp={sum.tp.avg} />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </GlassCard>
  );
}
