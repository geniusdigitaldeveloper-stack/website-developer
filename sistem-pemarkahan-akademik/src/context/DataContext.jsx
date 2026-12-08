import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { watchSetting, watchTeacher, watchClasses, watchStudents } from '../lib/store.js';
import { DEFAULT_GRADING, normalizeGrading } from '../lib/kpm.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from '../components/ui/Toast.jsx';

const DataCtx = createContext(null);

export const DEFAULT_APP = {
  appName: 'Sistem Pemarkahan Akademik',
  tagline: 'Projek Genius Digital',
  logo: ''
};

function errText(e) {
  if (e?.code === 'permission-denied') return 'Akses data ditolak oleh peraturan Firestore. Hubungi admin.';
  if (e?.code === 'unavailable') return 'Pelayan tidak dapat dicapai — memaparkan data tersimpan dalam peranti.';
  return e?.message || 'Ralat memuat data.';
}

export function DataProvider({ children }) {
  const { uid } = useAuth();
  const toast = useToast();
  const [appSettings, setAppSettings] = useState(null);
  const [gradingRaw, setGradingRaw] = useState(null);
  const [gradingLoaded, setGradingLoaded] = useState(false);
  const [ai, setAi] = useState(null);
  const [watch, setWatch] = useState(null);
  const [teacher, setTeacher] = useState(null);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loaded, setLoaded] = useState({ teacher: false, classes: false, students: false });
  const [sync, setSync] = useState({ pending: false, fromCache: false });
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  const [error, setError] = useState('');
  const lastVersion = useRef(null);

  // Tetapan awam aplikasi (logo/nama) — dibaca walaupun belum log masuk
  useEffect(() => watchSetting('app', (d) => setAppSettings(d), () => setAppSettings(null)), []);

  // Skim gred KPM aktif — MASA NYATA: perubahan admin terus dikira semula pada semua peranti
  useEffect(() => {
    if (!uid) return undefined;
    const u1 = watchSetting(
      'grading',
      (g) => {
        setGradingRaw(g);
        setGradingLoaded(true);
        const v = g ? `${g.version || ''}|${g.reviewedAt || ''}|${g.updatedAt?.seconds || ''}` : 'default';
        if (lastVersion.current && lastVersion.current !== v && g) {
          toast.info(`Skim pemarkahan dikemas kini ke versi ${g.version || 'baharu'} — semua gred dikira semula secara automatik.`, { title: 'Kemas kini KPM', duration: 7000 });
        }
        lastVersion.current = v;
      },
      () => setGradingLoaded(true)
    );
    const u2 = watchSetting('ai', setAi, () => setAi(null));
    const u3 = watchSetting('watch', setWatch, () => setWatch(null));
    return () => {
      u1();
      u2();
      u3();
    };
  }, [uid, toast]);

  // Data guru (kelas & murid) — langganan masa nyata
  useEffect(() => {
    setTeacher(null);
    setClasses([]);
    setStudents([]);
    setLoaded({ teacher: false, classes: false, students: false });
    setError('');
    if (!uid) return undefined;
    const onErr = (e) => {
      setError(errText(e));
      setLoaded((l) => ({ ...l, teacher: true, classes: true, students: true }));
    };
    const u1 = watchTeacher(
      uid,
      (t) => {
        setTeacher(t);
        setLoaded((l) => ({ ...l, teacher: true }));
      },
      onErr
    );
    const u2 = watchClasses(
      uid,
      (list) => {
        setClasses(list);
        setLoaded((l) => ({ ...l, classes: true }));
      },
      onErr
    );
    const u3 = watchStudents(
      uid,
      (list, meta) => {
        setStudents(list);
        setSync(meta);
        setLoaded((l) => ({ ...l, students: true }));
      },
      onErr
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [uid]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const grading = useMemo(() => normalizeGrading(gradingRaw || DEFAULT_GRADING), [gradingRaw]);

  const value = useMemo(() => {
    const classById = Object.fromEntries(classes.map((c) => [c.id, c]));
    const app = { ...DEFAULT_APP, ...(appSettings || {}) };
    if (!app.appName) app.appName = DEFAULT_APP.appName;
    return {
      app,
      appRaw: appSettings,
      grading,
      gradingSource: gradingRaw ? 'firestore' : 'default',
      gradingLoaded,
      ai: ai || { enabled: false },
      watch,
      teacher,
      classes,
      classById,
      students,
      loaded,
      ready: loaded.teacher && loaded.classes && loaded.students,
      sync,
      online,
      error
    };
  }, [appSettings, grading, gradingRaw, gradingLoaded, ai, watch, teacher, classes, students, loaded, sync, online, error]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error('useData perlu DataProvider');
  return ctx;
}

/** Pilihan kecil yang disimpan dalam peranti (cth. peringatan yang dilangkau). */
export function usePref(key, initial) {
  const { uid } = useAuth();
  const k = `spa:${uid || 'anon'}:${key}`;
  const [val, setVal] = useState(() => {
    try {
      const raw = localStorage.getItem(k);
      return raw === null ? initial : JSON.parse(raw);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      const raw = localStorage.getItem(k);
      setVal(raw === null ? initial : JSON.parse(raw));
    } catch {
      setVal(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  const set = (v) => {
    setVal((prev) => {
      const next = typeof v === 'function' ? v(prev) : v;
      try {
        localStorage.setItem(k, JSON.stringify(next));
      } catch {
        /* storan penuh / peribadi */
      }
      return next;
    });
  };
  return [val, set];
}
