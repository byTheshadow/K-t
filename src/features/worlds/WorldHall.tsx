import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { WorldRecord } from '../../data/db';
import { listWorlds } from '../../data/worldRepository';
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

  const activeWorld = worlds[activeIndex];
  const title = activeWorld?.name ?? '尚未浮现';
  const description = activeWorld?.description || '这里还没有世界，海面正在等待第一个世界。';
  return <main className="world-hall" aria-label="世界大厅" onPointerDown={(event) => { pointerStart.current = event.clientX; }} onPointerUp={(event) => { if (pointerStart.current === null || !worlds.length) return; const delta = event.clientX - pointerStart.current; if (Math.abs(delta) > 36) select(activeIndex + (delta < 0 ? 1 : -1)); pointerStart.current = null; }}>
    <div className="hall-sky" aria-hidden="true" /><div className="hall-diffusion hall-diffusion-one" aria-hidden="true" /><div className="hall-diffusion hall-diffusion-two" aria-hidden="true" /><div className="hall-diffusion hall-diffusion-three" aria-hidden="true" />
    <div className="hall-glyph" aria-hidden="true">{activeWorld?.name.slice(0, 1) || '海'}</div>
    <div className="hall-hud hall-brand"><b>意识之海</b><i>sea of consciousness</i></div>
    <div className="hall-hud hall-clock"><b>{new Date().toLocaleTimeString('zh-CN', { hour12: false })}</b><span>世界时钟</span></div>
    <div className="hall-hud hall-title" aria-live="polite"><span className="hall-no">{activeWorld ? `No-${String(activeIndex + 1).padStart(3, '0')}` : 'No-000'}</span><h1>{title}</h1><span className="hall-en">{activeWorld ? 'A world waiting for your first word' : 'A world has not surfaced yet'}</span></div>
    <div className="hall-stage" aria-live="polite">
      <svg className="hall-constellation" viewBox="0 0 720 360" role="presentation" aria-hidden="true"><path d="M12 214C116 128 192 302 306 190S498 74 708 176" /><path d="M24 268C160 210 220 330 364 242S548 154 696 236" /><circle cx="112" cy="166" r="3" /><circle cx="306" cy="190" r="4" /><circle cx="498" cy="111" r="3" /><circle cx="648" cy="151" r="4" /></svg>
      <div className="hall-waterline" aria-hidden="true" />
      {worlds.length ? <div className="world-shape-list" role="listbox" aria-label="选择一个世界">{worlds.map((world, index) => <button type="button" className={index === activeIndex ? 'world-shape-card is-active' : 'world-shape-card'} key={world.id} role="option" aria-selected={index === activeIndex} onClick={() => select(index)}><WorldShape index={index} active={index === activeIndex} /><span className="world-shape-index">{String(index + 1).padStart(2, '0')}</span></button>)}</div> : <div className="empty-sea"><AmbientSvgMark /><span>意识之海保持开放</span></div>}
    </div>
    <div className="hall-hud hall-note"><p>{description}</p>{activeWorld && <div className="hall-meta"><span>WORLD / {String(activeIndex + 1).padStart(3, '0')}</span><span>LOCAL</span></div>}</div>
    <div className="hall-dock">{worlds.length ? <span className="hall-enter"><i />轻触选择世界</span> : <button className="hall-enter is-action" onClick={() => navigate('/world/new')}><i />创建第一个世界</button>}<div className="hall-pager" role="tablist" aria-label="选择一个世界">{worlds.map((world, index) => <button type="button" key={world.id} aria-label={`选择 ${world.name}`} aria-current={index === activeIndex ? 'true' : undefined} onClick={() => select(index)}><i /></button>)}</div></div>
  </main>;
}
