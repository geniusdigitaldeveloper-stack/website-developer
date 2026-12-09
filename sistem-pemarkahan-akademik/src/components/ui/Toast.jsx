import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, XCircle, CloudOff } from 'lucide-react';

const ToastCtx = createContext(null);

const ICONS = { success: CheckCircle2, error: XCircle, warn: AlertTriangle, info: Info, offline: CloudOff };
const TONES = {
  success: 'text-emerald-300',
  error: 'text-red-300',
  warn: 'text-amber-300',
  info: 'text-sky-300',
  offline: 'text-amber-300'
};

export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const seq = useRef(0);
  const dismiss = useCallback((id) => setList((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (type, message, opts = {}) => {
      const id = ++seq.current;
      setList((l) => [...l.slice(-3), { id, type, message, title: opts.title }]);
      setTimeout(() => dismiss(id), opts.duration ?? (type === 'error' ? 6500 : 3800));
      return id;
    },
    [dismiss]
  );
  const api = useMemo(
    () => ({
      success: (m, o) => push('success', m, o),
      error: (m, o) => push('error', m, o),
      warn: (m, o) => push('warn', m, o),
      info: (m, o) => push('info', m, o),
      /** Papar status simpanan: 'ok' | 'offline' */
      saved: (status, m = 'Disimpan') => (status === 'offline' ? push('offline', 'Disimpan dalam peranti — akan disegerak apabila talian pulih.') : push('success', m)),
      dismiss
    }),
    [push, dismiss]
  );
  return (
    <ToastCtx.Provider value={api}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+5.5rem)] lg:bottom-auto lg:right-4 lg:top-4 lg:items-end lg:pb-0" aria-live="polite">
          <AnimatePresence initial={false}>
            {list.map((t) => {
              const Icon = ICONS[t.type] || Info;
              return (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 24, scale: 0.95, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: 10, scale: 0.96, filter: 'blur(6px)' }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                  className="glass-dark pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-2xl"
                  role={t.type === 'error' ? 'alert' : 'status'}
                  onClick={() => dismiss(t.id)}
                >
                  <Icon size={18} className={`mt-0.5 shrink-0 ${TONES[t.type] || ''}`} />
                  <div className="min-w-0">
                    {t.title && <div className="font-semibold">{t.title}</div>}
                    <div className="leading-snug text-white/90">{t.message}</div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>,
        document.body
      )}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast perlu ToastProvider');
  return ctx;
}
