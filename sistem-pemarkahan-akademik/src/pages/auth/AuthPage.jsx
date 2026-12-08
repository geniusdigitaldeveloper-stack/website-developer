import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, User, LogIn, UserPlus, ShieldCheck, AlertTriangle, CheckCircle2, KeyRound } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { TextField, PasswordField } from '../../components/ui/Field.jsx';
import { Segmented, Spinner } from '../../components/ui/Misc.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { loginWithEmail, registerWithEmail, loginWithGoogle, resetPassword, authMessage, passwordProblems } from '../../lib/auth.js';
import { navigate } from '../../lib/router.js';
import { item } from '../../components/ui/motion.js';

export function GoogleIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function Alert({ tone = 'error', children }) {
  const cls = tone === 'error' ? 'bg-red-50/90 text-red-800 border-red-200' : tone === 'ok' ? 'bg-emerald-50/90 text-emerald-800 border-emerald-200' : 'bg-amber-50/90 text-amber-900 border-amber-200';
  const Icon = tone === 'ok' ? CheckCircle2 : AlertTriangle;
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className={`flex items-start gap-2 rounded-2xl border px-3 py-2.5 text-sm ${cls}`} role="alert">
      <Icon size={16} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </motion.div>
  );
}

export default function AuthPage() {
  const { redirectError, clearRedirectError } = useAuth();
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [resetOpen, setResetOpen] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const confirmMismatch = mode === 'register' && form.confirm && form.confirm !== form.password;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    clearRedirectError();
    if (mode === 'register') {
      if (form.name.trim().length < 2) return setError('Sila isi nama penuh anda.');
      const probs = passwordProblems(form.password);
      if (probs.length) return setError(`Kata laluan: ${probs.join(', ').toLowerCase()}.`);
      if (form.password !== form.confirm) return setError('Pengesahan kata laluan tidak sepadan.');
    }
    setBusy('email');
    try {
      if (mode === 'login') await loginWithEmail(form.email, form.password);
      else await registerWithEmail({ name: form.name, email: form.email, password: form.password });
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy('');
    }
  };

  const google = async () => {
    setError('');
    clearRedirectError();
    setBusy('google');
    try {
      await loginWithGoogle();
    } catch (err) {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') setError(authMessage(err));
    } finally {
      setBusy('');
    }
  };

  return (
    <AuthLayout heroText="Untuk guru Sekolah Rendah & Sekolah Menengah. Peperiksaan dan Tahap Penguasaan (TP) dianalisis secara berasingan.">
      <motion.div variants={item}>
        <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{mode === 'login' ? 'Selamat kembali, Cikgu' : 'Daftar akaun guru'}</h2>
        <p className="mt-1 text-sm text-ink-mute">{mode === 'login' ? 'Log masuk untuk mengurus kelas, markah & laporan murid.' : 'Percuma. Data anda hanya boleh diakses oleh anda.'}</p>
      </motion.div>
      <motion.div variants={item} className="mt-5">
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError('');
          }}
          options={[
            { value: 'login', label: 'Log Masuk', icon: LogIn },
            { value: 'register', label: 'Daftar', icon: UserPlus }
          ]}
        />
      </motion.div>

      <motion.form variants={item} onSubmit={submit} className="mt-5 space-y-3.5" noValidate>
        <AnimatePresence initial={false}>
          {mode === 'register' && (
            <motion.div key="name" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <TextField label="Nama penuh" icon={User} value={form.name} onChange={set('name')} autoComplete="name" placeholder="cth. Nur Aisyah binti Ahmad" />
            </motion.div>
          )}
        </AnimatePresence>
        <TextField label="E-mel" icon={Mail} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={form.email} onChange={set('email')} placeholder="nama@contoh.com" />
        <PasswordField label="Kata laluan" value={form.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} showStrength={mode === 'register'} placeholder="••••••••" />
        <AnimatePresence initial={false}>
          {mode === 'register' && (
            <motion.div key="confirm" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <PasswordField label="Sahkan kata laluan" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" placeholder="Taip semula kata laluan" error={confirmMismatch ? 'Kata laluan tidak sepadan' : undefined} />
              {form.confirm && !confirmMismatch && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-700"><CheckCircle2 size={12} /> Kata laluan sepadan</p>}
            </motion.div>
          )}
        </AnimatePresence>
        {mode === 'login' && (
          <div className="flex justify-end">
            <button type="button" className="text-xs font-semibold text-wine-700 hover:underline" onClick={() => setResetOpen(true)}>
              Lupa kata laluan?
            </button>
          </div>
        )}
        {(error || redirectError) && <Alert>{error || redirectError}</Alert>}
        <button type="submit" className="btn btn-dark w-full" disabled={!!busy}>
          {busy === 'email' ? <Spinner size={16} /> : mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
          {mode === 'login' ? 'Log Masuk' : 'Daftar Akaun'}
        </button>
      </motion.form>

      <motion.div variants={item} className="my-4 flex items-center gap-3 text-xs text-ink-mute">
        <span className="h-px flex-1 bg-wine-900/15" /> atau <span className="h-px flex-1 bg-wine-900/15" />
      </motion.div>
      <motion.button variants={item} type="button" onClick={google} className="btn btn-light w-full" disabled={!!busy}>
        {busy === 'google' ? <Spinner size={16} /> : <GoogleIcon />}
        {mode === 'login' ? 'Log masuk dengan Google' : 'Daftar dengan Google'}
      </motion.button>
      <motion.p variants={item} className="mt-2 text-center text-[0.72rem] text-ink-mute">
        Pilih akaun Google dalam peranti anda — kemudian anda perlu mencipta kata laluan untuk akaun ini.
      </motion.p>
      <motion.div variants={item} className="mt-6 flex items-center justify-center">
        <button type="button" onClick={() => navigate('/admin')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-mute hover:text-wine-700">
          <ShieldCheck size={14} /> Panel Admin
        </button>
      </motion.div>
      <ResetModal open={resetOpen} onClose={() => setResetOpen(false)} initialEmail={form.email} />
    </AuthLayout>
  );
}

export function ResetModal({ open, onClose, initialEmail = '' }) {
  const [email, setEmail] = useState(initialEmail);
  const [state, setState] = useState({ busy: false, msg: '', ok: false });
  useEffect(() => {
    if (open) {
      setEmail(initialEmail);
      setState({ busy: false, msg: '', ok: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const send = async (e) => {
    e.preventDefault();
    setState({ busy: true, msg: '', ok: false });
    try {
      await resetPassword(email);
      setState({ busy: false, ok: true, msg: 'Pautan tetapan semula telah dihantar (jika e-mel berdaftar). Semak peti masuk & folder spam.' });
    } catch (err) {
      setState({ busy: false, ok: false, msg: authMessage(err) });
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Tetapkan semula kata laluan" subtitle="Kami akan menghantar pautan ke e-mel anda." icon={KeyRound} size="sm">
      <form onSubmit={send} className="space-y-3">
        <TextField label="E-mel" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        {state.msg && <Alert tone={state.ok ? 'ok' : 'error'}>{state.msg}</Alert>}
        <button type="submit" className="btn btn-wine w-full" disabled={state.busy || !email.trim()}>
          {state.busy ? <Spinner size={16} /> : <Mail size={16} />} Hantar pautan
        </button>
      </form>
    </Modal>
  );
}
