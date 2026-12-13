import { useEffect, useRef } from 'react';
import { mountVoidDesk, type VoidDeskHandle } from './voidDesk';

export function VoidDeskCanvas({ onLog }: { onLog?: (text: string, hot?: boolean) => void }) {
  const fogRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<VoidDeskHandle | null>(null);
  const onLogRef = useRef(onLog);
  onLogRef.current = onLog;

  useEffect(() => {
    const fog = fogRef.current;
    const canvas = canvasRef.current;
    const stage = fog?.parentElement;
    if (!fog || !canvas || !stage) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const engine = mountVoidDesk(stage, fog, canvas, {
      reduced,
      onLog: (text, hot) => onLogRef.current?.(text, hot),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  return (
    <>
      <canvas ref={fogRef} id="void-fog" aria-hidden="true" />
      <canvas ref={canvasRef} id="void-cv" aria-hidden="true" />
    </>
  );
}
