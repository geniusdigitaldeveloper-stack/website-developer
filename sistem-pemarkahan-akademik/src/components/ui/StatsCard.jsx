import { motion } from 'framer-motion';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import Scramble from './Scramble.jsx';
import { Sparkline } from './Charts.jsx';
import { item } from './motion.js';

/**
 * Diadaptasi terus daripada kod dalam video:
 *   const StatsCard = ({ title, value, change, icon: Icon, gradient }) => (
 *     <motion.div whileHover={{ y: -5 }} className="glass-card p-6 rounded-2xl"> …
 */
const StatsCard = ({ title, value, suffix = '', change, trend = 'up', icon: Icon, gradient = false, subtitle, spark = [], onClick }) => {
  const TrendIcon = trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus;
  const chip = trend === 'up' ? 'chip-up' : trend === 'down' ? 'chip-down' : 'chip-flat';
  return (
    <motion.div
      variants={item}
      whileHover={{ y: -5 }}
      whileTap={onClick ? { scale: 0.98 } : undefined}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      className={`${gradient ? 'glass-wine' : 'glass-card'} relative overflow-hidden p-4 sm:p-5 rounded-3xl ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start justify-between">
        <span className={`grid h-9 w-9 place-items-center rounded-full ${gradient ? 'bg-white/20 text-white' : 'bg-white/70 text-wine-700 shadow-sm'}`}>
          {Icon ? <Icon size={17} strokeWidth={2.2} /> : null}
        </span>
        {change !== undefined && change !== null && (
          <span className={`chip ${gradient ? 'chip-white' : chip}`}>
            <TrendIcon size={12} strokeWidth={2.6} />
            {change}
          </span>
        )}
      </div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className={`text-2xl sm:text-[1.7rem] font-bold leading-none tracking-tight ${gradient ? 'text-white' : 'text-ink'}`}>
            <Scramble value={value} />
            {suffix && <span className="ml-0.5 text-base font-semibold opacity-80">{suffix}</span>}
          </h2>
          <p className={`mt-2 text-sm font-semibold ${gradient ? 'text-white/90' : 'text-ink'}`}>{title}</p>
          {subtitle && <p className={`mt-0.5 truncate text-xs ${gradient ? 'text-white/70' : 'text-ink-mute'}`}>{subtitle}</p>}
        </div>
        {spark && spark.length > 1 && <Sparkline data={spark} light={gradient} className="h-10 w-20 shrink-0" />}
      </div>
    </motion.div>
  );
};

export default StatsCard;
