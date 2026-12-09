import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Users, BarChart3, Printer, Settings, ShieldCheck, LogOut, CloudCheck, CloudOff, RefreshCw, Cloud, BadgeCheck, Radar } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useData } from '../../context/DataContext.jsx';
import { navigate } from '../../lib/router.js';
import { logout } from '../../lib/auth.js';
import { useNow, fmtDate, fmtTime, greeting } from '../../lib/useClock.js';
import { Avatar } from '../ui/Misc.jsx';
import { page } from '../ui/motion.js';
import { useKpmWatch } from '../../lib/kpmWatch.js';
import { compareReport } from '../../lib/kpmCompare.js';

export const NAV = [
  { path: '/', label: 'Papan Pemuka', short: 'Utama', icon: LayoutDashboard, match: [''] },
  { path: '/kelas', label: 'Kelas & Murid', short: 'Kelas', icon: Users, match: ['kelas', 'murid'] },
  { path: '/analitik', label: 'Analitik', short: 'Analitik', icon: BarChart3, match: ['analitik'] },
  { path: '/laporan', label: 'Laporan & Cetak', short: 'Laporan', icon: Printer, match: ['laporan'] },
  { path: '/tetapan', label: 'Tetapan', short: 'Tetapan', icon: Settings, match: ['tetapan'] }
];
const ADMIN_NAV = { path: '/admin', label: 'Panel Admin', short: 'Admin', icon: ShieldCheck, match: ['admin'] };

function useNavItems() {
  const { isAdmin } = useAuth();
  return isAdmin ? [...NAV, ADMIN_NAV] : NAV;
}

function isActive(item, route) {
  return item.match.includes(route.parts[0] || '');
}

export function AppLogo({ size = 40, className = '' }) {
  const { app } = useData();
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/30 bg-white/15 ${className}`} style={{ width: size, height: size }}>
      {app.logo ? <img src={app.logo} alt="Logo" className="h-full w-full object-contain p-1" /> : <img src="./icons/logo.svg" alt="Logo" className="h-[78%] w-[78%]" />}
    </span>
  );
}

function Sidebar({ route }) {
  const items = useNavItems();
  const { user } = useAuth();
  const { app, teacher } = useData();
  return (
    <aside className="glass-sidebar no-print hidden w-[16.5rem] shrink-0 flex-col rounded-[1.9rem] p-4 lg:sticky lg:top-7 lg:flex lg:h-[calc(100dvh-3.5rem)] xl:top-9 xl:h-[calc(100dvh-4.5rem)] 3xl:top-[3.25rem] 3xl:h-[calc(100dvh-6.5rem)] 3xl:w-[20rem]">
      <div className="flex items-center gap-3 px-1 py-2">
        <AppLogo size={44} />
        <div className="min-w-0">
          <div className="truncate text-[0.95rem] font-bold leading-tight text-white">{app.appName}</div>
          <div className="font-accent truncate text-sm text-white/70">{app.tagline}</div>
        </div>
      </div>
      <nav className="mt-6 flex flex-1 flex-col gap-1" aria-label="Navigasi utama">
        {items.map((it) => {
          const active = isActive(it, route);
          const Icon = it.icon;
          return (
            <button
              key={it.path}
              type="button"
              onClick={() => navigate(it.path)}
              className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-sm font-semibold transition-colors ${active ? 'text-wine-900' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
              aria-current={active ? 'page' : undefined}
            >
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-2xl bg-white shadow-lg" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
              <Icon size={18} className="relative z-10" />
              <span className="relative z-10">{it.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="mt-4 rounded-2xl bg-white/10 p-3">
        <div className="flex items-center gap-3">
          <Avatar name={teacher?.name || user?.displayName || user?.email} src={user?.photoURL || undefined} size={38} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">{teacher?.name || user?.displayName || 'Guru'}</div>
            <div className="truncate text-xs text-white/65">{teacher?.schoolName || user?.email}</div>
          </div>
        </div>
        <button type="button" onClick={() => logout()} className="btn btn-ghost btn-sm mt-3 w-full text-white">
          <LogOut size={15} /> Log keluar
        </button>
      </div>
    </aside>
  );
}

function Typewriter({ text, className = '' }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setN(text.length);
      return undefined;
    }
    const t = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(t), x) : x + 1)), 38);
    return () => clearInterval(t);
  }, [text]);
  return (
    <span className={className} aria-label={text}>
      {text.slice(0, n)}
      {n < text.length && <span className="caret" />}
    </span>
  );
}

export function SyncBadge({ compact = false }) {
  const { sync, online } = useData();
  let Icon = CloudCheck;
  let label = 'Disegerak';
  let cls = 'text-emerald-700 bg-emerald-50/80';
  if (!online) {
    Icon = CloudOff;
    label = 'Luar talian';
    cls = 'text-amber-800 bg-amber-50/90';
  } else if (sync.pending) {
    Icon = RefreshCw;
    label = 'Menyegerak…';
    cls = 'text-sky-800 bg-sky-50/90';
  } else if (sync.fromCache) {
    Icon = Cloud;
    label = 'Menyambung…';
    cls = 'text-ink-soft bg-white/70';
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`} title={!online ? 'Perubahan disimpan dalam peranti dan akan disegerak apabila talian pulih.' : label} role="status">
      <Icon size={14} className={sync.pending && online ? 'animate-spin' : ''} />
      {!compact && <span>{label}</span>}
    </span>
  );
}

// "Cikgu Nur Aisyah binti Ahmad" → "Nur Aisyah" (gelaran dibuang supaya tidak jadi "Cikgu Cikgu …")
const TITLE_RE = /^(cikgu|cgu|cg\.?|puan|pn\.?|encik|en\.?|tuan|tn\.?|ustazah|ustaz|ust\.?|dr\.?|prof\.?|haji|hjh?\.?|hajah|sir|madam|mdm\.?|teacher|mr\.?|mrs\.?|ms\.?)\s+/i;
function shortName(full) {
  let s = String(full || '').trim().replace(/\s+/g, ' ');
  for (let i = 0; i < 3 && TITLE_RE.test(s); i++) s = s.replace(TITLE_RE, '');
  const w = s.split(' ').filter(Boolean);
  if (!w.length) return '';
  return w[1] && !/^(bin|binti|bt\.?|bte\.?|b\.|a\/l|a\/p|al|ap|@)$/i.test(w[1]) ? `${w[0]} ${w[1]}` : w[0];
}

function Topbar() {
  const now = useNow(1000);
  const { user, isAdmin } = useAuth();
  const { teacher, grading, gradingSource, watch } = useData();
  const raw = teacher?.name || user?.displayName || '';
  // Nama yang sekadar salinan e-mel (cth. akaun admin tanpa nama) tidak dipaparkan sebagai "Cikgu admin"
  const emailLocal = (user?.email || '').split('@')[0].toLowerCase();
  const name = raw && raw.trim().toLowerCase() !== emailLocal ? shortName(raw) : '';
  const hello = `${greeting(now)}${name ? `, Cikgu ${name}` : ''}`;
  // Admin sahaja: laporan pemantau KPM dibandingkan dengan skim AKTIF
  const { report } = useKpmWatch(isAdmin);
  const diff = useMemo(() => (report ? compareReport(report, grading) : null), [report, grading]);
  const watchAlert = isAdmin && !!report && report.hash !== watch?.ackHash && ((diff?.changes.length || 0) > 0 || report.status === 'review');
  return (
    <header className="no-print flex flex-wrap items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-6 lg:px-8 lg:pt-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="lg:hidden">
          <AppLogo size={38} className="!border-wine-900/10 !bg-white/60" />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold tracking-tight text-ink sm:text-2xl">
            <Typewriter text={hello} />
          </h1>
          <p className="truncate text-xs text-ink-mute sm:text-sm">
            {fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · <span className="tabular-nums">{fmtTime(now)}</span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {watchAlert && (
          <button type="button" onClick={() => navigate('/admin?tab=pemantau')} className="chip chip-down !py-1.5" title="Pemantau KPM mengesan perubahan">
            <Radar size={13} /> KPM berubah?
          </button>
        )}
        <span className="hidden items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold text-wine-800 sm:inline-flex" title={gradingSource === 'firestore' ? 'Skim gred aktif dibaca masa nyata daripada pangkalan data' : 'Skim gred lalai (salinan tempatan)'}>
          <BadgeCheck size={14} /> KPM {grading.version}
        </span>
        <SyncBadge compact />
        <button type="button" onClick={() => navigate('/tetapan')} className="lg:hidden" aria-label="Tetapan akaun">
          <Avatar name={teacher?.name || user?.email} src={user?.photoURL || undefined} size={36} />
        </button>
      </div>
    </header>
  );
}

function MobileNav({ route }) {
  const items = useNavItems();
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 px-2 pb-[max(env(safe-area-inset-bottom,0px),0.5rem)] lg:hidden" aria-label="Navigasi">
      <div className="glass-sidebar mx-auto flex max-w-xl items-stretch justify-between rounded-[1.6rem] p-1.5">
        {items.map((it) => {
          const active = isActive(it, route);
          const Icon = it.icon;
          return (
            <button key={it.path} type="button" onClick={() => navigate(it.path)} className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[0.64rem] font-semibold ${active ? 'text-wine-900' : 'text-white/80'}`} aria-current={active ? 'page' : undefined}>
              {active && <motion.span layoutId="mnav-pill" className="absolute inset-0 rounded-2xl bg-white" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
              <Icon size={19} className="relative z-10" />
              <span className="relative z-10 max-w-full truncate">{it.short}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default function Shell({ route, children }) {
  const key = route.parts.slice(0, 2).join('/') || 'home';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
  return (
    <div className="relative z-10 min-h-[100dvh] lg:p-4 xl:p-6 3xl:p-10">
      <div className="glass-panel mx-auto flex min-h-[100dvh] w-full max-w-[1720px] items-start gap-0 lg:min-h-[calc(100dvh-2rem)] lg:gap-4 lg:rounded-[2.4rem] lg:p-3 xl:min-h-[calc(100dvh-3rem)] 3xl:max-w-[2400px]">
        <Sidebar route={route} />
        <div className="safe-pad flex min-w-0 flex-1 flex-col self-stretch">
          <Topbar />
          <main className="flex-1 px-3 pb-32 pt-2 xs:px-4 sm:px-6 lg:px-8 lg:pb-10">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={key} variants={page} initial="initial" animate="animate" exit="exit">
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
      <MobileNav route={route} />
    </div>
  );
}
