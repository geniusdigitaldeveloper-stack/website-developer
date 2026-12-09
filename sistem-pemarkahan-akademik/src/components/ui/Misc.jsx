import { motion, AnimatePresence } from 'framer-motion';
import { useId } from 'react';
import { Loader2, ArrowUpRight, ArrowDownRight, Minus, BellRing, X } from 'lucide-react';
import { fmtSigned } from '../../lib/text.js';

export function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} aria-label="Memuatkan" />;
}

export function FullScreenLoader({ text = 'Memuatkan…' }) {
  return (
    <div className="relative z-10 grid min-h-[100dvh] place-items-center text-white">
      <div className="flex flex-col items-center gap-3">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 backdrop-blur">
          <Spinner size={26} />
        </span>
        <p className="text-sm text-white/80">{text}</p>
      </div>
    </div>
  );
}

/** Inisial nama untuk avatar. */
export function initials(name = '') {
  const parts = String(name)
    .replace(/\b(bin|binti|bt|a\/l|a\/p)\b/gi, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

const AVATAR_BG = ['from-wine-300 to-wine-500', 'from-rose-200 to-rose-400', 'from-amber-200 to-orange-300', 'from-sky-200 to-indigo-300', 'from-emerald-200 to-teal-300', 'from-fuchsia-200 to-pink-400'];

export function Avatar({ name, size = 36, className = '', src }) {
  const idx = [...String(name || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length;
  // rem (bukan px): avatar membesar bersama fon akar di TV / skrin besar
  const dim = `${size / 16}rem`;
  if (src) return <img src={src} alt="" className={`shrink-0 rounded-full object-cover ${className}`} style={{ width: dim, height: dim }} />;
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br ${AVATAR_BG[idx]} font-bold text-wine-950 ${className}`} style={{ width: dim, height: dim, fontSize: `${(size * 0.36) / 16}rem` }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

// Warna gred: rampa ordinal satu rona (wain), gelap = lebih baik; teks sentiasa boleh dibaca
const GRADE_STYLE = {
  top: 'bg-emerald-600 text-white',
  good: 'bg-emerald-100 text-emerald-800',
  mid: 'bg-amber-100 text-amber-800',
  low: 'bg-orange-100 text-orange-800',
  weak: 'bg-red-100 text-red-700'
};

export function gradeTone(grade, scheme) {
  if (!grade || !scheme) return 'mid';
  const idx = scheme.bands.findIndex((b) => b.grade === grade);
  const n = scheme.bands.length;
  if (idx < 0) return 'mid';
  const r = idx / (n - 1);
  if (r === 0) return 'top';
  if (r <= 0.3) return 'good';
  if (r <= 0.55) return 'mid';
  if (r < 0.8) return 'low';
  return 'weak';
}

export function GradeBadge({ grade, scheme, className = '' }) {
  if (!grade) return <span className="text-ink-mute">–</span>;
  return <span className={`inline-grid min-w-[2.1rem] place-items-center rounded-lg px-1.5 py-0.5 text-xs font-extrabold ${GRADE_STYLE[gradeTone(grade, scheme)]} ${className}`}>{grade}</span>;
}

const TP_STYLE = ['', 'bg-red-100 text-red-700', 'bg-orange-100 text-orange-800', 'bg-amber-100 text-amber-800', 'bg-lime-100 text-lime-800', 'bg-emerald-100 text-emerald-800', 'bg-emerald-600 text-white'];

export function TPBadge({ tp, className = '' }) {
  if (tp === null || tp === undefined) return <span className="text-ink-mute">–</span>;
  const t = Math.round(Math.max(1, Math.min(6, tp)));
  const label = Number.isInteger(tp) ? `TP${tp}` : `TP${tp.toFixed(1)}`;
  return <span className={`inline-grid min-w-[2.6rem] place-items-center rounded-lg px-1.5 py-0.5 text-xs font-extrabold ${TP_STYLE[t]} ${className}`}>{label}</span>;
}

export function TrendChip({ delta, trend, suffix = '', light = false, words = true }) {
  const t = trend || (delta > 0 ? 'naik' : delta < 0 ? 'turun' : 'kekal');
  if (t === 'tiada' || delta === null || delta === undefined) return <span className={`chip ${light ? 'chip-white' : 'chip-flat'}`}>–</span>;
  const Icon = t === 'naik' ? ArrowUpRight : t === 'turun' ? ArrowDownRight : Minus;
  const cls = light ? 'chip-white' : t === 'naik' ? 'chip-up' : t === 'turun' ? 'chip-down' : 'chip-flat';
  const word = t === 'naik' ? 'Naik' : t === 'turun' ? 'Menurun' : 'Kekal';
  return (
    <span className={`chip ${cls}`}>
      <Icon size={12} strokeWidth={2.6} />
      {words && <span>{word}</span>}
      <span className="tabular-nums">
        {fmtSigned(delta)}
        {suffix}
      </span>
    </span>
  );
}

/** Kawalan segmen dengan "pil" beranimasi (layoutId) seperti menu dalam video. */
export function Segmented({ value, onChange, options, size = 'md', dark = false, className = '' }) {
  const id = useId();
  return (
    <div className={`inline-flex max-w-full overflow-x-auto no-scrollbar rounded-full p-1 ${dark ? 'bg-white/10' : 'bg-white/45 border border-white/60'} ${className}`} role="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`relative whitespace-nowrap rounded-full font-semibold transition-colors ${size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'} ${active ? (dark ? 'text-wine-900' : 'text-white') : dark ? 'text-white/80 hover:text-white' : 'text-ink-soft hover:text-ink'}`}
          >
            {active && <motion.span layoutId={`seg-${id}`} className={`absolute inset-0 rounded-full ${dark ? 'bg-white' : 'bg-ink'}`} transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {o.icon ? <o.icon size={size === 'sm' ? 13 : 15} /> : null}
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center px-4 py-10 text-center ${className}`}>
      {Icon && (
        <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="grid h-16 w-16 place-items-center rounded-3xl bg-white/60 text-wine-700 shadow-glass">
          <Icon size={28} />
        </motion.span>
      )}
      <h3 className="mt-4 text-base font-bold text-ink">{title}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-ink-mute">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Peringatan lembut (boleh ditutup / dilangkau) — cth. "Isi nama sekolah". */
export function Reminder({ show = true, title, text, action, onDismiss, tone = 'wine' }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={{ opacity: 0, height: 0, filter: 'blur(6px)' }}
          animate={{ opacity: 1, height: 'auto', filter: 'blur(0px)' }}
          exit={{ opacity: 0, height: 0, filter: 'blur(6px)' }}
          className="overflow-hidden"
        >
          <div className={`mb-4 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm ${tone === 'amber' ? 'border border-amber-300/70 bg-amber-50/85 text-amber-900' : 'glass-card text-ink'}`} role="status">
            <motion.span animate={{ rotate: [0, -12, 12, -8, 8, 0] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 4 }} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${tone === 'amber' ? 'bg-amber-200/70 text-amber-800' : 'bg-wine-100 text-wine-700'}`}>
              <BellRing size={17} />
            </motion.span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{title}</div>
              {text && <div className="text-xs opacity-80">{text}</div>}
            </div>
            {action}
            {onDismiss && (
              <button type="button" onClick={onDismiss} className="btn btn-sm btn-outline" aria-label="Langkau peringatan">
                <X size={14} /> Langkau
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SectionTitle({ title, subtitle, right, light = false, className = '' }) {
  return (
    <div className={`mb-3 flex flex-wrap items-end justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 className={`text-base font-bold sm:text-lg ${light ? 'text-white' : 'text-ink'}`}>{title}</h2>
        {subtitle && <p className={`text-xs sm:text-sm ${light ? 'text-white/75' : 'text-ink-mute'}`}>{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

/** Kotak semak gaya kaca. */
export function Check({ checked, onChange, label, className = '', indeterminate = false }) {
  return (
    <label className={`inline-flex cursor-pointer select-none items-center gap-2 ${className}`}>
      <input
        type="checkbox"
        className="peer sr-only"
        checked={!!checked}
        ref={(el) => {
          if (el) el.indeterminate = indeterminate && !checked;
        }}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition peer-focus-visible:ring-2 peer-focus-visible:ring-wine-300 ${checked || indeterminate ? 'border-wine-700 bg-wine-700 text-white' : 'border-wine-900/25 bg-white/80'}`}>
        {checked ? (
          <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
            <path d="M2 6.5 4.8 9 10 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : indeterminate ? (
          <span className="h-0.5 w-2.5 rounded bg-white" />
        ) : null}
      </span>
      {label && <span className="text-sm">{label}</span>}
    </label>
  );
}
