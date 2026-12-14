import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { mountAwakening } from './awakeningLoader';

type AwakeningProps = {
  error?: string;
  onRetry?: () => void;
  canSkip?: boolean;
  onSkip?: () => void;
  onFinished?: () => void;
};

export function AwakeningLoading({ error, onRetry, canSkip, onSkip, onFinished }: AwakeningProps) {
  const rootRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const canSkipRef = useRef(!!canSkip);
  const onSkipRef = useRef(onSkip);
  const onFinishedRef = useRef(onFinished);
  canSkipRef.current = !!canSkip;
  onSkipRef.current = onSkip;
  onFinishedRef.current = onFinished;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const handle = mountAwakening(root, {
      reduced: !!reduced,
      canSkip: () => canSkipRef.current,
      onSkip: () => onSkipRef.current?.(),
      onFinished: () => onFinishedRef.current?.(),
    });
    return () => handle.destroy();
  }, [reduced]);

  return (
    <main
      ref={rootRef}
      className={'loading-screen awakening-loading' + (canSkip && !error ? ' is-skippable' : '')}
      aria-busy={!error}
      aria-live="polite"
    >
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <filter id="aw-rough" x="-4%" y="-4%" width="108%" height="108%">
            <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
          </filter>
        </defs>
      </svg>
      <div className="aw-grain" aria-hidden="true" />
      <div className="aw-glow" aria-hidden="true">
        <i className="aw-g1" id="aw-g1" />
        <i className="aw-g2" id="aw-g2" />
      </div>
      <canvas id="aw-gh" aria-hidden="true" />
      <canvas id="aw-so" aria-hidden="true" />
      <canvas id="aw-cv" aria-hidden="true" />
      <div id="aw-bloom" aria-hidden="true" />
      <nav className="aw-sm">
        <span>唤醒 / Awakening</span>
        <span id="aw-stt">{error ? 'Error' : 'Dormant'}</span>
      </nav>
      <div className="aw-pms">
        <p className="on">
          Nothing here yet.
          <br />
          A speck of light,
          <br />
          waiting to be seen.
        </p>
        <p>
          Something gathers
          <br />
          behind the frame.
          <br />
          Do not look away.
        </p>
        <p>
          Even when everything
          <br />
          has been stripped away,
          <br />
          something still reaches
          <br />
          for the light.
        </p>
      </div>
      <div className="aw-ft aw-sm">
        <span>Signal / 信号</span>
        <span id="aw-pn">000 / 100</span>
      </div>
      <div id="aw-flash" aria-hidden="true" />
      {error ? (
        <div className="aw-error">
          <span role="alert">{error}</span>
          {onRetry ? (
            <button type="button" onClick={onRetry}>
              重试
            </button>
          ) : null}
        </div>
      ) : canSkip ? (
        <p className="aw-skip-hint">点击跳过</p>
      ) : null}
    </main>
  );
}
