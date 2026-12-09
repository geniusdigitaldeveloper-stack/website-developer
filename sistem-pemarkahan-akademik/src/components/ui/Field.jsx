import { forwardRef, useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Check, X } from 'lucide-react';
import { passwordStrength, passwordProblems } from '../../lib/auth.js';

export const TextField = forwardRef(function TextField({ label, hint, error, icon: Icon, className = '', inputClassName = '', dark = false, right, ...rest }, ref) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className={`label ${dark ? '!text-white/80' : ''}`}>
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && <Icon size={17} className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${dark ? 'text-white/60' : 'text-wine-700/60'}`} />}
        <input ref={ref} id={id} className={`field ${dark ? 'field-dark' : ''} ${Icon ? 'pl-10' : ''} ${right ? 'pr-12' : ''} ${error ? '!border-red-500' : ''} ${inputClassName}`} aria-invalid={!!error} {...rest} />
        {right && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{right}</div>}
      </div>
      {error ? <p className="mt-1 text-xs font-medium text-red-600">{error}</p> : hint ? <p className={`mt-1 text-xs ${dark ? 'text-white/60' : 'text-ink-mute'}`}>{hint}</p> : null}
    </div>
  );
});

/** Medan kata laluan dengan butang "mata" untuk tunjuk / sembunyi. */
export const PasswordField = forwardRef(function PasswordField({ label = 'Kata laluan', showStrength = false, dark = false, ...rest }, ref) {
  const [show, setShow] = useState(false);
  const value = rest.value ?? '';
  return (
    <div>
      <TextField
        ref={ref}
        label={label}
        dark={dark}
        type={show ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        right={
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className={`grid h-10 w-10 place-items-center rounded-full transition ${dark ? 'text-white/80 hover:bg-white/10' : 'text-wine-700 hover:bg-wine-100/70'}`}
            aria-label={show ? 'Sembunyikan kata laluan' : 'Tunjukkan kata laluan'}
            aria-pressed={show}
            title={show ? 'Sembunyikan kata laluan' : 'Tunjukkan kata laluan'}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={show ? 'off' : 'on'} initial={{ opacity: 0, scale: 0.6, rotate: -20 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.6, rotate: 20 }} transition={{ duration: 0.16 }}>
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </motion.span>
            </AnimatePresence>
          </button>
        }
        {...rest}
      />
      {showStrength && value && <StrengthMeter value={value} dark={dark} />}
    </div>
  );
});

const STRENGTH_LABEL = ['Sangat lemah', 'Lemah', 'Sederhana', 'Kuat', 'Sangat kuat'];
const STRENGTH_COLOR = ['#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#15803d'];

export function StrengthMeter({ value, dark = false }) {
  const s = passwordStrength(value);
  const problems = passwordProblems(value);
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <motion.span key={i} className="h-1.5 flex-1 rounded-full" initial={false} animate={{ backgroundColor: i < Math.max(1, s) ? STRENGTH_COLOR[s] : dark ? 'rgba(255,255,255,0.2)' : 'rgba(125,31,70,0.12)' }} />
        ))}
      </div>
      <div className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.7rem] ${dark ? 'text-white/75' : 'text-ink-mute'}`}>
        <span className="font-semibold" style={{ color: dark ? undefined : STRENGTH_COLOR[s] }}>
          {STRENGTH_LABEL[s]}
        </span>
        {['Sekurang-kurangnya 8 aksara', 'Mengandungi huruf', 'Mengandungi nombor'].map((rule) => {
          const ok = !problems.includes(rule);
          return (
            <span key={rule} className={`inline-flex items-center gap-1 ${ok ? (dark ? 'text-emerald-300' : 'text-emerald-700') : ''}`}>
              {ok ? <Check size={11} /> : <X size={11} />} {rule}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function SelectField({ label, children, className = '', hint, ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <select id={id} className="field" {...rest}>
        {children}
      </select>
      {hint && <p className="mt-1 text-xs text-ink-mute">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, className = '', ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <textarea id={id} className="field min-h-[6rem] resize-y" {...rest} />
    </div>
  );
}
