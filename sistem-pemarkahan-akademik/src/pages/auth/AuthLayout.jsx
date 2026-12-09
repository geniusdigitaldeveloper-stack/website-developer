import { motion } from 'framer-motion';
import { GraduationCap, LineChart, ScanLine, ShieldCheck } from 'lucide-react';
import { useData } from '../../context/DataContext.jsx';
import { Ring, Sparkline } from '../../components/ui/Charts.jsx';
import { page, item } from '../../components/ui/motion.js';

const FEATURES = [
  { icon: ScanLine, text: 'Imbas Excel, PDF, Word atau gambar — nama, markah, gred & TP dikesan automatik' },
  { icon: LineChart, text: 'Graf peningkatan tahun ke tahun & cadangan subjek fokus setiap murid' },
  { icon: ShieldCheck, text: 'Gred mengikut skim KPM terkini, dikemas kini masa nyata' }
];

/** Susun atur halaman pengesahan: panel hero beranimasi + kad borang kaca. */
export default function AuthLayout({ children, heroTitle, heroText }) {
  const { app } = useData();
  return (
    <div className="relative z-10 flex min-h-[100dvh] items-center justify-center p-3 safe-pad sm:p-6 lg:p-10">
      <motion.div variants={page} initial="initial" animate="animate" className="glass-panel grid grid-cols-1 w-full max-w-6xl overflow-hidden rounded-[2rem] lg:grid-cols-[1.05fr_1fr] lg:rounded-[2.4rem] 3xl:max-w-[1600px]">
        {/* Hero */}
        <div className="glass-wine relative hidden flex-col justify-between overflow-hidden rounded-none p-10 lg:flex 3xl:p-14">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-black/20 blur-3xl" />
          <motion.div variants={item} className="relative flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-2xl border border-white/30 bg-white/15">{app.logo ? <img src={app.logo} alt="Logo" className="h-full w-full object-contain p-1" /> : <img src="./icons/logo.svg" alt="Logo" className="h-9 w-9" />}</span>
            <div>
              <div className="text-lg font-bold leading-tight">{app.appName}</div>
              <div className="font-accent text-lg text-white/75">{app.tagline}</div>
            </div>
          </motion.div>
          <div className="relative my-10">
            <motion.h1 variants={item} className="text-4xl font-bold leading-[1.1] tracking-tight 3xl:text-5xl">
              {heroTitle || (
                <>
                  Pemarkahan akademik, <span className="font-accent text-5xl font-normal 3xl:text-6xl">lebih bijak.</span>
                </>
              )}
            </motion.h1>
            {heroText && (
              <motion.p variants={item} className="mt-3 max-w-md text-white/80">
                {heroText}
              </motion.p>
            )}
            <motion.div variants={item} className="mt-8 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-white/55">
              Contoh paparan
            </motion.div>
            <motion.div variants={item} className="mt-2 flex items-center gap-6">
              <Ring value={82} size={128} sub="Gred A" avatars={['AM', 'SN', 'HZ', 'NI', 'KL']} />
              <div className="flex-1 space-y-3">
                <div className="rounded-2xl bg-white/12 p-3 backdrop-blur">
                  <div className="text-xs text-white/70">Purata peperiksaan</div>
                  <div className="flex items-end justify-between">
                    <span className="text-2xl font-bold">74.6%</span>
                    <Sparkline data={[58, 61, 60, 66, 70, 74.6]} light className="h-9 w-24" />
                  </div>
                </div>
                <div className="rounded-2xl bg-white/12 p-3 backdrop-blur">
                  <div className="text-xs text-white/70">Purata Tahap Penguasaan</div>
                  <div className="flex items-end justify-between">
                    <span className="text-2xl font-bold">TP4.3</span>
                    <Sparkline data={[3.2, 3.5, 3.6, 3.9, 4.1, 4.3]} light className="h-9 w-24" />
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
          <motion.ul variants={item} className="relative space-y-2.5">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-start gap-3 text-sm text-white/85">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/15">
                  <f.icon size={14} />
                </span>
                {f.text}
              </li>
            ))}
          </motion.ul>
        </div>
        {/* Borang */}
        <div className="flex flex-col justify-center p-5 xs:p-7 sm:p-10 3xl:p-14">
          <motion.div variants={item} className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-wine-500 to-wine-800 shadow-wine">{app.logo ? <img src={app.logo} alt="Logo" className="h-full w-full object-contain p-1" /> : <GraduationCap size={22} className="text-white" />}</span>
            <div>
              <div className="font-bold leading-tight text-ink">{app.appName}</div>
              <div className="font-accent text-base text-ink-mute">{app.tagline}</div>
            </div>
          </motion.div>
          {children}
        </div>
      </motion.div>
    </div>
  );
}
