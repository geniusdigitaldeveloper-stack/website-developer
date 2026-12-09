import { createContext, useContext, useMemo } from 'react';
import { LOCAL_UID } from '../lib/store.js';

// Tiada log masuk: aplikasi terus dibuka dari pautan. Data disimpan dalam peranti pengguna.
const AuthCtx = createContext(null);

const LOCAL_USER = { uid: LOCAL_UID, displayName: '', email: '' };

export function AuthProvider({ children }) {
  const value = useMemo(
    () => ({
      loading: false,
      user: LOCAL_USER,
      uid: LOCAL_UID,
      needsPassword: false,
      isAdmin: true,
      adminChecked: true,
      redirectError: '',
      clearRedirectError: () => {},
      profileError: '',
      refresh: async () => {},
      recheckAdmin: async () => true,
      tick: 0
    }),
    []
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth perlu AuthProvider');
  return ctx;
}
