import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * Pembukaan "iris" seperti video rujukan: bulatan cahaya membesar
 * mendedahkan papan pemuka, logo & nama sistem muncul dengan kabur → jelas.
 * Dipaparkan sekali bagi setiap sesi pelayar.
 */
export default function Splash({ logo, appName = 'Sistem Pemarkahan Akademik', tagline = 'Projek Genius Digital' }) {
  const [show, setShow] = useState(() => {
    try {
      if (sessionStorage.getItem('spa_splash')) return false;
      sessionStorage.setItem('spa_splash', '1');
    } catch {
      /* mod peribadi Safari */
    }
    return !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  });
  useEffect(() => {
    if (!show) return undefined;
    const t = setTimeout(() => setShow(false), 2100);
    return () => clearTimeout(t);
  }, [show]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="fixed inset-0 z-[200] overflow-hidden" exit={{ opacity: 0 }} transition={{ duration: 0.55 }} onClick={() => setShow(false)} aria-hidden="true">
          <motion.div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle at 50% 45%, #a32a58 0%, #5b1631 45%, #1c0a10 100%)' }}
            initial={{ clipPath: 'circle(0% at 50% 45%)' }}
            animate={{ clipPath: 'circle(150% at 50% 45%)' }}
            transition={{ duration: 1.3, ease: [0.65, 0, 0.35, 1] }}
          />
          <div className="absolute inset-0 grid place-items-center">
            <div className="flex flex-col items-center text-center text-white">
              <motion.div
                className="grid h-24 w-24 place-items-center overflow-hidden rounded-[2rem] border border-white/30 bg-white/15 shadow-2xl backdrop-blur"
                initial={{ scale: 0.4, opacity: 0, filter: 'blur(16px)', rotate: -12 }}
                animate={{ scale: 1, opacity: 1, filter: 'blur(0px)', rotate: 0 }}
                transition={{ delay: 0.35, type: 'spring', stiffness: 160, damping: 16 }}
              >
                {logo ? <img src={logo} alt="" className="h-full w-full object-contain p-2" /> : <img src="./icons/logo.svg" alt="" className="h-16 w-16" />}
              </motion.div>
              <motion.h1 className="mt-6 px-6 text-2xl font-bold tracking-tight sm:text-4xl" initial={{ opacity: 0, y: 14, filter: 'blur(12px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.65, duration: 0.7 }}>
                {appName}
              </motion.h1>
              <motion.p className="font-accent mt-2 text-xl text-white/80 sm:text-2xl" initial={{ opacity: 0, filter: 'blur(10px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.95, duration: 0.7 }}>
                {tagline}
              </motion.p>
              <motion.div className="mt-8 h-1 w-40 overflow-hidden rounded-full bg-white/15" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
                <motion.div className="h-full rounded-full bg-white" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ delay: 1, duration: 1, ease: 'easeInOut' }} />
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
