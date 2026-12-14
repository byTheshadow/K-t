import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

const SEGMENTS = 32;
const DURATION_MS = 8000;

export function LoveLoading({
  error,
  onRetry,
  canSkip,
  onSkip,
  onFinished,
}: {
  error?: string;
  onRetry?: () => void;
  canSkip?: boolean;
  onSkip?: () => void;
  onFinished?: () => void;
}) {
  const reduced = useReducedMotion();
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;
  const [progress, setProgress] = useState(reduced ? 1 : 0);
  const lit = Math.round(progress * SEGMENTS);
  const pct = String(Math.round(progress * 100)).padStart(3, '0');

  useEffect(() => {
    if (error) return;
    if (reduced) {
      finishedRef.current?.();
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      const eased = t * t * (3 - 2 * t);
      setProgress(eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else finishedRef.current?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [error, reduced]);

  return (
    <main
      className={'loading-screen love-loading' + (canSkip && !error ? ' is-skippable' : '')}
      aria-busy={!error}
      aria-live="polite"
      onClick={() => {
        if (canSkip && !error) onSkip?.();
      }}
    >
      <div className="love-stage">
        <i className="love-bl b1" />
        <i className="love-bl b2" />
        <i className="love-bl b3" />
        <div className="love-grid" aria-hidden="true" />
        <svg className="love-ckt" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <path id="love-h" pathLength="100" d="M0 62C-60 14-64-34-32-44C-14-50 0-36 0-26C0-36 14-50 32-44C64-34 60 14 0 62Z" />
            <path id="love-t1" pathLength="100" d="M-215 20H-330L-390-40H-760" />
            <path id="love-t2" pathLength="100" d="M-150-110L-290-250H-520L-580-310H-800" />
            <path id="love-t3" pathLength="100" d="M-120 130L-240 250H-480L-540 310H-800" />
            <path id="love-t4" pathLength="100" d="M215-30H340L400-90H760" />
            <path id="love-t5" pathLength="100" d="M120 150L220 250H520L580 310H780" />
            <path id="love-t6" pathLength="100" d="M150-130L260-240H600L660-300H780" />
            <path id="love-t7" pathLength="100" d="M0 223V300L-50 350V470" />
          </defs>
          <g className="love-hg">
            <use href="#love-t1" className="love-base" />
            <use href="#love-t2" className="love-base" />
            <use href="#love-t3" className="love-base" />
            <use href="#love-t4" className="love-base" />
            <use href="#love-t5" className="love-base" />
            <use href="#love-t6" className="love-base" />
            <use href="#love-t7" className="love-base" />
            <use href="#love-t1" className="love-flow" />
            <use href="#love-t4" className="love-flow w" />
            <use href="#love-t7" className="love-flow" />
            <g transform="scale(3.6)">
              <use href="#love-h" className="love-hrt" />
              <use href="#love-h" className="love-hrt in" transform="scale(.62)" />
              <use href="#love-h" className="love-flow" />
            </g>
            <circle className="love-o love-rot" r="300" strokeDasharray="4 7" opacity=".7" />
          </g>
        </svg>
        <div className="love-scan" aria-hidden="true" />
        <div className="love-big" role="img" aria-label="爱" style={{ ['--ly' as string]: `${-100 + progress * 115}%` }}>
          <span className="t">爱</span>
          <span className="b">爱</span>
        </div>
        <div className="love-hud lb">LOVE.SYS / 爱 / PHASE 01</div>
        <div className="love-hud tm">
          <span>&gt; load heart.dat</span>
          <span>&gt; loop: closing</span>
        </div>
        <div className="love-hud note">注释 01 · 愛字本有心 · 简化去之 · 回路补之</div>
        <div className="love-bar">
          <div className="love-row">
            <span>{progress >= 1 ? '已连接 / CONNECTED' : '载入 / LOADING'}</span>
            <span>{pct}%</span>
          </div>
          <div className="love-segs" aria-hidden="true">
            {Array.from({ length: SEGMENTS }, (_, i) => (
              <i key={i} className={i < lit ? 'on' : ''} />
            ))}
          </div>
        </div>
      </div>
      {error ? (
        <div className="love-error">
          <span role="alert">{error}</span>
          {onRetry ? (
            <button type="button" onClick={onRetry}>
              重试
            </button>
          ) : null}
        </div>
      ) : canSkip ? (
        <p className="loading-skip-hint">点击跳过</p>
      ) : null}
    </main>
  );
}
