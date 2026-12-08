import { motion } from 'framer-motion';
import { item } from './motion.js';

/** Kad kaca asas — "glass-card p-6 rounded-2xl" seperti kod dalam video. */
export default function GlassCard({ as = 'div', variant = 'glass', className = '', hover = false, children, ...rest }) {
  const Comp = motion[as] || motion.div;
  const base = variant === 'wine' ? 'glass-wine' : variant === 'soft' ? 'glass-soft' : variant === 'dark' ? 'glass-dark' : 'glass-card';
  return (
    <Comp variants={item} whileHover={hover ? { y: -5 } : undefined} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className={`${base} rounded-3xl ${className}`} {...rest}>
      {children}
    </Comp>
  );
}
