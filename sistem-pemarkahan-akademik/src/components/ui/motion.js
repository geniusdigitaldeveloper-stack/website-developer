// Varian animasi dikongsi (blur-in, stagger) — meniru gaya video rujukan.
// transitionEnd: filter 'none' — penting: penapis yang kekal (blur(0px)) akan
// mematahkan backdrop-filter kad kaca & kedudukan "fixed" dalam kandungan.
export const ease = [0.22, 1, 0.36, 1];

export const page = {
  initial: { opacity: 0, filter: 'blur(18px)', scale: 0.985 },
  animate: { opacity: 1, filter: 'blur(0px)', scale: 1, transition: { duration: 0.55, ease, when: 'beforeChildren', staggerChildren: 0.07 }, transitionEnd: { filter: 'none', transform: 'none' } },
  exit: { opacity: 0, filter: 'blur(22px)', scale: 1.01, transition: { duration: 0.32, ease } }
};

export const item = {
  initial: { opacity: 0, y: 18, filter: 'blur(10px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease }, transitionEnd: { filter: 'none' } }
};

export const stagger = (delay = 0.06) => ({
  initial: {},
  animate: { transition: { staggerChildren: delay } }
});
