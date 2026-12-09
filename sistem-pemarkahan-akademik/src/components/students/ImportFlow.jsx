import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ScanLine, Plus, Trash2, AlertTriangle, CheckCircle2, ListChecks, Wand2, Save, ChevronDown, FileWarning, ClipboardPaste, Info } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { Ring } from '../ui/Charts.jsx';
import { GradeBadge, Spinner, Check as CheckBox } from '../ui/Misc.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useToast } from '../ui/Toast.jsx';
import { readFiles } from '../../lib/parse/sources.js';
import { guessExam, guessStage, guessYear, guessClassName } from '../../lib/parse/guess.js';
import { planImport, commitImport, createClass } from '../../lib/store.js';
import { STAGES, EXAM_PRESETS, LEVELS, schemeForStage, gradeFor, toPercent, levelOfStage, stageLabel } from '../../lib/kpm.js';
import { SUBJECTS, SUBJECT_SUGGESTIONS, matchSubject, subjectKeyFor, subjectByKey } from '../../lib/subjects.js';
import { norm, parseNumber, parseTP, parseGrade, titleName, uid as makeId, nameKey, looksLikeName } from '../../lib/text.js';

// ------------------------------------------------------------------ teka (lib/parse/guess.js)
function defaultExamFor(stage) {
  return /^F[45]$/.test(stage) ? 'Peperiksaan Akhir Tahun (PAT)' : 'UASA';
}

function emptyRow(subjects) {
  return { id: makeId('row'), name: '', ic: '', gender: '', values: Object.fromEntries(subjects.map((s) => [s.id, { mark: null, tp: null, grade: null }])), issues: [] };
}

function makeSubject(name) {
  const m = matchSubject(name);
  return { id: makeId('s'), key: m ? m.key : subjectKeyFor(name), name: m ? m.name : name, matched: !!m, full: 100, hasMark: true, hasTp: true, hasGrade: false };
}

function cloneDraft(d) {
  return {
    ...d,
    subjects: (d.subjects || []).map((s) => ({ ...s })),
    rows: (d.rows || []).map((r) => ({ ...r, values: Object.fromEntries(Object.entries(r.values || {}).map(([k, v]) => [k, { ...v }])), issues: [...(r.issues || [])] })),
    warnings: [...(d.warnings || [])]
  };
}

const ALL_STAGES = [...STAGES.rendah, ...STAGES.menengah];

/**
 * Aliran import: baca fail → auto-kesan → semak & edit → simpan.
 * props.files: File[] | null ; props.manual: bool (mula dengan jadual kosong)
 */
export default function ImportFlow({ open, onClose, files, manual = false, preset = {}, onDone }) {
  const { uid } = useAuth();
  const { classes, classById, students, grading, ai, teacher } = useData();
  const toast = useToast();
  const [phase, setPhase] = useState('reading');
  const [progress, setProgress] = useState({ status: 'Menyediakan…', progress: 0, file: '', index: 0, total: 0 });
  const [draft, setDraft] = useState(null);
  const [parts, setParts] = useState([]);
  const [errors, setErrors] = useState([]);
  const [showRaw, setShowRaw] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [opts, setOpts] = useState(null);
  const [classTouched, setClassTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  // Tetapan awal (kelas, peringkat, tahun, peperiksaan)
  const initOpts = (hintText = '') => {
    const cls = preset.classId ? classById[preset.classId] : null;
    // Kelas daripada tajuk fail ("Kelas: 4 Bestari"): guna kelas sedia ada (nama & tahun sama) atau cadang kelas baharu
    const clsName = cls ? '' : guessClassName(hintText);
    const fileYear = guessYear(hintText);
    const same = clsName ? classes.filter((c) => norm(c.name) === norm(clsName)) : [];
    const found = same.find((c) => !fileYear || Number(c.year) === fileYear) || null;
    const stage = preset.stage || cls?.stage || found?.stage || guessStage(hintText, clsName) || (preset.level === 'menengah' ? 'F1' : 'Y1');
    const level = levelOfStage(stage) || preset.level || 'rendah';
    const chosen = cls || found;
    return {
      classMode: chosen ? 'existing' : clsName ? 'new' : 'none',
      classId: chosen?.id || classes[0]?.id || '',
      newClassName: chosen ? '' : clsName,
      level,
      stage,
      // Tahun yang tertulis dalam fail diutamakan (cth. fail UASA 2026 dimuat naik di halaman kelas 2025)
      year: fileYear || preset.year || cls?.year || found?.year || new Date().getFullYear(),
      exam: preset.exam || guessExam(hintText) || defaultExamFor(stage)
    };
  };

  // Senarai kelas mungkin tiba selepas fail siap dibaca: pilih kelas sedia ada yang sepadan (nama & tahun)
  // selagi guru belum mengubah pilihan kelas sendiri.
  useEffect(() => {
    if (!opts || classTouched || opts.classMode !== 'new' || !opts.newClassName) return;
    const hit = classes.find((c) => norm(c.name) === norm(opts.newClassName) && Number(c.year) === Number(opts.year));
    if (hit) setOpts((o) => ({ ...o, classMode: 'existing', classId: hit.id, newClassName: '', stage: hit.stage || o.stage, level: hit.level || o.level }));
  }, [classes, opts, classTouched]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setErrors([]);
    setParts([]);
    setShowRaw(false);
    setClassTouched(false);
    if (manual || !files?.length) {
      const level = preset.level || classById[preset.classId]?.level || 'rendah';
      const subjects = SUBJECT_SUGGESTIONS[level].slice(0, 4).map((k) => makeSubject(subjectByKey(k).name));
      setDraft({ subjects, rows: [emptyRow(subjects), emptyRow(subjects), emptyRow(subjects)], warnings: [], meta: { method: 'manual' } });
      setOpts(initOpts());
      setPhase('review');
      return undefined;
    }
    setPhase('reading');
    setDraft(null);
    setProgress({ status: 'Membaca fail…', progress: 0, file: files[0]?.name || '', index: 0, total: files.length });
    readFiles(files, {
      ai,
      onProgress: (p) => {
        if (!cancelled) setProgress((cur) => ({ ...cur, ...p, progress: typeof p.progress === 'number' ? p.progress : cur.progress }));
      }
    })
      .then((res) => {
        if (cancelled) return;
        const hint = [[...files].map((f) => f.name).join(' '), ...res.parts.map((p) => `${p.label || ''}\n${p.draft?.meta?.preamble || ''}`)].join('\n');
        const d = cloneDraft(res.merged || { subjects: [], rows: [], warnings: [] });
        if (!d.rows.length) d.rows = [emptyRow(d.subjects)];
        markDuplicates(d);
        setParts(res.parts);
        setErrors(res.errors);
        setDraft(d);
        setOpts(initOpts(hint));
        setPhase('review');
      })
      .catch((e) => {
        if (cancelled) return;
        setErrors([e?.message || 'Gagal membaca fail.']);
        setDraft({ subjects: [], rows: [emptyRow([])], warnings: [], meta: {} });
        setOpts(initOpts());
        setPhase('review');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, files, manual]);

  const scheme = useMemo(() => (opts ? schemeForStage(opts.stage, grading) : null), [opts, grading]);

  // ------------------------------------------------------- suntingan draf
  const setRow = (rowId, patch) => setDraft((d) => ({ ...d, rows: d.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)) }));
  const setCell = (rowId, sid, patch) =>
    setDraft((d) => ({
      ...d,
      rows: d.rows.map((r) => (r.id === rowId ? { ...r, values: { ...r.values, [sid]: { ...(r.values[sid] || { mark: null, tp: null, grade: null }), ...patch } } } : r))
    }));
  const setSubject = (sid, patch) =>
    setDraft((d) => ({
      ...d,
      subjects: d.subjects.map((s) => {
        if (s.id !== sid) return s;
        const next = { ...s, ...patch };
        if ('name' in patch) {
          const m = matchSubject(patch.name);
          next.key = m ? m.key : subjectKeyFor(patch.name || 'Mata Pelajaran');
          next.matched = !!m;
        }
        return next;
      })
    }));
  const addSubject = (name = 'Mata Pelajaran Baharu') =>
    setDraft((d) => {
      const s = makeSubject(name);
      return { ...d, subjects: [...d.subjects, s], rows: d.rows.map((r) => ({ ...r, values: { ...r.values, [s.id]: { mark: null, tp: null, grade: null } } })) };
    });
  const removeSubject = (sid) => setDraft((d) => ({ ...d, subjects: d.subjects.filter((s) => s.id !== sid) }));
  const addRows = (n = 1) => setDraft((d) => ({ ...d, rows: [...d.rows, ...Array.from({ length: n }, () => emptyRow(d.subjects))] }));
  const removeRow = (rowId) => setDraft((d) => ({ ...d, rows: d.rows.filter((r) => r.id !== rowId) }));

  const pasteNames = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*\d+[.)\s]+/, '').trim())
      .filter(Boolean);
    if (!lines.length) return;
    setDraft((d) => {
      const rows = d.rows.filter((r) => r.name.trim());
      for (const line of lines) {
        const cells = line.split(/\t|,|;/).map((c) => c.trim());
        const row = emptyRow(d.subjects);
        row.name = titleName(cells[0]);
        const ic = cells.find((c, i) => i > 0 && /^\d{6}-?\d{2}-?\d{4}$/.test(c));
        if (ic) row.ic = ic;
        rows.push(row);
      }
      const nd = { ...d, rows };
      markDuplicates(nd);
      return nd;
    });
    setPasteText('');
    setPasteOpen(false);
  };

  // -------------------------------------------------------- pelan simpanan
  const activeRows = draft ? draft.rows.filter((r) => !r.skip && r.name.trim()) : [];
  const resolvedClassId = opts?.classMode === 'existing' ? opts.classId : '';
  const planned = useMemo(() => {
    if (!draft || !opts) return null;
    return planImport(draft, { students, classId: resolvedClassId, className: classById[resolvedClassId]?.name || '', year: opts.year, exam: opts.exam, stage: opts.stage });
  }, [draft, opts, students, resolvedClassId, classById]);

  const problems = useMemo(() => {
    if (!draft) return [];
    const out = [];
    const keys = draft.subjects.filter((s) => !s.skip).map((s) => s.key);
    const dupKeys = keys.filter((k, i) => keys.indexOf(k) !== i);
    if (dupKeys.length) out.push(`Subjek berulang: ${[...new Set(dupKeys)].map((k) => draft.subjects.find((s) => s.key === k)?.name).join(', ')}. Namakan semula atau buang salah satu.`);
    let bad = 0;
    for (const r of activeRows) for (const s of draft.subjects) {
      const v = r.values[s.id];
      if (v?.mark !== null && v?.mark !== undefined && (v.mark < 0 || v.mark > (s.full || 100))) bad++;
    }
    if (bad) out.push(`${bad} markah di luar julat. Sila betulkan sel bertanda merah.`);
    if (!opts?.exam?.trim()) out.push('Sila isi nama peperiksaan.');
    if (!(Number(opts?.year) >= 2000 && Number(opts?.year) <= 2100)) out.push('Sila isi tahun yang sah (cth. 2026).');
    if (opts?.classMode === 'new' && !opts.newClassName.trim()) out.push('Sila isi nama kelas baharu (atau pilih "Tanpa kelas").');
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, opts]);

  const overwriteCount = planned ? planned.plan.filter((p) => p.existing?.results?.[planned.rid]).length : 0;
  const pickedClass = resolvedClassId ? classById[resolvedClassId] : null;
  const yearNote = pickedClass && opts?.year && Number(pickedClass.year) !== Number(opts.year) ? `Kelas "${pickedClass.name}" berdaftar untuk tahun ${pickedClass.year}. Keputusan ini akan disimpan sebagai ${opts.exam || 'peperiksaan'} tahun ${opts.year}.` : '';
  const canSave = phase === 'review' && activeRows.length > 0 && problems.length === 0 && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      let classId = resolvedClassId;
      let className = classById[classId]?.name || '';
      if (opts.classMode === 'new') {
        const res = await createClass(uid, { name: opts.newClassName, level: opts.level, stage: opts.stage, year: opts.year, schoolName: teacher?.schoolName || '' });
        classId = res.id;
        className = opts.newClassName.trim();
      }
      const plan = planImport(draft, { students, classId, className, year: opts.year, exam: opts.exam, stage: opts.stage });
      const status = await commitImport(uid, plan, { classId, className, year: opts.year, exam: opts.exam, stage: opts.stage });
      toast.saved(status, `${plan.plan.length} murid disimpan (${plan.newCount} baharu, ${plan.updateCount} dikemas kini).`);
      if (!classId) toast.info('Murid disimpan tanpa kelas. Anda boleh tetapkan nama kelas kemudian di halaman Kelas.', { title: 'Peringatan' });
      onDone?.({ classId });
      onClose();
    } catch (e) {
      toast.error(e?.code === 'permission-denied' ? 'Akses ditolak — peraturan pangkalan data belum dikemas kini oleh admin.' : `Gagal menyimpan: ${e?.message || e}`);
    } finally {
      setSaving(false);
    }
  };

  const level = opts?.level || 'rendah';
  const stageOptions = STAGES[level];
  const rawText = parts.map((p) => p.draft?.meta?.ocrText).filter(Boolean).join('\n\n');

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      dismissable={!saving}
      title={phase === 'reading' ? 'Mengesan senarai murid…' : 'Semak & Sahkan Data Murid'}
      subtitle={phase === 'reading' ? 'Nama, markah peperiksaan, gred & Tahap Penguasaan (TP) dikesan secara automatik.' : 'Semak setiap nama & markah. Sel boleh diedit terus. Gred dikira mengikut skim KPM aktif.'}
      icon={phase === 'reading' ? ScanLine : ListChecks}
      size="full"
      footer={
        phase === 'review' && (
          <>
            <div className="mr-auto text-xs text-ink-mute">
              {planned && (
                <span>
                  <b className="text-ink">{activeRows.length}</b> murid · <b className="text-emerald-700">{planned.newCount}</b> baharu · <b className="text-sky-700">{planned.updateCount}</b> dikemas kini
                </span>
              )}
            </div>
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Batal
            </button>
            <button type="button" className="btn btn-wine" onClick={save} disabled={!canSave}>
              {saving ? <Spinner size={16} /> : <Save size={16} />} Simpan {activeRows.length ? `${activeRows.length} murid` : ''}
            </button>
          </>
        )
      }
    >
      {phase === 'reading' && (
        <div className="flex flex-col items-center gap-4 py-10 text-center">
          <div className="rounded-full bg-gradient-to-br from-wine-600 to-wine-900 p-3 shadow-wine">
            <Ring value={Math.round((progress.progress || 0) * 100)} size={140} sub={progress.total > 1 ? `Fail ${progress.index + 1}/${progress.total}` : 'Memproses'} />
          </div>
          <div>
            <div className="font-semibold text-ink">{progress.status || 'Memproses…'}</div>
            <div className="mt-0.5 max-w-sm truncate text-xs text-ink-mute">{progress.file}</div>
          </div>
          <p className="max-w-md text-xs text-ink-mute">Kali pertama mengimbas gambar mungkin mengambil masa kerana data pengecaman teks (OCR) dimuat turun. Gambar yang terang, rata & tegak memberi hasil terbaik.</p>
        </div>
      )}

      {phase === 'review' && draft && opts && (
        <div className="space-y-4">
          {/* --- Amaran & ralat --- */}
          {(errors.length > 0 || draft.warnings?.length > 0) && (
            <div className="space-y-1.5">
              {errors.map((e, i) => (
                <div key={`e${i}`} className="flex items-start gap-2 rounded-xl bg-red-50/90 px-3 py-2 text-xs text-red-800">
                  <FileWarning size={15} className="mt-px shrink-0" /> {e}
                </div>
              ))}
              {[...new Set(draft.warnings)].map((w, i) => (
                <div key={`w${i}`} className="flex items-start gap-2 rounded-xl bg-amber-50/90 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle size={15} className="mt-px shrink-0" /> {w}
                </div>
              ))}
            </div>
          )}
          {parts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-mute">
              <CheckCircle2 size={14} className="text-emerald-600" /> Dibaca:
              {parts.map((p, i) => (
                <span key={i} className="chip chip-wine">
                  {p.label} · {p.draft.rows.length} nama
                </span>
              ))}
              {rawText && (
                <button type="button" className="ml-1 underline" onClick={() => setShowRaw((s) => !s)}>
                  {showRaw ? 'Sembunyi' : 'Lihat'} teks OCR mentah
                </button>
              )}
            </div>
          )}
          {showRaw && <pre className="scroll-thin max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-white/70 p-3 text-[0.7rem] text-ink-soft">{rawText}</pre>}

          {/* --- Tetapan simpanan --- */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl bg-white/55 p-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <span className="label">Kelas (tidak wajib)</span>
              <div className="flex gap-2">
                <select className="field" value={opts.classMode === 'existing' ? opts.classId : opts.classMode === 'new' ? '__new' : ''} onChange={(e) => {
                  const v = e.target.value;
                  setClassTouched(true);
                  if (v === '__new') setOpts({ ...opts, classMode: 'new' });
                  else if (!v) setOpts({ ...opts, classMode: 'none' });
                  else {
                    // Tahun keputusan TIDAK ditukar ikut kelas: jika ditukar senyap, markah tahun baharu boleh
                    // menimpa keputusan tahun lepas. Tahap ikut kelas hanya jika tahunnya sama.
                    const c = classById[v];
                    const sameYear = c && Number(c.year) === Number(opts.year);
                    setOpts({ ...opts, classMode: 'existing', classId: v, stage: sameYear ? c.stage || opts.stage : opts.stage, level: sameYear ? c.level || opts.level : opts.level, year: opts.year || c?.year });
                  }
                }}>
                  <option value="">— Tanpa kelas (isi kemudian) —</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {stageLabel(c.stage)} · {c.year}
                    </option>
                  ))}
                  <option value="__new">+ Kelas baharu…</option>
                </select>
              </div>
              {opts.classMode === 'new' && <input className="field mt-2" placeholder="Nama kelas, cth. 4 Bestari" value={opts.newClassName} onChange={(e) => {
                    setClassTouched(true);
                    setOpts({ ...opts, newClassName: e.target.value });
                  }} data-autofocus />}
            </div>
            <div>
              <span className="label">Peringkat & Tahap</span>
              <div className="flex gap-2">
                <select className="field !px-2" value={level} onChange={(e) => {
                  const lv = e.target.value;
                  const st = STAGES[lv][0].id;
                  setOpts({ ...opts, level: lv, stage: st, exam: EXAM_PRESETS.includes(opts.exam) ? defaultExamFor(st) : opts.exam });
                }} aria-label="Peringkat sekolah">
                  {Object.entries(LEVELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.replace('Sekolah ', '')}
                    </option>
                  ))}
                </select>
                <select className="field !px-2" value={opts.stage} onChange={(e) => setOpts({ ...opts, stage: e.target.value })} aria-label="Tahun / Tingkatan">
                  {stageOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <span className="label">Tahun</span>
              <input className="field" type="number" inputMode="numeric" min="2000" max="2100" value={opts.year} onChange={(e) => setOpts({ ...opts, year: Number(e.target.value) || '' })} />
            </div>
            <div>
              <span className="label">Peperiksaan</span>
              <input className="field" list="spa-exams" value={opts.exam} onChange={(e) => setOpts({ ...opts, exam: e.target.value })} placeholder="cth. UASA" />
              <datalist id="spa-exams">
                {EXAM_PRESETS.map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </div>
            <div className="text-[0.72rem] text-ink-mute sm:col-span-2 lg:col-span-5">
              <Info size={12} className="mr-1 inline" />
              Skim gred: <b className="text-ink">{scheme?.name}</b> ({scheme?.appliesTo}) — peperiksaan & TP disimpan <b>berasingan</b>. Import semula peperiksaan yang sama akan mengemas kini (tidak menduplikasi) murid sedia ada.
            </div>
          </div>

          {(yearNote || overwriteCount > 0) && (
            <div className="space-y-1">
              {yearNote && (
                <div className="flex items-center gap-2 rounded-xl bg-sky-50/90 px-3 py-2 text-xs font-medium text-sky-900">
                  <Info size={14} className="shrink-0" /> {yearNote}
                </div>
              )}
              {overwriteCount > 0 && (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50/90 px-3 py-2 text-xs font-medium text-amber-900">
                  <AlertTriangle size={14} className="shrink-0" /> {overwriteCount} murid sudah mempunyai keputusan {opts.exam || 'peperiksaan'} {opts.year}. Markah baharu akan menggantikan markah lama bagi subjek yang sama (subjek lain dikekalkan). Tukar tahun / nama peperiksaan jika ini keputusan berbeza.
                </div>
              )}
            </div>
          )}

          {problems.length > 0 && (
            <div className="space-y-1">
              {problems.map((p) => (
                <div key={p} className="flex items-center gap-2 rounded-xl bg-red-50/90 px-3 py-2 text-xs font-medium text-red-800">
                  <AlertTriangle size={14} /> {p}
                </div>
              ))}
            </div>
          )}

          {/* --- Bar alat jadual --- */}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => addRows(1)}>
              <Plus size={14} /> Tambah baris
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setPasteOpen((o) => !o)}>
              <ClipboardPaste size={14} /> Tampal senarai nama
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => addSubject()}>
              <Plus size={14} /> Tambah subjek
            </button>
            <div className="ml-auto flex flex-wrap gap-1">
              {SUBJECT_SUGGESTIONS[level]
                .filter((k) => !draft.subjects.some((s) => s.key === k))
                .slice(0, 6)
                .map((k) => (
                  <button key={k} type="button" className="chip chip-wine hover:bg-wine-100" onClick={() => addSubject(subjectByKey(k).name)} title={`Tambah ${subjectByKey(k).name}`}>
                    + {subjectByKey(k).short}
                  </button>
                ))}
            </div>
          </div>
          {pasteOpen && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-white/60 p-3">
              <label className="label">Satu nama setiap baris (boleh tampal dari Excel/WhatsApp). Format pilihan: Nama, No. KP</label>
              <textarea className="field min-h-[7rem]" value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder={'AHMAD ALI BIN ABU\nSITI AISYAH BINTI RAHMAN, 150101-10-1234'} />
              <div className="mt-2 flex justify-end">
                <button type="button" className="btn btn-sm btn-wine" onClick={pasteNames} disabled={!pasteText.trim()}>
                  <Wand2 size={14} /> Masukkan nama
                </button>
              </div>
            </motion.div>
          )}

          {/* --- Jadual semakan --- */}
          <div className="scroll-thin overflow-auto rounded-2xl border border-white/70 bg-white/45">
            <table className="tbl min-w-max">
              <thead className="sticky top-0 z-10 bg-[#fbf1f3]/95 backdrop-blur">
                <tr>
                  <th className="sticky left-0 z-20 bg-[#fbf1f3]" rowSpan={2}>
                    <span className="sr-only">Pilih</span>
                  </th>
                  <th className="sticky left-10 z-20 min-w-[13rem] bg-[#fbf1f3]" rowSpan={2}>
                    Nama murid
                  </th>
                  <th rowSpan={2}>No. KP</th>
                  {draft.subjects.map((s) => (
                    <th key={s.id} colSpan={3} className={`border-l border-wine-900/10 text-center normal-case tracking-normal ${s.skip ? 'opacity-40' : ''}`}>
                      <div className="flex items-center gap-1">
                        <input className="cell-input !min-w-[8.5rem] !text-left font-bold" list="spa-subject-names" value={s.name} onChange={(e) => setSubject(s.id, { name: e.target.value })} aria-label="Nama subjek" />
                        <button type="button" className="btn btn-icon btn-sm !h-8 !min-h-0 !w-8 text-red-600 hover:bg-red-50" onClick={() => removeSubject(s.id)} title="Buang subjek ini" aria-label={`Buang subjek ${s.name}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-1 text-[0.65rem] font-semibold text-ink-mute">
                        {s.matched ? <span className="text-emerald-700">✓ dikenali</span> : <span className="text-amber-700">subjek tersuai</span>}
                        <span>· Markah penuh</span>
                        <input className="cell-input !w-14 !min-w-0 !py-0.5 !text-xs" type="number" inputMode="numeric" min="1" max="300" value={s.full || 100} onChange={(e) => setSubject(s.id, { full: Math.max(1, Math.min(300, Number(e.target.value) || 100)) })} aria-label="Markah penuh" />
                      </div>
                    </th>
                  ))}
                  <th rowSpan={2} />
                </tr>
                <tr>
                  {draft.subjects.map((s) => (
                    <SubHeads key={s.id} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {draft.rows.map((r, idx) => {
                  const nameBad = r.name.trim() && !looksLikeName(r.name);
                  return (
                    <tr key={r.id} className={r.skip ? 'opacity-45' : ''}>
                      <td className="sticky left-0 z-[5] bg-[#fdf6f7]">
                        <CheckBox checked={!r.skip} onChange={(v) => setRow(r.id, { skip: !v })} />
                      </td>
                      <td className="sticky left-10 z-[5] bg-[#fdf6f7]">
                        <div className="flex items-center gap-1.5">
                          <span className="w-6 text-right text-xs text-ink-mute">{idx + 1}</span>
                          <input className={`cell-input !min-w-[12rem] !text-left ${nameBad ? '!border-amber-400' : ''}`} value={r.name} placeholder="Nama murid" onChange={(e) => setRow(r.id, { name: e.target.value })} aria-label={`Nama murid baris ${idx + 1}`} />
                          {r.issues?.length > 0 && (
                            <span title={r.issues.join('\n')} className="text-amber-600">
                              <AlertTriangle size={15} />
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <input className="cell-input !min-w-[9rem]" value={r.ic || ''} placeholder="—" onChange={(e) => setRow(r.id, { ic: e.target.value })} aria-label="No. KP" />
                      </td>
                      {draft.subjects.map((s) => {
                        const v = r.values[s.id] || { mark: null, tp: null, grade: null };
                        const full = s.full || 100;
                        const bad = v.mark !== null && v.mark !== undefined && (v.mark < 0 || v.mark > full);
                        const pct = v.mark !== null && v.mark !== undefined && !bad ? toPercent(v.mark, full) : null;
                        const band = pct !== null ? gradeFor(pct, scheme) : null;
                        return (
                          <CellGroup key={s.id} skip={s.skip}>
                            <td className="border-l border-wine-900/10">
                              <NumInput value={v.mark} bad={bad} onChange={(mark) => setCell(r.id, s.id, { mark })} label={`Markah ${s.name}`} />
                            </td>
                            <td className="text-center">{band ? <GradeBadge grade={band.grade} scheme={scheme} /> : v.grade ? <span className="text-xs font-bold text-ink-soft" title="Gred daripada fail (tiada markah)">{v.grade}</span> : <span className="text-ink-mute">–</span>}</td>
                            <td>
                              <select className="cell-input !min-w-[4.2rem] !px-1" value={v.tp ?? ''} onChange={(e) => setCell(r.id, s.id, { tp: e.target.value ? Number(e.target.value) : null })} aria-label={`TP ${s.name}`}>
                                <option value="">–</option>
                                {[1, 2, 3, 4, 5, 6].map((t) => (
                                  <option key={t} value={t}>
                                    TP{t}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </CellGroup>
                        );
                      })}
                      <td>
                        <button type="button" className="btn btn-icon btn-sm !h-8 !min-h-0 !w-8 text-red-600 hover:bg-red-50" onClick={() => removeRow(r.id)} aria-label={`Buang baris ${idx + 1}`}>
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <datalist id="spa-subject-names">
              {SUBJECTS.map((s) => (
                <option key={s.key} value={s.name} />
              ))}
            </datalist>
          </div>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => addRows(5)}>
            <ChevronDown size={14} /> Tambah 5 baris
          </button>
        </div>
      )}
    </Modal>
  );
}

function SubHeads() {
  return (
    <>
      <th className="border-l border-wine-900/10 text-center">Markah</th>
      <th className="text-center">Gred</th>
      <th className="text-center">TP</th>
    </>
  );
}

function CellGroup({ children }) {
  return children;
}

/** Input nombor yang menerima "85", "85%", "42/50", "TH" (tidak hadir → kosong). */
function NumInput({ value, onChange, bad, label }) {
  const [text, setText] = useState(value === null || value === undefined ? '' : String(value));
  useEffect(() => {
    const cur = parseNumber(text);
    if ((cur ?? null) !== (value ?? null)) setText(value === null || value === undefined ? '' : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      className={`cell-input !min-w-[4.2rem] ${bad ? 'bad' : ''}`}
      inputMode="decimal"
      value={text}
      placeholder="–"
      aria-label={label}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseNumber(e.target.value));
      }}
    />
  );
}

/** Tandakan nama berulang dalam draf. */
function markDuplicates(d) {
  const seen = new Map();
  for (const r of d.rows) {
    const k = nameKey(r.name);
    if (!k) continue;
    r.issues = (r.issues || []).filter((x) => x !== 'Nama berulang dalam senarai');
    if (seen.has(k)) {
      r.issues.push('Nama berulang dalam senarai');
      const first = seen.get(k);
      if (!first.issues.includes('Nama berulang dalam senarai')) first.issues.push('Nama berulang dalam senarai');
    } else seen.set(k, r);
  }
}

export { guessExam, guessStage, guessYear, guessClassName, parseTP, parseGrade };
