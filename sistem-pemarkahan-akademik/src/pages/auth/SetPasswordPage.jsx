import { useState } from 'react';
import { motion } from 'framer-motion';
import { KeyRound, LogOut, ShieldCheck, CheckCircle2 } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { Alert } from './AuthPage.jsx';
import { PasswordField } from '../../components/ui/Field.jsx';
import { Avatar, Spinner } from '../../components/ui/Misc.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { createPasswordForCurrentUser, passwordProblems, authMessage, logout } from '../../lib/auth.js';
import { item } from '../../components/ui/motion.js';

/**
 * Selepas log masuk Google, guru WAJIB mencipta kata laluan + pengesahan
 * sebelum boleh menggunakan sistem (kata laluan dipautkan pada akaun yang sama).
 */
export default function SetPasswordPage() {
  const { user, refresh } = useAuth();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mismatch = confirm && confirm !== pw;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const probs = passwordProblems(pw);
    if (probs.length) return setError(`Kata laluan: ${probs.join(', ').toLowerCase()}.`);
    if (pw !== confirm) return setError('Pengesahan kata laluan tidak sepadan.');
    setBusy(true);
    try {
      await createPasswordForCurrentUser(pw);
      await refresh();
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout heroTitle={<>Satu langkah <span className="font-accent text-5xl font-normal">lagi.</span></>} heroText="Kata laluan membolehkan anda log masuk dengan e-mel juga — walaupun tanpa akaun Google pada peranti lain.">
      <motion.div variants={item} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3">
        <Avatar name={user?.displayName || user?.email} src={user?.photoURL || undefined} size={44} />
        <div className="min-w-0">
          <div className="truncate font-semibold text-ink">{user?.displayName || 'Akaun Google'}</div>
          <div className="truncate text-xs text-ink-mute">{user?.email}</div>
        </div>
        <span className="chip chip-up ml-auto">
          <CheckCircle2 size={12} /> Google
        </span>
      </motion.div>
      <motion.div variants={item} className="mt-5">
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
          <KeyRound size={22} className="text-wine-700" /> Cipta kata laluan
        </h2>
        <p className="mt-1 text-sm text-ink-mute">Wajib sebelum meneruskan. Gunakan sekurang-kurangnya 8 aksara dengan huruf dan nombor.</p>
      </motion.div>
      <motion.form variants={item} onSubmit={submit} className="mt-5 space-y-3.5" noValidate>
        <input type="email" autoComplete="username" value={user?.email || ''} readOnly hidden />
        <PasswordField label="Kata laluan baharu" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" showStrength placeholder="••••••••" />
        <PasswordField label="Sahkan kata laluan" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="Taip semula kata laluan" error={mismatch ? 'Kata laluan tidak sepadan' : undefined} />
        {confirm && !mismatch && (
          <p className="flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 size={12} /> Kata laluan sepadan
          </p>
        )}
        {error && <Alert>{error}</Alert>}
        <button type="submit" className="btn btn-dark w-full" disabled={busy}>
          {busy ? <Spinner size={16} /> : <ShieldCheck size={16} />} Simpan & teruskan
        </button>
      </motion.form>
      <motion.div variants={item} className="mt-5 text-center">
        <button type="button" onClick={() => logout()} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-mute hover:text-wine-700">
          <LogOut size={14} /> Log keluar / guna akaun lain
        </button>
      </motion.div>
    </AuthLayout>
  );
}
