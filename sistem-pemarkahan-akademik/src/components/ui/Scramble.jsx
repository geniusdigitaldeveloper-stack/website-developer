import { useEffect, useRef, useState } from 'react';

const DIGITS = '0123456789';

/**
 * Nombor "berputar" (digit scramble) seperti kad statistik dalam video:
 * digit bertukar rawak dan menetap dari kiri ke kanan.
 */
export default function Scramble({ value, duration = 1100, className = '' }) {
  const target = value === null || value === undefined ? '–' : String(value);
  const [text, setText] = useState(() => target.replace(/\d/g, '0'));
  const raf = useRef(0);
  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setText(target);
      return undefined;
    }
    const start = performance.now();
    const chars = target.split('');
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const settled = Math.floor(t * (chars.length + 2));
      const out = chars.map((c, i) => {
        if (!/\d/.test(c)) return c;
        if (i < settled - 1 || t >= 1) return c;
        return DIGITS[(Math.random() * 10) | 0];
      });
      setText(out.join(''));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);
  return (
    <span className={`tabular-nums ${className}`} aria-label={target}>
      {text}
    </span>
  );
}
