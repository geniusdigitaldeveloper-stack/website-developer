// Jam masa nyata (Waktu Malaysia) — dikemas kini setiap saat
import { useEffect, useState } from 'react';

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

const TZ = 'Asia/Kuala_Lumpur';
export function fmtDate(d, opts = {}) {
  try {
    return new Intl.DateTimeFormat('ms-MY', { timeZone: TZ, ...opts }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}
export function fmtTime(d) {
  return fmtDate(d, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}
export function malaysiaHour(d) {
  return Number(fmtDate(d, { hour: 'numeric', hour12: false })) % 24;
}
export function greeting(d) {
  const h = malaysiaHour(d);
  if (h < 12) return 'Selamat pagi';
  if (h < 14) return 'Selamat tengah hari';
  if (h < 19) return 'Selamat petang';
  return 'Selamat malam';
}
export function toDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v === 'number') return new Date(v);
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
