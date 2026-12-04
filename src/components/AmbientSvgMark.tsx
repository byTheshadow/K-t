import { motion, useReducedMotion } from 'motion/react';

export function AmbientSvgMark() {
  const reduceMotion = useReducedMotion();
  return <motion.svg className="ambient-svg-mark" viewBox="0 0 120 120" role="presentation"
    initial={reduceMotion ? false : { opacity: 0, rotate: -24, scale: 0.84 }}
    animate={{ opacity: 1, rotate: 0, scale: 1 }}
    transition={{ duration: reduceMotion ? 0 : 1.15, ease: [0.16, 1, 0.3, 1] }}>
    <motion.circle cx="60" cy="60" r="39" fill="none" stroke="currentColor" strokeWidth="0.8"
      initial={reduceMotion ? false : { pathLength: 0 }} animate={{ pathLength: 1 }}
      transition={{ duration: reduceMotion ? 0 : 1.4, ease: 'easeInOut' }} />
    <motion.path d="M60 9v102M9 60h102M24 24l72 72M96 24 24 96" fill="none" stroke="currentColor" strokeWidth="0.7"
      initial={reduceMotion ? false : { pathLength: 0 }} animate={{ pathLength: 1 }}
      transition={{ duration: reduceMotion ? 0 : 1.1, delay: 0.15, ease: 'easeInOut' }} />
    <motion.circle cx="60" cy="60" r="4" fill="currentColor"
      animate={reduceMotion ? undefined : { scale: [1, 1.35, 1], opacity: [0.6, 1, 0.6] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }} />
  </motion.svg>;
}
