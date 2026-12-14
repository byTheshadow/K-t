import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { ComponentType } from 'react';
import { DEFAULT_LOADING_THEME, type LoadingThemeId } from './loadingThemes';
import { AwakeningLoading } from './AwakeningLoading';
import { LoveLoading } from './LoveLoading';

type LoadingProps = {
  error?: string;
  onRetry?: () => void;
  canSkip?: boolean;
  onSkip?: () => void;
  onFinished?: () => void;
};

const loadingThemes: Record<LoadingThemeId, { Component: ComponentType<LoadingProps> }> = {
  'quantum-001': { Component: QuantumLoading },
  'awakening-002': { Component: AwakeningLoading },
  'love-003': { Component: LoveLoading },
};

export function LoadingScreen({
  themeId,
  error,
  onRetry,
  canSkip,
  onSkip,
  onFinished,
}: { themeId: LoadingThemeId } & LoadingProps) {
  const Theme = loadingThemes[themeId]?.Component ?? loadingThemes[DEFAULT_LOADING_THEME].Component;
  return <Theme error={error} onRetry={onRetry} canSkip={canSkip} onSkip={onSkip} onFinished={onFinished} />;
}

function QuantumLoading({ error, onRetry, canSkip, onSkip, onFinished }: LoadingProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;
  useEffect(() => {
    if (error) return;
    if (reduced) {
      finishedRef.current?.();
      return;
    }
    const hold = window.setTimeout(() => finishedRef.current?.(), 8000);
    return () => window.clearTimeout(hold);
  }, [error, reduced]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    let frame = 0;
    let start = performance.now();
    let width = 0, height = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = canvas.clientWidth; height = canvas.clientHeight;
      canvas.width = width * dpr; canvas.height = height * dpr;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const draw = (now: number) => {
      const t = reduced ? 15500 : (now - start) % 25000;
      const progress = Math.min(1, t / 15000);
      context.clearRect(0, 0, width, height);
      const lines = 34, top = height * .07, step = height * .7 / lines;
      const envelope = reduced ? 1 : Math.min(1, t / 3000) * (t > 15000 ? Math.max(0, 1 - (t - 15000) / 7000) : 1);
      for (let i = 0; i < lines; i++) {
        const y0 = top + i * step;
        context.beginPath();
        for (let x = 0; x <= width; x += 5) {
          const k = i / lines;
          const left = Math.exp(-Math.pow((x - width * progress * .5) / (width * .11), 2));
          const right = Math.exp(-Math.pow((x - width * (1 - progress * .5)) / (width * .11), 2));
          const wave = left * Math.sin(x * .045 - t / 520 * 2.4 + k * 3) + right * Math.sin(x * .045 + t / 520 * 2.4 - k * 3);
          const y = y0 - envelope * Math.min(width, height) * .07 * wave * (.35 + .65 * Math.sin(Math.PI * Math.min(1, .12 + k))) + Math.sin(x * .006 + t / 2600 + k * 4) * 1.6;
          if (x === 0) context.moveTo(x, y); else context.lineTo(x, y);
        }
        context.strokeStyle = i % 9 === 4 ? 'rgba(59,91,255,.5)' : 'rgba(22,22,22,.2)';
        context.lineWidth = 1; context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [reduced]);

  return <main
    className={'loading-screen quantum-loading' + (canSkip && !error ? ' is-skippable' : '')}
    aria-busy={!error}
    aria-live="polite"
    onClick={() => {
      if (canSkip && !error) onSkip?.();
    }}
  >
    <canvas ref={canvasRef} className="loading-waves" aria-hidden="true" />
    <div className="loading-orb orb-one" /><div className="loading-orb orb-two" /><div className="loading-orb orb-three" />
    <div className="loading-label loading-left">K(−t) · No-001</div>
    <div className="loading-label loading-right">{error ? 'LOCAL DATA / ERROR' : 'LOCAL WORLD / READYING'}</div>
    <motion.div className="loading-equation" initial={reduced ? false : { opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ duration: reduced ? 0 : 1.2 }}>
      ψ(x, −t) = ψ*(x, t)
    </motion.div>
    <div className="loading-title" aria-label="K(−t)"><span>K</span><span>(</span><span>−</span><span>t</span><span>)</span></div>
    <div className="loading-progress-track"><i /></div>
    <div className="loading-status">{error ? '本地数据暂时无法打开' : '正在准备你的世界'}</div>
    {error && <div className="loading-error"><span role="alert">{error}</span>{onRetry && <button onClick={onRetry}>重试</button>}</div>}
    {!error && canSkip ? <p className="loading-skip-hint">点击跳过</p> : null}
  </main>;
}

