import { useEffect, useMemo, useState } from 'react';
import type { CharacterRecord, LightconeRecord, WorldRecord } from '../../data/db';
import { harvestLightcone } from '../../data/lightconeRepository';
import {
  clockFromTick,
  engineHours,
  formatEngine,
  sealTimeEngine,
} from './timeEngine';
import './lightcone-app.css';

function authorLabel(row: LightconeRecord, characters: CharacterRecord[]) {
  if (row.authorKind === 'character') {
    const name = characters.find((item) => item.id === row.characterId)?.name;
    return name ? `角色 · ${name}` : '角色';
  }
  return '你';
}

export function LightconeApp({
  world,
  characters,
  onClose,
}: {
  world: WorldRecord;
  characters: CharacterRecord[];
  onClose: () => void;
}) {
  const engine = useMemo(() => sealTimeEngine(world.timeEngine), [world.timeEngine]);
  const hours = engineHours(engine);
  const [rows, setRows] = useState<LightconeRecord[]>([]);

  useEffect(() => {
    let alive = true;
    async function load() {
      const next = await harvestLightcone(world.id, engine);
      if (alive) setRows(next);
    }
    void load();
    const id = window.setInterval(() => void load(), 8000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [world.id, engine]);

  return (
    <section className="lc" role="dialog" aria-modal="true" aria-label="光锥">
      <button type="button" className="lc-x" onClick={onClose} aria-label="关闭" />
      <div className="lc-wrap">
        <header className="lc-top">
          <b>光锥</b>
          <i>light cone · archive</i>
        </header>
        <h1 className="lc-hd">已落下</h1>
        <p className="lc-ds">已经发生的时间在这里。只读。重复的事只记第一次。日历里删不掉已经落下的。</p>
        {rows.length ? (
          <div className="lc-axis">
            {rows.map((row) => {
              const start = formatEngine(engine, clockFromTick(engine, hours, row.startTick));
              return (
                <article key={row.id} className="lc-row">
                  <time dateTime={String(row.startTick)}>
                    {start.year} {start.date} · {row.allDay ? '全天' : start.time}
                  </time>
                  <h2>{row.title}</h2>
                  {row.notes ? <p>{row.notes}</p> : null}
                  <div className="lc-meta">
                    {authorLabel(row, characters)}
                    {row.relatedCharacterIds.length ? ` · 相关 ${row.relatedCharacterIds.length}` : ''}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="lc-empty">还没有事件跨过此刻。写在日历里、时间走过之后，会落在这里。</p>
        )}
      </div>
    </section>
  );
}
