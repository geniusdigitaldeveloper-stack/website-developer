import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Settings2,
  Scale,
  Radar,
  Users,
  Sparkles,
  ImagePlus,
  Trash2,
  Save,
  RotateCcw,
  Plus,
  X,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Search,
  UserX,
  UserCheck,
  Info,
  FileWarning,
  GraduationCap,
  School,
  Undo2,
  Calculator,
  ListChecks
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard.jsx';
import { TextField, SelectField, TextArea } from '../components/ui/Field.jsx';
import { SectionTitle, Spinner, Segmented, EmptyState, Avatar, Check } from '../components/ui/Misc.jsx';
import { ConfirmDialog } from '../components/ui/Modal.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useData, DEFAULT_APP } from '../context/DataContext.jsx';
import { saveAppSettings, saveGrading, saveAiSettings, saveWatchAck, listTeachers, setTeacherDisabled, adminCounts } from '../lib/store.js';
import { DEFAULT_GRADING, STAGES, LEVELS, validateScheme, gradeFor, isNum } from '../lib/kpm.js';
import { compareReport, mergeDetectedBands } from '../lib/kpmCompare.js';
import { useKpmWatch, fetchLastRun, WORKFLOW_URL } from '../lib/kpmWatch.js';
import { resizeImageFile } from '../lib/image.js';
import { navigate, useRoute } from '../lib/router.js';
import { norm } from '../lib/text.js';
import { stagger, item } from '../components/ui/motion.js';

const TABS = [
  { value: 'umum', label: 'Umum', icon: Settings2 },
  { value: 'skim', label: 'Skim Gred KPM', icon: Scale },
  { value: 'pemantau', label: 'Pemantau KPM', icon: Radar },
  { value: 'guru', label: 'Guru', icon: Users },
  { value: 'ai', label: 'Imbasan AI', icon: Sparkles }
];

const clone = (o) => JSON.parse(JSON.stringify(o));

function tsDate(v) {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function fmtDateTime(v) {
  const d = tsDate(v);
  if (!d) return '–';
  try {
    return d.toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

/** Salinan skim yang boleh disunting (tanpa medan Firestore seperti updatedAt). */
function editable(g) {
  return {
    version: g.version || '',
    effectiveDate: g.effectiveDate || '',
    note: g.note || '',
    schemes: Object.fromEntries(
      Object.entries(g.schemes).map(([id, s]) => [
        id,
        {
          id,
          name: s.name || id,
          short: s.short || '',
          appliesTo: s.appliesTo || '',
          source: s.source || '',
          hasPass: !!s.hasPass,
          passMin: isNum(Number(s.passMin)) ? Number(s.passMin) : 40,
          minimumGrade: s.minimumGrade || '',
          bands: s.bands.map((b) => ({ grade: b.grade, min: b.min, max: b.max, label: b.label || '', point: b.point }))
        }
      ])
    ),
    stageScheme: { ...g.stageScheme },
    tp: { minimum: g.tp.minimum, levels: g.tp.levels.map((l) => ({ ...l })) }
  };
}

function sanitize(d) {
  const out = clone(d);
  for (const s of Object.values(out.schemes)) {
    s.bands = s.bands
      .map((b, i) => ({ grade: String(b.grade || '').trim().toUpperCase(), min: Number(b.min), max: Number(b.max), label: String(b.label || '').trim().slice(0, 60), point: isNum(Number(b.point)) && String(b.point) !== '' ? Number(b.point) : i }))
      .sort((a, b) => b.min - a.min);
    s.passMin = Number(s.passMin) || 0;
  }
  out.tp.minimum = Number(out.tp.minimum) || 3;
  return out;
}

export default function Admin() {
  const route = useRoute();
  const tab = TABS.some((t) => t.value === route.params.tab) ? route.params.tab : 'umum';
  const setTab = (t) => navigate(`/admin?tab=${t}`, { replace: true });
  const { grading } = useData();
  const { uid } = useAuth();
  const toast = useToast();
  const watchState = useKpmWatch(true);

  // Draf skim dikongsi antara tab "Skim" & "Pemantau" (julat dikesan dimuatkan ke sini)
  const [draft, setDraft] = useState(() => editable(grading));
  const [dirty, setDirty] = useState(false);
  const [pendingAck, setPendingAck] = useState(null);
  useEffect(() => {
    if (!dirty) setDraft(editable(grading));
  }, [grading, dirty]);
  const update = (fn) => {
    setDraft((d) => {
      const n = clone(d);
      fn(n);
      return n;
    });
    setDirty(true);
  };

  const applyDetected = (report) => {
    update((d) => {
      for (const [id, bands] of Object.entries(report.detected || {})) {
        if (d.schemes[id] && Array.isArray(bands) && bands.length > 1) d.schemes[id].bands = mergeDetectedBands(d.schemes[id], bands);
      }
      const now = new Date();
      d.version = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`;
      d.note = `Dikemas kini mengikut pemantau KPM (${now.toISOString().slice(0, 10)}). ${d.note || ''}`.slice(0, 1000);
    });
    setPendingAck(report.hash);
    setTab('skim');
    toast.info('Julat yang dikesan telah dimuatkan ke editor. Semak, kemudian tekan "Simpan & terbitkan".', { title: 'Semak sebelum terbit', duration: 8000 });
  };

  const publish = async () => {
    const data = sanitize(draft);
    const status = await saveGrading(data, uid);
    if (pendingAck) await saveWatchAck(pendingAck, uid);
    setDirty(false);
    setPendingAck(null);
    toast.saved(status, 'Skim KPM diterbitkan — semua guru dikemas kini serta-merta');
  };

  const discard = () => {
    setDirty(false);
    setPendingAck(null);
    setDraft(editable(grading));
  };

  return (
    <motion.div variants={stagger(0.06)} initial="initial" animate="animate" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xl font-bold text-ink sm:text-2xl">
            <ShieldCheck size={24} className="text-wine-700" /> Panel Admin
          </h2>
          <p className="text-sm text-ink-mute">Logo & nama sistem, skim pemarkahan KPM (masa nyata), pemantau KPM, akaun guru dan imbasan AI.</p>
        </div>
        <AdminStats />
      </div>
      <motion.div variants={item} className="max-w-full">
        <Segmented value={tab} onChange={setTab} options={TABS} />
      </motion.div>
      {tab === 'umum' && <GeneralTab />}
      {tab === 'skim' && <SchemeTab draft={draft} update={update} dirty={dirty} pendingAck={pendingAck} onPublish={publish} onDiscard={discard} onDefaults={() => {
        setDraft(editable(DEFAULT_GRADING));
        setDirty(true);
      }} />}
      {tab === 'pemantau' && <WatchTab watchState={watchState} onApply={applyDetected} />}
      {tab === 'guru' && <TeachersTab />}
      {tab === 'ai' && <AiTab />}
    </motion.div>
  );
}

// ------------------------------------------------------------- statistik
function AdminStats() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let live = true;
    adminCounts().then((r) => live && setC(r));
    return () => {
      live = false;
    };
  }, []);
  const items = [
    { label: 'Guru', value: c?.teachers, icon: Users },
    { label: 'Kelas', value: c?.classes, icon: School },
    { label: 'Murid', value: c?.students, icon: GraduationCap }
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-2 rounded-2xl border border-white/60 bg-white/55 px-3 py-2 text-xs text-ink-soft">
          <it.icon size={15} className="text-wine-700" />
          <span className="text-base font-extrabold tabular-nums text-ink">{c === null ? <Spinner size={12} /> : it.value ?? '–'}</span> {it.label}
        </span>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ umum
function GeneralTab() {
  const { app, appRaw } = useData();
  const { uid } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ appName: app.appName, tagline: app.tagline });
  const [busy, setBusy] = useState('');
  const [removeOpen, setRemoveOpen] = useState(false);

  useEffect(() => {
    setForm({ appName: app.appName, tagline: app.tagline });
  }, [app.appName, app.tagline]);

  const save = async (e) => {
    e.preventDefault();
    setBusy('save');
    try {
      toast.saved(await saveAppSettings({ appName: form.appName.trim() || DEFAULT_APP.appName, tagline: form.tagline.trim() }, uid), 'Identiti sistem disimpan');
    } catch (err) {
      toast.error(`Gagal menyimpan: ${err?.message || err}`);
    } finally {
      setBusy('');
    }
  };

  const onLogo = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy('logo');
    try {
      const url = await resizeImageFile(f, 512, 250000);
      toast.saved(await saveAppSettings({ logo: url }, uid), 'Logo sistem dikemas kini untuk semua pengguna');
    } catch (err) {
      toast.error(err?.message || 'Gagal memuat naik logo.');
    } finally {
      setBusy('');
    }
  };

  const removeLogo = async () => {
    setBusy('remove');
    try {
      toast.saved(await saveAppSettings({ logo: '' }, uid), 'Logo dibuang — logo lalai digunakan');
      setRemoveOpen(false);
    } catch (err) {
      toast.error(err?.message || 'Gagal membuang logo.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <GlassCard className="p-4 sm:p-5">
        <SectionTitle title="Identiti sistem" subtitle="Dipaparkan di skrin log masuk, bar sisi, laporan PDF/Word dan cetakan." />
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <span className="grid h-24 w-24 place-items-center overflow-hidden rounded-3xl border border-white/70 bg-gradient-to-br from-wine-700 to-wine-900 shadow-wine">
            {app.logo ? <img src={app.logo} alt="Logo sistem" className="h-full w-full object-contain p-2" /> : <img src="./icons/logo.svg" alt="Logo lalai" className="h-[70%] w-[70%]" />}
          </span>
          <div className="flex flex-col gap-2">
            <button type="button" className="btn btn-wine" onClick={() => fileRef.current?.click()} disabled={busy === 'logo'}>
              {busy === 'logo' ? <Spinner size={16} /> : <ImagePlus size={16} />} {app.logo ? 'Tukar logo' : 'Muat naik logo'}
            </button>
            {app.logo && (
              <button type="button" className="btn btn-sm btn-outline text-red-700" onClick={() => setRemoveOpen(true)}>
                <Trash2 size={14} /> Buang logo
              </button>
            )}
            <p className="max-w-xs text-xs text-ink-mute">PNG/JPG/WEBP/SVG. Gambar dikecilkan secara automatik (maks 512 px). Logo lutsinar (PNG) paling cantik.</p>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onLogo} />
        </div>
        <form onSubmit={save} className="space-y-3">
          <TextField label="Nama sistem" value={form.appName} onChange={(e) => setForm({ ...form, appName: e.target.value })} maxLength={80} placeholder={DEFAULT_APP.appName} />
          <TextField label="Slogan / nama organisasi" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} maxLength={160} placeholder={DEFAULT_APP.tagline} />
          <div className="flex justify-end">
            <button type="submit" className="btn btn-wine" disabled={busy === 'save'}>
              {busy === 'save' ? <Spinner size={16} /> : <Save size={16} />} Simpan
            </button>
          </div>
        </form>
        {appRaw?.updatedAt && <p className="mt-3 text-xs text-ink-mute">Dikemas kini terakhir: {fmtDateTime(appRaw.updatedAt)}</p>}
      </GlassCard>
      <motion.div variants={item}>
        <div className="glass-wine rounded-3xl p-5 text-white">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/70">Pratonton</p>
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/30 bg-white/15">
              {app.logo ? <img src={app.logo} alt="" className="h-full w-full object-contain p-1" /> : <img src="./icons/logo.svg" alt="" className="h-[78%] w-[78%]" />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{form.appName || DEFAULT_APP.appName}</p>
              <p className="truncate text-xs text-white/70">{form.tagline || DEFAULT_APP.tagline}</p>
            </div>
          </div>
          <div className="mt-4 space-y-2 text-xs text-white/80">
            <p className="flex items-start gap-2">
              <Info size={14} className="mt-0.5 shrink-0" /> Perubahan logo & nama berkuat kuasa serta-merta pada semua peranti (masa nyata).
            </p>
            <p className="flex items-start gap-2">
              <ShieldCheck size={14} className="mt-0.5 shrink-0" /> Hanya akaun admin (ditetapkan dalam peraturan Firestore) boleh menukar tetapan ini.
            </p>
          </div>
        </div>
      </motion.div>
      <ConfirmDialog open={removeOpen} onClose={() => setRemoveOpen(false)} onConfirm={removeLogo} busy={busy === 'remove'} danger title="Buang logo sistem?" message="Logo lalai akan dipaparkan semula untuk semua pengguna." confirmText="Buang logo" />
    </div>
  );
}

// ------------------------------------------------------------------ skim
function SchemeTab({ draft, update, dirty, pendingAck, onPublish, onDiscard, onDefaults }) {
  const { grading, gradingSource } = useData();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState('81.5');
  const toast = useToast();

  const errors = useMemo(() => {
    const out = {};
    for (const [id, s] of Object.entries(draft.schemes)) {
      const e = validateScheme(s.bands);
      s.bands.forEach((b) => {
        if (String(b.point) !== '' && !isNum(Number(b.point))) e.push(`Gred ${b.grade}: mata gred mesti nombor.`);
      });
      if (e.length) out[id] = e;
    }
    if (!String(draft.version || '').trim()) out._meta = ['Versi skim diperlukan.'];
    return out;
  }, [draft]);
  const hasErrors = Object.keys(errors).length > 0;

  const testPct = Number(String(test).replace(',', '.'));
  const preview = useMemo(() => sanitize(draft), [draft]);

  const doPublish = async () => {
    setBusy(true);
    try {
      await onPublish();
      setConfirm(false);
    } catch (err) {
      toast.error(`Gagal menerbitkan: ${err?.code === 'permission-denied' ? 'tiada kebenaran admin' : err?.message || err}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <GlassCard className="p-4 sm:p-5">
        <SectionTitle
          title="Skim pemarkahan aktif"
          subtitle={`Sumber: ${gradingSource === 'firestore' ? 'pangkalan data (masa nyata)' : 'salinan lalai dalam aplikasi'} · versi langsung ${grading.version} · disemak ${grading.reviewedAt || '–'}`}
          right={
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm btn-outline" onClick={onDefaults} title="Muatkan skim lalai KPM ke editor">
                <RotateCcw size={14} /> Lalai KPM
              </button>
              {dirty && (
                <button type="button" className="btn btn-sm btn-outline" onClick={onDiscard}>
                  <Undo2 size={14} /> Buang perubahan
                </button>
              )}
              <button type="button" className="btn btn-sm btn-wine" disabled={!dirty || hasErrors} onClick={() => setConfirm(true)}>
                <Save size={14} /> Simpan & terbitkan
              </button>
            </div>
          }
        />
        {pendingAck && (
          <p className="mb-3 flex items-start gap-2 rounded-2xl bg-amber-50/90 p-3 text-sm text-amber-900">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> Julat daripada pemantau KPM telah dimuatkan. Sila semak setiap julat dengan dokumen rasmi sebelum menerbitkan.
          </p>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TextField label="Versi skim" value={draft.version} onChange={(e) => update((d) => (d.version = e.target.value.slice(0, 30)))} error={errors._meta?.[0]} placeholder="cth. 2027.01" />
          <TextField label="Tarikh berkuat kuasa" type="date" value={draft.effectiveDate} onChange={(e) => update((d) => (d.effectiveDate = e.target.value))} />
          <SelectField label="Tahap Penguasaan minimum" value={draft.tp.minimum} onChange={(e) => update((d) => (d.tp.minimum = Number(e.target.value)))}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                TP{n}
              </option>
            ))}
          </SelectField>
        </div>
        <TextArea className="mt-3" label="Nota / rujukan pekeliling" value={draft.note} onChange={(e) => update((d) => (d.note = e.target.value.slice(0, 1000)))} placeholder="cth. Surat Siaran KPM bil. …" />
      </GlassCard>

      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
        {Object.values(draft.schemes).map((s) => (
          <BandsEditor key={s.id} scheme={s} errors={errors[s.id]} update={update} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <GlassCard className="p-4 sm:p-5">
          <SectionTitle title="Skim mengikut tahun / tingkatan" subtitle="Skim gred yang digunakan untuk setiap tahap. Peperiksaan & TP tetap dikira berasingan." />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {Object.entries(STAGES).map(([level, stages]) => (
              <div key={level}>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-wine-800">{LEVELS[level]}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {stages.map((st) => (
                    <SelectField key={st.id} label={st.label} value={draft.stageScheme[st.id] || ''} onChange={(e) => update((d) => (d.stageScheme[st.id] = e.target.value))}>
                      {Object.values(draft.schemes).map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.short || sc.name}
                        </option>
                      ))}
                    </SelectField>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
        <GlassCard className="p-4 sm:p-5">
          <SectionTitle title={<span className="inline-flex items-center gap-2"><Calculator size={17} className="text-wine-700" />Uji skim</span>} subtitle="Markah dibundarkan ke integer terdekat dahulu." />
          <TextField label="Peratus markah" inputMode="decimal" value={test} onChange={(e) => setTest(e.target.value)} />
          <ul className="mt-3 space-y-2 text-sm">
            {Object.values(preview.schemes).map((sc) => {
              const b = Number.isFinite(testPct) && String(test).trim() !== '' ? gradeFor(testPct, sc) : null;
              return (
                <li key={sc.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/55 px-3 py-2">
                  <span className="text-ink-soft">{sc.short || sc.name}</span>
                  <span className="font-bold text-ink">{b ? `${b.grade} · ${b.label || ''}` : '–'}</span>
                </li>
              );
            })}
          </ul>
          {Number.isFinite(testPct) && String(test).trim() !== '' && <p className="mt-2 text-xs text-ink-mute">{testPct} → dibundar {Math.round(Math.max(0, Math.min(100, testPct)))}</p>}
        </GlassCard>
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={doPublish}
        busy={busy}
        title="Terbitkan skim pemarkahan?"
        confirmText="Terbitkan sekarang"
        message="Semua gred murid pada semua peranti guru akan dikira semula serta-merta mengikut skim ini. Markah asal murid tidak diubah."
      >
        <p className="mt-2 text-xs text-ink-mute">Versi {draft.version} · berkuat kuasa {draft.effectiveDate || '–'}</p>
      </ConfirmDialog>
    </div>
  );
}

function BandsEditor({ scheme, errors, update }) {
  const id = scheme.id;
  const set = (i, key, val) => update((d) => (d.schemes[id].bands[i][key] = val));
  return (
    <GlassCard className="p-4 sm:p-5">
      <SectionTitle title={scheme.name} subtitle={scheme.appliesTo} />
      <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <TextField label="Nama skim" value={scheme.name} onChange={(e) => update((d) => (d.schemes[id].name = e.target.value.slice(0, 60)))} />
        <TextField label="Digunakan untuk" value={scheme.appliesTo} onChange={(e) => update((d) => (d.schemes[id].appliesTo = e.target.value.slice(0, 80)))} />
        <TextField className="sm:col-span-2" label="Sumber / rujukan" value={scheme.source} onChange={(e) => update((d) => (d.schemes[id].source = e.target.value.slice(0, 240)))} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Check checked={scheme.hasPass} onChange={(v) => update((d) => (d.schemes[id].hasPass = !!v))} label="Ada markah lulus" />
        {scheme.hasPass && (
          <label className="inline-flex items-center gap-2 text-sm text-ink-soft">
            Lulus dari
            <input className="field !w-20 !py-1.5" inputMode="numeric" value={scheme.passMin} onChange={(e) => update((d) => (d.schemes[id].passMin = e.target.value.replace(/[^\d]/g, '').slice(0, 3)))} aria-label="Markah lulus minimum" />
          </label>
        )}
      </div>
      <div className="scroll-thin overflow-x-auto">
        <table className="tbl min-w-[34rem]">
          <thead>
            <tr>
              <th>Gred</th>
              <th>Min</th>
              <th>Maks</th>
              <th>Tafsiran</th>
              <th>{id === 'spm' ? 'GP' : 'Mata'}</th>
              <th aria-label="Tindakan" />
            </tr>
          </thead>
          <tbody>
            {scheme.bands.map((b, i) => (
              <tr key={i}>
                <td>
                  <input className="cell-input w-14 font-bold" value={b.grade} onChange={(e) => set(i, 'grade', e.target.value.toUpperCase().slice(0, 3))} aria-label={`Gred baris ${i + 1}`} />
                </td>
                <td>
                  <input className="cell-input w-16 tabular-nums" inputMode="numeric" value={b.min} onChange={(e) => set(i, 'min', e.target.value.replace(/[^\d]/g, '').slice(0, 3))} aria-label={`Minimum ${b.grade}`} />
                </td>
                <td>
                  <input className="cell-input w-16 tabular-nums" inputMode="numeric" value={b.max} onChange={(e) => set(i, 'max', e.target.value.replace(/[^\d]/g, '').slice(0, 3))} aria-label={`Maksimum ${b.grade}`} />
                </td>
                <td>
                  <input className="cell-input w-full min-w-[9rem]" value={b.label} onChange={(e) => set(i, 'label', e.target.value.slice(0, 60))} aria-label={`Tafsiran ${b.grade}`} />
                </td>
                <td>
                  <input className="cell-input w-14 tabular-nums" inputMode="numeric" value={b.point} onChange={(e) => set(i, 'point', e.target.value.replace(/[^\d.]/g, '').slice(0, 4))} aria-label={`Mata ${b.grade}`} />
                </td>
                <td>
                  <button type="button" className="btn-icon text-red-700" onClick={() => update((d) => d.schemes[id].bands.splice(i, 1))} aria-label={`Buang gred ${b.grade}`} disabled={scheme.bands.length <= 2}>
                    <X size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn btn-sm btn-outline" onClick={() => update((d) => d.schemes[id].bands.push({ grade: '', min: '', max: '', label: '', point: d.schemes[id].bands.length }))}>
          <Plus size={14} /> Tambah gred
        </button>
        {!errors && (
          <span className="chip chip-up">
            <CheckCircle2 size={12} /> 0–100 lengkap & bersambung
          </span>
        )}
      </div>
      {errors && (
        <ul className="mt-3 space-y-1 rounded-2xl bg-red-50/90 p-3 text-sm text-red-800">
          {errors.map((e) => (
            <li key={e} className="flex items-start gap-2">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {e}
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}

// -------------------------------------------------------------- pemantau
const STATUS_UI = {
  match: { icon: CheckCircle2, tone: 'bg-emerald-50/90 text-emerald-900', title: 'Skim aktif sepadan dengan sumber KPM terkini' },
  diff: { icon: AlertTriangle, tone: 'bg-red-50/90 text-red-900', title: 'Julat gred dalam sumber KPM berbeza daripada skim aktif' },
  review: { icon: FileWarning, tone: 'bg-amber-50/90 text-amber-900', title: 'Dokumen rasmi berubah — perlu semakan admin' },
  error: { icon: AlertTriangle, tone: 'bg-white/70 text-ink-soft', title: 'Sumber KPM gagal dibaca dalam semakan terakhir' }
};

function WatchTab({ watchState, onApply }) {
  const { grading, watch } = useData();
  const { uid } = useAuth();
  const toast = useToast();
  const { report, loading, error, reload } = watchState;
  const [lastRun, setLastRun] = useState(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetchLastRun().then((r) => live && setLastRun(r));
    return () => {
      live = false;
    };
  }, []);

  const cmp = useMemo(() => (report ? compareReport(report, grading) : null), [report, grading]);
  const acked = !!report && watch?.ackHash === report.hash;
  const kind = !report ? null : cmp?.changes.length ? 'diff' : report.status === 'review' ? 'review' : report.status === 'error' ? 'error' : 'match';
  const ui = kind ? STATUS_UI[kind] : null;

  const ack = async () => {
    setBusy(true);
    try {
      toast.saved(await saveWatchAck(report.hash, uid), 'Ditanda sudah disemak');
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-4">
        <GlassCard className="p-4 sm:p-5">
          <SectionTitle
            title={<span className="inline-flex items-center gap-2"><Radar size={17} className="text-wine-700" />Pemantau perubahan KPM</span>}
            subtitle={report ? `Laporan ${report._from === 'github' ? 'terkini dari GitHub' : 'dalam aplikasi'} · disemak ${fmtDateTime(report.checkedAt)}` : 'Memuatkan laporan…'}
            right={
              <button type="button" className="btn btn-sm btn-outline" onClick={reload} disabled={loading}>
                {loading ? <Spinner size={14} /> : <RefreshCw size={14} />} Muat semula
              </button>
            }
          />
          {error && !report && <p className="rounded-2xl bg-red-50/90 p-3 text-sm text-red-800">{error}</p>}
          {!report && loading && (
            <div className="grid place-items-center py-10">
              <Spinner size={28} />
            </div>
          )}
          {report && ui && (
            <>
              <div className={`flex items-start gap-3 rounded-2xl p-4 ${ui.tone}`}>
                <ui.icon size={22} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold">{ui.title}</p>
                  <p className="mt-0.5 text-sm opacity-90">{report.summary}</p>
                  {acked && kind !== 'match' && <p className="mt-1 text-xs font-semibold">✓ Telah ditanda sudah disemak oleh admin.</p>}
                </div>
              </div>
              {cmp?.changes.length > 0 && (
                <div className="scroll-thin mt-4 overflow-x-auto">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Skim</th>
                        <th>Gred</th>
                        <th>Skim aktif</th>
                        <th>Dikesan dalam sumber</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cmp.changes.map((c) => (
                        <tr key={`${c.scheme}-${c.grade}`}>
                          <td>{c.name}</td>
                          <td className="font-extrabold">{c.grade}</td>
                          <td className="tabular-nums">{c.from || '— (tiada)'}</td>
                          <td className="tabular-nums font-bold text-wine-800">{c.to || '— (dibuang)'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {report.notes?.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-ink-soft">
                  {report.notes.map((n) => (
                    <li key={n} className="flex items-start gap-2">
                      <Info size={14} className="mt-0.5 shrink-0 text-wine-700" /> {n}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {cmp?.changes.length > 0 && (
                  <button type="button" className="btn btn-wine" onClick={() => onApply(report)}>
                    <ListChecks size={16} /> Semak & guna julat dikesan
                  </button>
                )}
                {kind !== 'match' && kind !== 'error' && !acked && (
                  <button type="button" className="btn btn-outline" onClick={ack} disabled={busy}>
                    {busy ? <Spinner size={16} /> : <CheckCircle2 size={16} />} Tandakan sudah disemak
                  </button>
                )}
              </div>
            </>
          )}
        </GlassCard>

        {report && (
          <GlassCard className="p-4 sm:p-5">
            <SectionTitle title="Sumber yang dipantau" subtitle={`${report.sources.filter((s) => s.ok).length}/${report.sources.length} berjaya dibaca dalam semakan terakhir`} />
            <ul className="divide-y divide-wine-900/5">
              {report.sources.map((s) => (
                <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 text-sm font-semibold text-ink hover:text-wine-800">
                      {s.name} <ExternalLink size={13} className="mt-0.5 shrink-0" />
                    </a>
                    <p className="text-xs text-ink-mute">
                      {s.official ? 'Sumber rasmi KPM' : 'Sumber sekunder'} · {s.ok ? `jadual dikesan: ${s.found.join(', ').toUpperCase() || 'tiada'}` : `gagal: ${s.error}`}
                      {s.stale ? ' · guna cap jari semakan lepas' : ''}
                    </p>
                  </div>
                  <span className={`chip ${s.ok ? (Object.values(s.matches || {}).some((m) => m === false) ? 'chip-down' : 'chip-up') : 'chip-flat'}`}>
                    {s.ok ? (Object.values(s.matches || {}).some((m) => m === false) ? 'Berbeza' : 'Sepadan') : 'Gagal'}
                  </span>
                </li>
              ))}
            </ul>
          </GlassCard>
        )}
      </div>

      <motion.div variants={item} className="space-y-4">
        <div className="glass-wine rounded-3xl p-5 text-white">
          <p className="text-base font-bold">Bagaimana ia berfungsi</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-white/85">
            <li>Setiap Isnin, GitHub Action menyemak dokumen rasmi KPM (Panduan UASA) dan sumber sekunder untuk jadual julat gred.</li>
            <li>Jika julat berubah, isu GitHub dibuka dan amaran <b>“KPM berubah?”</b> muncul di bar atas akaun admin.</li>
            <li>Admin menekan <b>Semak & guna julat dikesan</b>, menyemak di editor, kemudian <b>Simpan & terbitkan</b>.</li>
            <li>Semua peranti guru dikira semula serta-merta (masa nyata) — markah asal tidak berubah.</li>
          </ol>
          <p className="mt-3 text-xs text-white/70">SPM: Lembaga Peperiksaan tidak menerbitkan julat gred tetap (sempadan ditetapkan setiap tahun), jadi skala SPM dalam sistem ialah skala lazim sekolah dan boleh disunting manual.</p>
          <a href={WORKFLOW_URL} target="_blank" rel="noopener noreferrer" className="btn btn-light btn-sm mt-4">
            <ExternalLink size={14} /> Jalankan semakan sekarang
          </a>
        </div>
        <GlassCard className="p-4">
          <p className="text-sm font-semibold text-ink">Semakan automatik terakhir</p>
          <p className="mt-1 text-sm text-ink-soft">
            {lastRun === undefined ? 'Memuatkan…' : lastRun ? `${fmtDateTime(lastRun.at)} · ${lastRun.conclusion === 'success' ? 'berjaya' : lastRun.conclusion || lastRun.status}` : 'Belum dijalankan (aliran kerja aktif selepas digabungkan ke cabang utama repositori).'}
          </p>
          {lastRun?.url && (
            <a href={lastRun.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-wine-800">
              Lihat log <ExternalLink size={12} />
            </a>
          )}
          {watch?.ackHash && <p className="mt-3 text-xs text-ink-mute">Semakan admin terakhir: {fmtDateTime(watch.ackAt)}</p>}
        </GlassCard>
      </motion.div>
    </div>
  );
}

// ------------------------------------------------------------------ guru
function TeachersTab() {
  const { uid } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError('');
    setList(null);
    try {
      const rows = await listTeachers();
      rows.sort((a, b) => (tsDate(b.lastLoginAt)?.getTime() || 0) - (tsDate(a.lastLoginAt)?.getTime() || 0));
      setList(rows);
    } catch (e) {
      setError(e?.code === 'permission-denied' ? 'Tiada kebenaran membaca senarai guru (semak peraturan Firestore).' : e?.message || 'Ralat memuat senarai guru.');
      setList([]);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    const t = norm(q);
    return (list || []).filter((x) => !t || norm(`${x.name} ${x.email} ${x.schoolName}`).includes(t));
  }, [list, q]);

  const toggle = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const next = !target.disabled;
      toast.saved(await setTeacherDisabled(target.id, next), next ? 'Akaun guru disekat' : 'Akaun guru diaktifkan semula');
      setList((l) => l.map((x) => (x.id === target.id ? { ...x, disabled: next } : x)));
      setTarget(null);
    } catch (e) {
      toast.error(e?.message || 'Gagal mengemas kini.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassCard className="p-3 sm:p-5">
      <SectionTitle
        title="Akaun guru"
        subtitle={list ? `${list.length} guru berdaftar · ${list.filter((x) => x.disabled).length} disekat` : 'Memuatkan…'}
        right={
          <button type="button" className="btn btn-sm btn-outline" onClick={load}>
            <RefreshCw size={14} /> Muat semula
          </button>
        }
      />
      <div className="relative mb-3">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-wine-700/60" />
        <input className="field pl-10" placeholder="Cari nama, e-mel atau sekolah…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari guru" />
      </div>
      {error && <p className="mb-3 rounded-2xl bg-red-50/90 p-3 text-sm text-red-800">{error}</p>}
      {list === null ? (
        <div className="grid place-items-center py-10">
          <Spinner size={28} />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState icon={Users} title="Tiada guru" text={q ? 'Tiada padanan carian.' : 'Belum ada guru mendaftar.'} />
      ) : (
        <ul className="divide-y divide-wine-900/5">
          {shown.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar name={t.name || t.email} size={38} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">
                  {t.name || '(tiada nama)'} {t.id === uid && <span className="chip chip-wine ml-1 !py-0.5">Anda</span>}
                </p>
                <p className="truncate text-xs text-ink-mute">
                  {t.email || '–'} · {t.schoolName || 'Sekolah belum ditetapkan'}
                </p>
                <p className="text-[0.7rem] text-ink-mute">
                  Daftar {fmtDateTime(t.createdAt)} · Log masuk {fmtDateTime(t.lastLoginAt)} · {t.provider === 'google.com' ? 'Google' : 'E-mel'}
                </p>
              </div>
              <span className={`chip ${t.disabled ? 'chip-down' : 'chip-up'}`}>{t.disabled ? 'Disekat' : 'Aktif'}</span>
              {t.id !== uid && (
                <button type="button" className={`btn btn-sm ${t.disabled ? 'btn-outline' : 'btn-outline text-red-700'}`} onClick={() => setTarget(t)}>
                  {t.disabled ? <UserCheck size={14} /> : <UserX size={14} />} {t.disabled ? 'Aktifkan' : 'Sekat'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        onConfirm={toggle}
        busy={busy}
        danger={!target?.disabled}
        title={target?.disabled ? 'Aktifkan semula akaun?' : 'Sekat akaun guru?'}
        confirmText={target?.disabled ? 'Aktifkan' : 'Sekat akaun'}
        message={target?.disabled ? `${target?.name || target?.email} boleh menggunakan sistem semula.` : `${target?.name || target?.email} tidak lagi boleh mengakses sistem. Data murid guru ini TIDAK dipadam.`}
      />
    </GlassCard>
  );
}

// -------------------------------------------------------------------- AI
const AI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro'];

function AiTab() {
  const { ai } = useData();
  const { uid } = useAuth();
  const toast = useToast();
  const [enabled, setEnabled] = useState(!!ai.enabled);
  const [model, setModel] = useState(ai.model || AI_MODELS[0]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEnabled(!!ai.enabled);
    setModel(ai.model || AI_MODELS[0]);
  }, [ai.enabled, ai.model]);

  const save = async () => {
    setBusy(true);
    try {
      toast.saved(await saveAiSettings({ enabled, model: model.trim() || AI_MODELS[0] }, uid), enabled ? 'Imbasan AI diaktifkan' : 'Imbasan AI dimatikan');
    } catch (e) {
      toast.error(e?.message || 'Gagal menyimpan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <GlassCard className="p-4 sm:p-5">
        <SectionTitle title={<span className="inline-flex items-center gap-2"><Sparkles size={17} className="text-wine-700" />Imbasan AI (pilihan)</span>} subtitle="Bantu membaca gambar/foto senarai markah yang sukar (tulisan tangan, foto senget). Lalai: dimatikan." />
        <div className="space-y-4">
          <Check checked={enabled} onChange={(v) => setEnabled(!!v)} label={<span className="text-sm font-semibold text-ink">Aktifkan imbasan AI untuk semua guru</span>} />
          <div>
            <TextField label="Model Gemini" value={model} onChange={(e) => setModel(e.target.value.slice(0, 60))} list="spa-ai-models" disabled={!enabled} />
            <datalist id="spa-ai-models">
              {AI_MODELS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
          <div className="flex justify-end">
            <button type="button" className="btn btn-wine" onClick={save} disabled={busy}>
              {busy ? <Spinner size={16} /> : <Save size={16} />} Simpan
            </button>
          </div>
        </div>
      </GlassCard>
      <motion.div variants={item} className="space-y-4">
        <div className="rounded-3xl border border-amber-200 bg-amber-50/90 p-5 text-amber-950">
          <p className="flex items-center gap-2 font-bold">
            <AlertTriangle size={17} /> Privasi data murid
          </p>
          <p className="mt-2 text-sm">Apabila diaktifkan, gambar/fail yang diimbas (mengandungi nama & markah murid) dihantar ke Google Gemini melalui Firebase AI Logic. Pastikan sekolah membenarkan pemprosesan data murid oleh pihak ketiga (PDPA).</p>
          <p className="mt-2 text-sm">Jika dimatikan, sistem tetap membaca fail menggunakan OCR <b>dalam peranti</b> — tiada data murid dihantar keluar.</p>
        </div>
        <GlassCard className="p-4 text-sm text-ink-soft">
          <p className="font-semibold text-ink">Keperluan</p>
          <p className="mt-1">Aktifkan <b>Firebase AI Logic (Gemini Developer API)</b> dalam Firebase Console projek ini. Jika tidak tersedia, sistem kembali ke OCR biasa secara automatik tanpa ralat.</p>
        </GlassCard>
      </motion.div>
    </div>
  );
}
