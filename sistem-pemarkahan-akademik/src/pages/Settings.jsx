import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { User, School, KeyRound, Save, ImagePlus, Trash2, LogOut, ShieldCheck, BadgeCheck, Smartphone, Download, BookOpen } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard.jsx';
import { TextField, PasswordField } from '../components/ui/Field.jsx';
import { SectionTitle, Spinner, Segmented } from '../components/ui/Misc.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';
import { updateTeacher } from '../lib/store.js';
import { changePassword, passwordProblems, authMessage, logout, hasPasswordProvider } from '../lib/auth.js';
import { resizeImageFile } from '../lib/image.js';
import { describeScheme } from '../lib/kpm.js';
import { navigate } from '../lib/router.js';
import { stagger } from '../components/ui/motion.js';

let deferredPrompt = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });
}

export default function Settings() {
  const { uid, user, isAdmin } = useAuth();
  const { teacher, grading, gradingSource } = useData();
  const toast = useToast();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ name: '', schoolName: '', phone: '' });
  const [busy, setBusy] = useState('');
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [schemeTab, setSchemeTab] = useState('uasa');
  const [canInstall, setCanInstall] = useState(!!deferredPrompt);

  useEffect(() => {
    if (teacher) setForm({ name: teacher.name || '', schoolName: teacher.schoolName || '', phone: teacher.phone || '' });
  }, [teacher?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const on = (e) => {
      e.preventDefault();
      deferredPrompt = e;
      setCanInstall(true);
    };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy('profile');
    try {
      toast.saved(await updateTeacher(uid, { name: form.name.trim(), schoolName: form.schoolName.trim(), phone: form.phone.trim() }), 'Profil disimpan');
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
      const url = await resizeImageFile(f, 320, 90000);
      toast.saved(await updateTeacher(uid, { schoolLogo: url }), 'Logo sekolah dikemas kini');
    } catch (err) {
      toast.error(err?.message || 'Gagal memuat naik logo.');
    } finally {
      setBusy('');
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    const probs = passwordProblems(pw.next);
    if (probs.length) return setPwError(`Kata laluan baharu: ${probs.join(', ').toLowerCase()}.`);
    if (pw.next !== pw.confirm) return setPwError('Pengesahan kata laluan tidak sepadan.');
    setBusy('pw');
    try {
      await changePassword(pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      toast.success('Kata laluan ditukar');
    } catch (err) {
      setPwError(authMessage(err));
    } finally {
      setBusy('');
    }
  };

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => {});
    deferredPrompt = null;
    setCanInstall(false);
  };

  const scheme = grading.schemes[schemeTab];

  return (
    <motion.div variants={stagger(0.07)} initial="initial" animate="animate" className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink sm:text-2xl">Tetapan</h2>
        <p className="text-sm text-ink-mute">{user?.email}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <GlassCard className="p-4 sm:p-5">
          <SectionTitle title={<span className="inline-flex items-center gap-2"><User size={17} className="text-wine-700" />Profil guru & sekolah</span>} subtitle="Semua medan boleh diedit bila-bila masa. Tidak wajib." />
          <form onSubmit={saveProfile} className="space-y-3">
            <TextField label="Nama guru" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextField label="Nama sekolah" icon={School} value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} placeholder="cth. SMK Seri Indah" />
            <TextField label="No. telefon (pilihan)" type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <div>
              <span className="label">Logo sekolah (pilihan — untuk laporan)</span>
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border border-white/70 bg-white/70">{teacher?.schoolLogo ? <img src={teacher.schoolLogo} alt="Logo sekolah" className="h-full w-full object-contain p-1" /> : <School size={22} className="text-ink-mute" />}</span>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => fileRef.current?.click()} disabled={busy === 'logo'}>
                  {busy === 'logo' ? <Spinner size={14} /> : <ImagePlus size={14} />} Muat naik
                </button>
                {teacher?.schoolLogo && (
                  <button type="button" className="btn btn-sm btn-outline text-red-700" onClick={async () => toast.saved(await updateTeacher(uid, { schoolLogo: '' }), 'Logo dibuang')}>
                    <Trash2 size={14} /> Buang
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={onLogo} />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="btn btn-wine" disabled={busy === 'profile'}>
                {busy === 'profile' ? <Spinner size={16} /> : <Save size={16} />} Simpan profil
              </button>
            </div>
          </form>
        </GlassCard>

        <GlassCard className="p-4 sm:p-5">
          <SectionTitle title={<span className="inline-flex items-center gap-2"><KeyRound size={17} className="text-wine-700" />Keselamatan</span>} subtitle={hasPasswordProvider(user) ? 'Tukar kata laluan akaun anda.' : 'Akaun ini belum mempunyai kata laluan.'} />
          <form onSubmit={savePassword} className="space-y-3">
            <input type="email" autoComplete="username" value={user?.email || ''} readOnly hidden />
            <PasswordField label="Kata laluan semasa" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
            <PasswordField label="Kata laluan baharu" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" showStrength />
            <PasswordField label="Sahkan kata laluan baharu" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" error={pw.confirm && pw.confirm !== pw.next ? 'Tidak sepadan' : undefined} />
            {pwError && <p className="rounded-xl bg-red-50/90 px-3 py-2 text-sm text-red-800">{pwError}</p>}
            <div className="flex justify-end">
              <button type="submit" className="btn btn-dark" disabled={busy === 'pw' || !pw.current || !pw.next}>
                {busy === 'pw' ? <Spinner size={16} /> : <KeyRound size={16} />} Tukar kata laluan
              </button>
            </div>
          </form>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-wine-900/10 pt-4">
            {isAdmin && (
              <button type="button" className="btn btn-sm btn-wine" onClick={() => navigate('/admin')}>
                <ShieldCheck size={14} /> Panel Admin
              </button>
            )}
            {canInstall && (
              <button type="button" className="btn btn-sm btn-outline" onClick={install}>
                <Download size={14} /> Pasang aplikasi
              </button>
            )}
            <button type="button" className="btn btn-sm btn-outline text-red-700" onClick={() => logout()}>
              <LogOut size={14} /> Log keluar
            </button>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-xs text-ink-mute">
            <Smartphone size={13} className="mt-0.5 shrink-0" /> Boleh dipasang pada telefon, tablet & komputer (Tambah ke Skrin Utama). Data boleh dilihat & diedit tanpa internet dan disegerak semula secara automatik.
          </p>
        </GlassCard>
      </div>

      <GlassCard className="p-4 sm:p-5">
        <SectionTitle
          title={<span className="inline-flex items-center gap-2"><BookOpen size={17} className="text-wine-700" />Skim pemarkahan KPM aktif</span>}
          subtitle={`Versi ${grading.version} · berkuat kuasa ${grading.effectiveDate || '–'} · disemak ${grading.reviewedAt || '–'} · ${gradingSource === 'firestore' ? 'dikemas kini masa nyata oleh admin' : 'salinan lalai'}`}
          right={<span className="chip chip-up"><BadgeCheck size={12} /> Masa nyata</span>}
        />
        {grading.note && <p className="mb-3 rounded-2xl bg-white/55 p-3 text-sm text-ink-soft">{grading.note}</p>}
        <Segmented value={schemeTab} onChange={setSchemeTab} size="sm" options={[...Object.values(grading.schemes).map((s) => ({ value: s.id, label: s.short || s.name })), { value: 'tp', label: 'Tahap Penguasaan' }]} />
        <div className="mt-3">
          {schemeTab === 'tp' ? (
            <div className="scroll-thin overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>TP</th>
                    <th>Tafsiran</th>
                    <th>Deskriptor umum</th>
                  </tr>
                </thead>
                <tbody>
                  {grading.tp.levels.map((l) => (
                    <tr key={l.tp}>
                      <td className="font-bold">TP{l.tp}</td>
                      <td className="whitespace-nowrap font-semibold">{l.title}</td>
                      <td className="text-sm text-ink-soft">{l.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-ink-mute">Tahap minimum: TP{grading.tp.minimum}. Peratus TP = purata TP ÷ 6 × 100 — dilaporkan berasingan daripada peratus peperiksaan.</p>
            </div>
          ) : scheme ? (
            <div className="scroll-thin overflow-x-auto">
              <p className="mb-2 text-xs text-ink-mute">
                {scheme.appliesTo} · {scheme.source} · {describeScheme(scheme)}
              </p>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Gred</th>
                    <th>Julat markah</th>
                    <th>Tafsiran</th>
                    <th>{scheme.id === 'spm' ? 'Nilai gred (GP)' : 'Mata'}</th>
                  </tr>
                </thead>
                <tbody>
                  {scheme.bands.map((b) => (
                    <tr key={b.grade}>
                      <td className="font-extrabold">{b.grade}</td>
                      <td className="tabular-nums">
                        {b.min} – {b.max}
                      </td>
                      <td>{b.label}</td>
                      <td className="tabular-nums">{b.point}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-ink-mute">Markah dibundarkan ke nombor bulat terdekat sebelum gred ditentukan. {scheme.hasPass ? `Lulus: ${scheme.passMin} ke atas.` : 'Tiada konsep lulus/gagal.'}</p>
            </div>
          ) : null}
        </div>
      </GlassCard>
    </motion.div>
  );
}
