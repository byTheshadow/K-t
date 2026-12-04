import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { WorldRecord } from '../../data/db';
import { listWorlds } from '../../data/worldRepository';
import { SvgIcon } from '../../components/SvgIcon';
import { AmbientSvgMark } from '../../components/AmbientSvgMark';
import { WorldShape } from './worldShapes';

export function WorldHall() {
  const navigate = useNavigate();
  const [worlds, setWorlds] = useState<WorldRecord[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerStart = useRef<number | null>(null);
  useEffect(() => { void listWorlds().then((items) => { setWorlds(items); setActiveIndex(0); }); }, []);
  const select = (next: number) => { if (worlds.length) setActiveIndex((next + worlds.length) % worlds.length); };
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.key === 'ArrowLeft') { event.preventDefault(); select(activeIndex - 1); } if (event.key === 'ArrowRight') { event.preventDefault(); select(activeIndex + 1); } }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [activeIndex, worlds.length]);

  return <main className="hall-page consciousness-sea" onPointerDown={(event) => { pointerStart.current = event.clientX; }} onPointerUp={(event) => { if (pointerStart.current === null || !worlds.length) return; const delta = event.clientX - pointerStart.current; if (Math.abs(delta) > 36) select(activeIndex + (delta < 0 ? 1 : -1)); pointerStart.current = null; }}>
    <div className="hall-copy"><span className="eyebrow">A PLACE THAT REMEMBERS</span><h1>意识之海<br /><em>{worlds.length ? '世界之门' : '尚未浮现'}</em></h1><p>{worlds.length ? '左右滑动，选择一个已经属于你的世界。' : '这里还没有世界，海面正在等待第一个世界。'}</p></div>
    <div className={worlds.length ? 'sea-stage has-worlds' : 'sea-stage'} aria-live="polite">
      <svg className="sea-constellation" viewBox="0 0 720 360" role="presentation" aria-hidden="true">
        <path d="M12 214C116 128 192 302 306 190S498 74 708 176" />
        <path d="M24 268C160 210 220 330 364 242S548 154 696 236" />
        <circle cx="112" cy="166" r="3" /><circle cx="306" cy="190" r="4" /><circle cx="498" cy="111" r="3" /><circle cx="648" cy="151" r="4" />
      </svg>
      <div className="sea-line" aria-hidden="true" /><div className="sea-glow" aria-hidden="true" />
      {worlds.length ? <><div className="world-shape-list" role="listbox" aria-label="世界选择">{worlds.map((world, index) => <button type="button" className={index === activeIndex ? 'world-shape-card is-active' : 'world-shape-card'} key={world.id} role="option" aria-selected={index === activeIndex} onClick={() => select(index)}><WorldShape index={index} active={index === activeIndex} /><span className="world-shape-index">{String(index + 1).padStart(2, '0')}</span></button>)}</div><div className="world-focus"><span className="eyebrow">WORLD / {String(activeIndex + 1).padStart(2, '0')}</span><h2>{worlds[activeIndex].name}</h2><p>{worlds[activeIndex].description || '等待故事开始'}</p><span className="world-hint">左右滑动或使用方向键</span></div></> : <div className="empty-sea"><AmbientSvgMark /><span>意识之海保持开放</span></div>}
    </div>
    <button className="create-world-cta" onClick={() => navigate('/world/new')}><SvgIcon name="plus" /> 创建一个世界 <i>BUILD A WORLD</i></button>
  </main>;
}
