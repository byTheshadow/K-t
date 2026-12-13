import { useEffect, useRef } from 'react';
import { mountHallSea, type HallSeaHandle } from './hallSea';

export function HallSeaCanvas({
  count,
  index,
  keys,
  onIndex,
  pointer,
}: {
  count: number;
  index: number;
  keys: string[];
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
      keys,
      reduced,
      onIndex: (next) => onIndexRef.current(next),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const keySig = keys.join('\0');
  useEffect(() => {
    engineRef.current?.setCount(Math.max(1, count), keySig ? keySig.split('\0') : []);
  }, [count, keySig]);

  useEffect(() => {
    engineRef.current?.setIndex(index);
  }, [index]);

  useEffect(() => {
    engineRef.current?.pointer(pointer.x, pointer.y, pointer.tap);
  }, [pointer]);

  return <canvas ref={canvasRef} className="hall-stage-canvas" aria-hidden="true" />;
}
