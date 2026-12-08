import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const SIZES = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-3xl',
  xl: 'sm:max-w-5xl',
  full: 'sm:max-w-[min(1400px,96vw)]'
};

let openCount = 0;

/**
 * Dialog kaca: helaian bawah (bottom sheet) pada telefon, kad tengah pada skrin besar.
 */
export default function Modal({ open, onClose, title, subtitle, icon: Icon, size = 'md', children, footer, dismissable = true, className = '' }) {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    openCount += 1;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissable) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => {
      const el = panelRef.current?.querySelector('[data-autofocus], input, select, textarea, button:not([data-close])');
      el?.focus?.({ preventScroll: true });
    }, 60);
    return () => {
      openCount -= 1;
      if (openCount <= 0) {
        openCount = 0;
        document.body.style.overflow = '';
      }
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
    };
  }, [open, dismissable, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <motion.div className="absolute inset-0 bg-[#1c0d12]/55 backdrop-blur-[3px]" onClick={() => dismissable && onClose?.()} aria-hidden="true" />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            className={`glass-panel relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] sm:rounded-[1.75rem] ${SIZES[size] || SIZES.md} ${className}`}
            style={{ background: 'linear-gradient(150deg, rgba(255,248,248,0.93), rgba(250,236,238,0.9))' }}
            initial={{ y: 60, opacity: 0, scale: 0.98, filter: 'blur(10px)' }}
            animate={{ y: 0, opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ y: 40, opacity: 0, scale: 0.98, filter: 'blur(8px)' }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          >
            <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-wine-900/15 sm:hidden" aria-hidden="true" />
            {(title || dismissable) && (
              <div className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-3 sm:px-6 sm:pt-5">
                {Icon && (
                  <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-wine-500 to-wine-800 text-white shadow-wine">
                    <Icon size={19} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  {title && <h2 className="text-lg font-bold leading-tight text-ink sm:text-xl">{title}</h2>}
                  {subtitle && <p className="mt-0.5 text-sm text-ink-mute">{subtitle}</p>}
                </div>
                {dismissable && (
                  <button type="button" data-close onClick={onClose} className="btn btn-icon btn-outline shrink-0" aria-label="Tutup">
                    <X size={18} />
                  </button>
                )}
              </div>
            )}
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">{children}</div>
            {footer && <div className="pb-safe flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-wine-900/10 bg-white/40 px-5 py-3 sm:px-6">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/** Dialog pengesahan ringkas. */
export function ConfirmDialog({ open, onClose, onConfirm, title = 'Anda pasti?', message, confirmText = 'Ya, teruskan', danger = false, busy = false, children }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-wine'}`} onClick={onConfirm} disabled={busy} data-autofocus>
            {busy ? 'Sila tunggu…' : confirmText}
          </button>
        </>
      }
    >
      {message && <p className="text-sm text-ink-soft">{message}</p>}
      {children}
    </Modal>
  );
}
