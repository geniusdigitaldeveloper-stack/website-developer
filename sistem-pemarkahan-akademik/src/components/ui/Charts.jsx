// Carta SVG beranimasi (framer-motion) — tiada pustaka carta luar
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Scramble from './Scramble.jsx';

// Palet kategori (disahkan validator dataviz: CVD & normal-vision lulus, urutan tetap)
export const SERIES_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const EXAM_COLOR = '#b8406a'; // Peperiksaan
export const TP_COLOR = '#5b6ee1'; // Tahap Penguasaan
export const EMPHASIS_COLOR = '#2b1a1e'; // garis keseluruhan (penekanan)
export const OTHER_COLOR = '#a8999c'; // siri ke-9 dan seterusnya ("lain-lain")
export const UP_COLOR = '#15803d';
export const DOWN_COLOR = '#b91c1c';

export function useSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const observed = useRef(null);
  const stop = useRef(null);
  // Tanpa senarai kebergantungan: elemen carta mungkin hanya dipasang selepas data tiba
  // (cth. keadaan "Tiada data" dahulu) — perhati semula setiap kali elemen bertukar.
  useEffect(() => {
    const el = ref.current;
    if (el === observed.current) return;
    stop.current?.();
    stop.current = null;
    observed.current = el;
    if (!el) return;
    const update = () =>
      setSize((s) => (s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }));
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      stop.current = () => window.removeEventListener('resize', update);
    } else {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      stop.current = () => ro.disconnect();
    }
  });
  useEffect(
    () => () => {
      stop.current?.();
      stop.current = null;
      observed.current = null;
    },
    []
  );
  return size;
}

/** Skala antara muka = saiz fon akar / 16 (TV & skrin besar membesarkan fon akar; carta ikut serta). */
function readUiScale() {
  if (typeof window === 'undefined' || !window.getComputedStyle) return 1;
  const fs = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
  return Math.max(1, Math.min(3, fs / 16));
}
export function useUiScale() {
  const [k, setK] = useState(readUiScale);
  useEffect(() => {
    const on = () => setK(readUiScale());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return k;
}

// --------------------------------------------------------------- Sparkline
export function Sparkline({ data = [], light = false, className = '' }) {
  const gid = useId().replace(/:/g, '');
  const vals = data.filter((v) => typeof v === 'number');
  if (vals.length < 2) return null;
  const w = 100;
  const h = 40;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * w, h - 4 - ((v - min) / span) * (h - 8)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const up = vals[vals.length - 1] >= vals[0];
  const stroke = light ? '#ffffff' : up ? '#b8406a' : '#b91c1c';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`sp${gid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="1" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#sp${gid})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }} />
      <motion.path d={d} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
    </svg>
  );
}

// -------------------------------------------------------------------- Ring
export function Ring({ value = 0, size: baseSize = 150, stroke: baseStroke = 10, label, sub, light = true, avatars = [] }) {
  const k = useUiScale();
  const size = Math.round(baseSize * k);
  const stroke = baseStroke * k;
  const av = Math.round(30 * k);
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={light ? 'rgba(255,255,255,0.18)' : 'rgba(125,31,70,0.12)'} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={light ? '#ffffff' : '#b8406a'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (v / 100) * c }}
          transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className={`text-2xl font-bold leading-none ${light ? 'text-white' : 'text-ink'}`}>
            <Scramble value={label ?? `${Math.round(v)}%`} />
          </div>
          {sub && <div className={`mt-1 text-[0.68rem] font-medium ${light ? 'text-white/75' : 'text-ink-mute'}`}>{sub}</div>}
        </div>
      </div>
      {avatars.length > 0 && (
        <div className="pointer-events-none absolute inset-0 animate-[spin_40s_linear_infinite]">
          {avatars.slice(0, 5).map((a, i) => {
            const ang = (i / Math.min(5, avatars.length)) * Math.PI * 2 - Math.PI / 2;
            const R = size / 2 + 4 * k;
            const x = size / 2 + Math.cos(ang) * R - av / 2;
            const y = size / 2 + Math.sin(ang) * R - av / 2;
            return (
              <motion.span
                key={a + i}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.8 + i * 0.12, type: 'spring', stiffness: 260, damping: 18 }}
                className="absolute grid place-items-center rounded-full border-2 border-white/80 bg-gradient-to-br from-wine-200 to-wine-400 text-[0.62rem] font-bold text-wine-900 shadow-md"
                style={{ left: x, top: y, width: av, height: av }}
              >
                {a}
              </motion.span>
            );
          })}
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------- Bar (berkumpulan)
export function BarChart({ data = [], series = [], max = 100, height: baseHeight = 230, valueSuffix = '%', emptyText = 'Tiada data', ticks: tickProp }) {
  const ref = useRef(null);
  const { width } = useSize(ref);
  const [hover, setHover] = useState(null);
  const k = useUiScale();
  const height = Math.round(baseHeight * k);
  const padL = 34 * k;
  const padB = 30 * k;
  const padT = 10 * k;
  const innerW = Math.max(0, width - padL - 6 * k);
  const innerH = height - padB - padT;
  const groupW = data.length ? innerW / data.length : 0;
  const gap = 4 * k;
  const barW = Math.max(6 * k, Math.min(26 * k, (groupW - 10 * k) / Math.max(1, series.length) - gap));
  const ticks = tickProp || (max === 6 ? [0, 1, 2, 3, 4, 5, 6] : [0, 25, 50, 75, 100].map((t) => (t / 100) * max));
  if (!data.length) return <div className="grid h-40 place-items-center text-sm text-ink-mute">{emptyText}</div>;
  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Carta bar purata subjek">
          {ticks.map((t) => {
            const y = padT + innerH - (t / max) * innerH;
            return (
              <g key={t}>
                <line x1={padL} x2={width - 4 * k} y1={y} y2={y} stroke="rgba(90,40,55,0.12)" strokeWidth={k} strokeDasharray={t === 0 ? '0' : `${3 * k} ${5 * k}`} />
                <text x={padL - 8 * k} y={y + 4 * k} textAnchor="end" fontSize={10.5 * k} fill="#7b6a6f">
                  {Number.isInteger(t) ? t : t.toFixed(1)}
                </text>
              </g>
            );
          })}
          {data.map((d, gi) => {
            const gx = padL + gi * groupW + (groupW - (series.length * barW + (series.length - 1) * gap)) / 2;
            return (
              <g key={d.label + gi} onMouseEnter={() => setHover(gi)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === gi ? null : gi)}>
                <rect x={padL + gi * groupW} y={padT} width={groupW} height={innerH} fill="transparent" />
                {series.map((s, si) => {
                  const v = typeof d[s.key] === 'number' ? d[s.key] : null;
                  const h = v === null ? 0 : Math.max(3 * k, (Math.min(max, v) / max) * innerH);
                  const x = gx + si * (barW + gap);
                  return (
                    <motion.rect
                      key={s.key}
                      x={x}
                      width={barW}
                      rx={Math.min(8 * k, barW / 2)}
                      fill={s.color}
                      opacity={hover === null || hover === gi ? 1 : 0.45}
                      initial={{ y: padT + innerH, height: 0 }}
                      animate={{ y: padT + innerH - h, height: h }}
                      transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 0.15 + gi * 0.05 + si * 0.04 }}
                    />
                  );
                })}
                <text x={padL + gi * groupW + groupW / 2} y={height - 10 * k} textAnchor="middle" fontSize={11 * k} fontWeight="600" fill="#4a3a3e">
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && data[hover] && (
        <div className="pointer-events-none absolute z-10 rounded-xl glass-dark px-3 py-2 text-xs shadow-lg" style={{ left: Math.min(Math.max(8, padL + hover * groupW + groupW / 2 - 70 * k), Math.max(8, width - 150 * k)), top: 0 }}>
          <div className="mb-1 font-semibold">{data[hover].fullLabel || data[hover].label}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              <span className="opacity-80">{s.name}</span>
              <span className="ml-auto font-semibold tabular-nums">{typeof data[hover][s.key] === 'number' ? `${data[hover][s.key]}${s.suffix ?? valueSuffix}` : '–'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------------- Donut
function arcPath(cx, cy, r, a0, a1) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  return `M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1}`;
}

export function Donut({ segments = [], size: baseSize = 170, stroke: baseStroke = 18, center, sub }) {
  const k = useUiScale();
  const size = Math.round(baseSize * k);
  const stroke = baseStroke * k;
  const total = segments.reduce((a, s) => a + (s.value || 0), 0);
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const gapAngle = total > 0 && segments.filter((s) => s.value > 0).length > 1 ? 0.045 : 0;
  let a = -Math.PI / 2;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const span = (s.value / total) * Math.PI * 2;
      const a0 = a + gapAngle / 2;
      const a1 = a + span - gapAngle / 2;
      a += span;
      return { ...s, d: arcPath(cx, cx, r, a0, Math.max(a0 + 0.001, a1)) };
    });
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label="Carta donut taburan">
        <circle cx={cx} cy={cx} r={r} fill="none" stroke="rgba(125,31,70,0.08)" strokeWidth={stroke} />
        {arcs.map((s, i) => (
          <motion.path key={s.label} d={s.d} fill="none" stroke={s.color} strokeWidth={stroke} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.2 + i * 0.12, ease: 'easeOut' }}>
            <title>{`${s.label}: ${s.value}`}</title>
          </motion.path>
        ))}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-xl font-bold text-ink">
            <Scramble value={center} />
          </div>
          {sub && <div className="text-[0.7rem] text-ink-mute">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- HBar
export function HBar({ value = 0, max = 100, color = EXAM_COLOR, height = 8, delay = 0 }) {
  const pct = Math.max(0, Math.min(100, ((Number(value) || 0) / max) * 100));
  return (
    <div className="w-full overflow-hidden rounded-full bg-wine-900/10" style={{ height }}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}

// --------------------------------------------------------------- LineChart
/**
 * Graf garis tahun ke tahun.
 * series: [{ key, name, color, values: [..], emphasis?: bool, dashed?: bool }]
 */
export function LineChart({ labels = [], series = [], yMax = 100, yMin = 0, height: baseHeight = 280, valueSuffix = '%', yTicks }) {
  const ref = useRef(null);
  const { width } = useSize(ref);
  const [hover, setHover] = useState(null);
  const k = useUiScale();
  const height = Math.round(baseHeight * k);
  const padL = 38 * k;
  const padR = 18 * k;
  const padT = 14 * k;
  const padB = 30 * k;
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const n = labels.length;
  const xOf = (i) => (n <= 1 ? padL + innerW / 2 : padL + (i / (n - 1)) * innerW);
  const yOf = (v) => padT + innerH - ((v - yMin) / (yMax - yMin)) * innerH;
  const ticks = yTicks || [0, 20, 40, 60, 80, 100].filter((t) => t >= yMin && t <= yMax);
  const paths = useMemo(
    () =>
      series.map((s) => {
        let d = '';
        let started = false;
        s.values.forEach((v, i) => {
          if (typeof v !== 'number') {
            started = false;
            return;
          }
          d += `${started ? 'L' : 'M'}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)} `;
          started = true;
        });
        return { ...s, d };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, width, height, n, k]
  );
  const onMove = (e) => {
    if (!n || !width) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const i = n <= 1 ? 0 : Math.round(((x - padL) / innerW) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  return (
    <div ref={ref} className="relative w-full touch-pan-y select-none" style={{ height }} onMouseMove={onMove} onMouseLeave={() => setHover(null)} onTouchStart={onMove} onTouchMove={onMove}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Graf garis perbezaan peningkatan tahun ke tahun">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={yOf(t)} y2={yOf(t)} stroke="rgba(90,40,55,0.12)" strokeWidth={k} strokeDasharray={t === yMin ? '0' : `${3 * k} ${5 * k}`} />
              <text x={padL - 8 * k} y={yOf(t) + 4 * k} textAnchor="end" fontSize={10.5 * k} fill="#7b6a6f">
                {t}
              </text>
            </g>
          ))}
          {labels.map((l, i) => (
            <text key={l + i} x={xOf(i)} y={height - 9 * k} textAnchor="middle" fontSize={11.5 * k} fontWeight="700" fill="#4a3a3e">
              {l}
            </text>
          ))}
          {hover !== null && <line x1={xOf(hover)} x2={xOf(hover)} y1={padT} y2={padT + innerH} stroke="rgba(43,26,30,0.35)" strokeWidth={k} strokeDasharray={`${4 * k} ${4 * k}`} />}
          {paths.map((s, si) => (
            <motion.path
              key={s.key}
              d={s.d}
              fill="none"
              stroke={s.color}
              strokeWidth={(s.emphasis ? 3.2 : 2) * k}
              strokeDasharray={s.dashed ? `${6 * k} ${5 * k}` : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.2, delay: 0.15 + si * 0.08, ease: 'easeInOut' }}
            />
          ))}
          {paths.map((s, si) =>
            s.values.map((v, i) =>
              typeof v === 'number' ? (
                <motion.circle key={`${s.key}-${i}`} cx={xOf(i)} cy={yOf(v)} r={(s.emphasis ? 5 : 4) * k} fill={s.color} stroke="#fff" strokeWidth={2 * k} initial={{ scale: 0 }} animate={{ scale: hover === i ? 1.35 : 1 }} transition={{ delay: hover === null ? 0.6 + si * 0.06 + i * 0.05 : 0, type: 'spring', stiffness: 300, damping: 18 }} />
              ) : null
            )
          )}
        </svg>
      )}
      {hover !== null && (
        <div className="pointer-events-none absolute z-10 min-w-[9.4rem] rounded-xl glass-dark px-3 py-2 text-xs shadow-xl" style={{ left: Math.min(Math.max(4, xOf(hover) + 10 * k), Math.max(4, width - 190 * k)), top: 4 }}>
          <div className="mb-1 font-semibold">{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-2 py-px">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="truncate opacity-85">{s.name}</span>
              <span className="ml-auto pl-2 font-semibold tabular-nums">{typeof s.values[hover] === 'number' ? `${s.values[hover]}${valueSuffix}` : '–'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Graf kecil arah (naik/turun) untuk kad keputusan akhir. */
export function TrendMini({ values = [], tone = 'up', className = '' }) {
  const vals = values.filter((v) => typeof v === 'number');
  const w = 120;
  const h = 48;
  let pts;
  if (vals.length >= 2) {
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    pts = vals.map((v, i) => [(i / (vals.length - 1)) * (w - 10) + 5, h - 6 - ((v - min) / span) * (h - 12)]);
  } else {
    pts = tone === 'down' ? [[5, 10], [w - 5, h - 8]] : tone === 'up' ? [[5, h - 8], [w - 5, 10]] : [[5, h / 2], [w - 5, h / 2]];
  }
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const color = tone === 'up' ? UP_COLOR : tone === 'down' ? DOWN_COLOR : '#78716c';
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const ang = (Math.atan2(last[1] - prev[1], last[0] - prev[0]) * 180) / Math.PI;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} aria-hidden="true">
      <motion.path d={d} fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1 }} />
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} transform={`translate(${last[0]},${last[1]}) rotate(${ang})`}>
        <path d="M-9,-6 L1,0 L-9,6" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </motion.g>
    </svg>
  );
}
