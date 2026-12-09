import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Mail, ArrowLeft, LogIn, LogOut, Lock } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { Alert } from './AuthPage.jsx';
import { TextField, PasswordField } from '../../components/ui/Field.jsx';
import { Spinner } from '../../components/ui/Misc.jsx';
import { loginWithEmail, authMessage, logout } from '../../lib/auth.js';
import { navigate } from '../../lib/router.js';
import { item } from '../../components/ui/motion.js';

/** Log masuk Panel Admin — guna e-mel & kata laluan admin SEDIA ADA dalam Firebase. */
export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      // Selepas berjaya, App memaparkan Panel Admin (atau "Akses ditolak" jika akaun bukan admin)
      await loginWithEmail(email, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(authMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthLayout heroTitle={<>Panel <span className="font-accent text-5xl font-normal">Admin.</span></>} heroText="Urus logo sistem, skim gred KPM (dikemas kini masa nyata ke semua guru), pemantau perubahan KPM dan akaun guru.">
      <motion.div variants={item}>
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-wine-500 to-wine-900 text-white shadow-wine">
          <ShieldCheck size={22} />
        </span>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Log masuk Admin</h2>
        <p className="mt-1 text-sm text-ink-mute">Gunakan e-mel & kata laluan admin yang sedia ada dalam Firebase projek Genius Digital.</p>
      </motion.div>
      <motion.form variants={item} onSubmit={submit} className="mt-6 space-y-3.5" noValidate>
        <TextField label="E-mel admin" icon={Mail} type="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField label="Kata laluan" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
        {error && <Alert>{error}</Alert>}
        <button type="submit" className="btn btn-dark w-full" disabled={busy || !email || !password}>
          {busy ? <Spinner size={16} /> : <LogIn size={16} />} Masuk Panel Admin
        </button>
      </motion.form>
      <motion.div variants={item} className="mt-6 text-center">
        <button type="button" onClick={() => navigate('/')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-mute hover:text-wine-700">
          <ArrowLeft size={14} /> Kembali ke log masuk guru
        </button>
      </motion.div>
    </AuthLayout>
  );
}

export function AccessDenied({ text = 'Halaman ini hanya untuk admin sistem.' }) {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="glass-card max-w-md rounded-3xl p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-100 text-red-700">
          <Lock size={24} />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">Akses ditolak</h2>
        <p className="mt-1 text-sm text-ink-mute">{text}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn btn-outline" onClick={() => navigate('/')}>
            <ArrowLeft size={15} /> Papan pemuka
          </button>
          <button
            type="button"
            className="btn btn-wine"
            onClick={async () => {
              await logout();
              navigate('/admin');
            }}
          >
            <LogOut size={15} /> Log masuk sebagai admin
          </button>
        </div>
      </div>
    </div>
  );
}

export function BlockedScreen() {
  return (
    <div className="relative z-10 grid min-h-[100dvh] place-items-center p-4">
      <div className="glass-panel max-w-md rounded-[2rem] p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-100 text-red-700">
          <Lock size={24} />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">Akaun dinyahaktifkan</h2>
        <p className="mt-1 text-sm text-ink-soft">Akaun guru ini telah dinyahaktifkan oleh admin sistem. Sila hubungi admin sekolah anda.</p>
        <button type="button" className="btn btn-dark mt-5" onClick={() => logout()}>
          <LogOut size={15} /> Log keluar
        </button>
      </div>
    </div>
  );
}
