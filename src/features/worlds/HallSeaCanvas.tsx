import { useEffect, useRef } from 'react';
import { mountHallSea, type HallSeaHandle } from './hallSea';

export function HallSeaCanvas({
  count,
  index,
  onIndex,
  pointer,
}: {
  count: number;
  index: number;
  onIndex: (index: number) => void;
  pointer: { x: number; y: number; tap: boolean };
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<HallSeaHandle | null>(null);
  const onIndexRef = useRef(onIndex);
  onIndexRef.current = onIndex;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const engine = mountHallSea(canvas, {
      count: Math.max(1, count),
      index,
      reduced,
      onIndex: (next) => onIndexRef.current(next),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setCount(Math.max(1, count));
  }, [count]);

  useEffect(() => {
    engineRef.current?.setIndex(index);
  }, [index]);

  useEffect(() => {
    engineRef.current?.pointer(pointer.x, pointer.y, pointer.tap);
  }, [pointer]);

  return <canvas ref={canvasRef} className="hall-stage-canvas" aria-hidden="true" />;
}
