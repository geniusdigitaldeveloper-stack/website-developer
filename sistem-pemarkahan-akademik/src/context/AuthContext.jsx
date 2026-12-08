import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase.js';
import { ensureTeacherProfile, hasPasswordProvider, checkIsAdmin, completeRedirect, authMessage } from '../lib/auth.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = sedang memuat
  const [tick, setTick] = useState(0); // paksa kiraan semula selepas pautan kata laluan
  const [admin, setAdmin] = useState({ checked: false, isAdmin: false });
  const [redirectError, setRedirectError] = useState('');
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    completeRedirect().catch((e) => setRedirectError(authMessage(e)));
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u || null);
      setAdmin({ checked: !u, isAdmin: false });
      setProfileError('');
      if (u) {
        ensureTeacherProfile(u).catch((e) => setProfileError(authMessage(e)));
        checkIsAdmin().then((ok) => setAdmin({ checked: true, isAdmin: ok }));
      }
    });
    return unsub;
  }, []);

  const refresh = useCallback(async () => {
    try {
      await auth.currentUser?.reload();
    } catch {
      /* luar talian */
    }
    setUser(auth.currentUser || null);
    setTick((t) => t + 1);
  }, []);

  const recheckAdmin = useCallback(async () => {
    const ok = await checkIsAdmin();
    setAdmin({ checked: true, isAdmin: ok });
    return ok;
  }, []);

  const value = useMemo(() => {
    const u = user ? auth.currentUser || user : user;
    return {
      loading: user === undefined,
      user: u,
      uid: u?.uid || null,
      needsPassword: !!u && !hasPasswordProvider(u),
      isAdmin: admin.isAdmin,
      adminChecked: admin.checked,
      redirectError,
      clearRedirectError: () => setRedirectError(''),
      profileError,
      refresh,
      recheckAdmin,
      tick
    };
  }, [user, admin, redirectError, profileError, refresh, recheckAdmin, tick]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth perlu AuthProvider');
  return ctx;
}
