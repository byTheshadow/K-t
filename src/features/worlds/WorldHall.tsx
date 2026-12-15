import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { WorldRecord } from '../../data/db';
import { listWorlds } from '../../data/worldRepository';
import { HallSeaCanvas } from './HallSeaCanvas';
import { leaveWorldsAtHall } from './timePresence';

export function WorldHall() {
  const navigate = useNavigate();
  const [worlds, setWorlds] = useState<WorldRecord[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [pointer, setPointer] = useState({ x: 0, y: 0, tap: false });
  const pointerStart = useRef<number | null>(null);

  useEffect(() => {
    void (async () => {
      await leaveWorldsAtHall();
      const items = await listWorlds();
      setWorlds(items);
      setActiveIndex(0);
    })();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const select = (next: number) => {
    if (worlds.length) setActiveIndex((next + worlds.length) % worlds.length);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        select(activeIndex - 1);
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        select(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, worlds.length]);

  const activeWorld = worlds[activeIndex];
  const title = activeWorld?.name ?? '尚未浮现';
  const clock = now.toLocaleTimeString('zh-CN', { hour12: false });

  return (
    <main
      className="world-hall"
      aria-label="世界大厅"
      onPointerMove={(event) => setPointer({ x: event.clientX, y: event.clientY, tap: false })}
      onPointerDown={(event) => {
        pointerStart.current = event.clientX;
        setPointer({ x: event.clientX, y: event.clientY, tap: true });
      }}
      onPointerUp={(event) => {
        if (pointerStart.current === null || !worlds.length) return;
        const delta = event.clientX - pointerStart.current;
        if (Math.abs(delta) > 36) select(activeIndex + (delta < 0 ? 1 : -1));
        pointerStart.current = null;
      }}
    >
      <div className="hall-sky" aria-hidden="true" />
      <div className="hall-diffusion hall-diffusion-one" aria-hidden="true" />
      <div className="hall-diffusion hall-diffusion-two" aria-hidden="true" />
      <div className="hall-diffusion hall-diffusion-three" aria-hidden="true" />
      <div className="hall-diffusion hall-diffusion-four" aria-hidden="true" />
      <div className="hall-diffusion hall-diffusion-five" aria-hidden="true" />
      <HallSeaCanvas
        count={Math.max(1, worlds.length)}
        index={worlds.length ? activeIndex : 0}
        keys={worlds.map((world) => world.id)}
        onIndex={(next) => {
          if (worlds.length && next !== activeIndex) setActiveIndex(next);
        }}
        pointer={pointer}
      />
      <div className="hall-glyph" aria-hidden="true">
        {activeWorld?.name.slice(0, 1) || '海'}
      </div>
      <div className="hall-hud hall-brand">
        <b>意识之海</b>
        <i>sea of consciousness</i>
      </div>
      <div className="hall-hud hall-clock">
        <b>{clock}</b>
        <span>世界时钟</span>
        <button type="button" className="hall-settings" onClick={() => navigate('/settings')}>
          设置
        </button>
      </div>
      <div className="hall-hud hall-title" aria-live="polite">
        <h1>{title}</h1>
      </div>
      <div className="hall-dock">
        {worlds.length && activeWorld ? (
          <>
            <button type="button" className="hall-enter is-action" onClick={() => navigate(`/world/${activeWorld.id}`)}>
              <i />
              进入此世界
            </button>
            <button type="button" className="hall-more" onClick={() => navigate('/world/new')}>
              再创一个世界
            </button>
          </>
        ) : (
          <button className="hall-enter is-action" onClick={() => navigate('/world/new')}>
            <i />
            创建第一个世界
          </button>
        )}
        <div className="hall-pager" role="tablist" aria-label="选择一个世界">
          {worlds.map((world, index) => (
            <button
              type="button"
              key={world.id}
              aria-label={`选择 ${world.name}`}
              aria-current={index === activeIndex ? 'true' : undefined}
              onClick={() => select(index)}
            >
              <i />
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
