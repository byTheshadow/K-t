import { motion, useReducedMotion } from 'motion/react';

export function GiftMark({
  className,
  lifted = false,
}: {
  className?: string;
  lifted?: boolean;
}) {
  const reduce = useReducedMotion();
  const lid = lifted && !reduce ? { y: -7, rotate: -6 } : { y: 0, rotate: 0 };
  return (
    <svg className={className ?? 'msg-gift-svg'} viewBox="0 0 96 96" aria-hidden="true">
      <ellipse cx="48" cy="86" rx="22" ry="4" fill="currentColor" opacity="0.12" />
      <path
        d="M20 44h56v28c0 5-4 9-9 9H29c-5 0-9-4-9-9V44z"
        fill="var(--bg)"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M20 58h56" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <rect x="44" y="44" width="8" height="37" fill="var(--acc)" stroke="none" />
      <motion.g
        animate={lid}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        style={{ originX: 0.5, originY: 0.45 }}
      >
        <path
          d="M16 40h64l-4 8H20l-4-8z"
          fill="var(--bg)"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <rect x="44" y="40" width="8" height="8" fill="var(--acc)" stroke="none" />
        <path
          d="M48 40c-10-14-22-8-16 2 6 4 12 2 16-2 4 4 10 6 16 2 6-10-6-16-16-2z"
          fill="none"
          stroke="var(--acc)"
          strokeWidth="1.8"
        />
        <circle cx="48" cy="38" r="2.4" fill="var(--acc)" stroke="none" />
      </motion.g>
    </svg>
  );
}
