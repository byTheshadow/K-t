import { useState } from 'react';
import type { CharacterRecord, WorldIdentity, WorldRecord } from '../../data/db';

const TABS = [
  ['name', '名称', 'Name'],
  ['era', '纪年', 'Era'],
  ['rule', '规则', 'Rules'],
  ['place', '地点', 'Places'],
  ['resident', '居民', 'Residents'],
  ['clue', '线索', 'Clues'],
] as const;

function timeSummary(engine: unknown) {
  if (!engine || typeof engine !== 'object') return '尚未写入时间规则。';
  const calendar = engine as { era?: string; mode?: string; face?: string; speed?: number };
  const face =
    calendar.face === 'guofeng' ? '古风历' : calendar.face === 'xihuan' ? '西幻历' : calendar.face === 'custom' ? '自拟历' : '公历';
  const mode = calendar.mode === 'sync' ? '与现实同步' : calendar.mode === 'free' ? '只在进入时计时' : '自定义流速';
  return `${calendar.era?.trim() || '未名纪年'} · ${face} · ${mode}${typeof calendar.speed === 'number' ? ` · ×${calendar.speed}` : ''}`;
}

export function WorldInfoApp({
  world,
  identity,
  characters,
}: {
  world: WorldRecord;
  identity?: WorldIdentity;
  characters: CharacterRecord[];
}) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('name');
  const name = world.name.trim() || '未名';
  const chars = [...name].slice(0, 6);
  const filled =
    Number(!!world.name.trim()) +
    Number(!!world.timeEngine) +
    Number(!!world.description?.trim()) +
    Number((world.places?.length ?? 0) > 0) +
    Number(characters.length > 0) +
    Number((world.loreEntries?.length ?? 0) > 0);

  return (
    <div className="world-info">
      <div className="wi-poster" aria-hidden="true">
        <h2 className="wi-title">
          {chars.map((ch, i) => (
            <span key={`${ch}${i}`} className={`t${i % 3}`}>
              {ch}
            </span>
          ))}
        </h2>
        <p className="wi-meta">
          No-{String(filled).padStart(2, '0')} / 06 · {timeSummary(world.timeEngine)}
        </p>
      </div>
      <nav className="wi-rail" role="tablist" aria-label="世界信息">
        {TABS.map(([id, zh]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {zh}
          </button>
        ))}
      </nav>
      <section className="wi-panel" role="tabpanel">
        {tab === 'name' ? (
          <>
            <h3>名称</h3>
            <p>给世界一个名字。每个字拆成墨块、描边、点阵。创建向导里已经写下的，这里只读。</p>
            <b className="wi-big">{name}</b>
            <p>{world.description?.trim() ? world.description.trim().slice(0, 80) : '还没有一句话。'}</p>
          </>
        ) : null}
        {tab === 'era' ? (
          <>
            <h3>纪年</h3>
            <p>选一种纪年方式，再定下今年是第几年。规则来自创建时的时间引擎。</p>
            <b className="wi-big">{timeSummary(world.timeEngine)}</b>
          </>
        ) : null}
        {tab === 'rule' ? (
          <>
            <h3>规则</h3>
            <p>这个世界已经写下的背景。不在这里新加未确认字段。</p>
            <p>{world.description?.trim() || '还没有写下世界观背景。'}</p>
          </>
        ) : null}
        {tab === 'place' ? (
          <>
            <h3>地点</h3>
            <p>地点是点。当前只展示创建时记下的地名。</p>
            <ul>
              {(world.places ?? []).map((place) => (
                <li key={place}>{place}</li>
              ))}
              {(world.places ?? []).length === 0 ? <li className="empty">还是空的。</li> : null}
            </ul>
          </>
        ) : null}
        {tab === 'resident' ? (
          <>
            <h3>居民</h3>
            <p>居民是方块。身份与角色分开。</p>
            <ul>
              <li>
                身份 · {identity?.name.trim() || '进入后再决定'}
              </li>
              {characters.map((character) => (
                <li key={character.id}>{character.name}</li>
              ))}
            </ul>
          </>
        ) : null}
        {tab === 'clue' ? (
          <>
            <h3>线索</h3>
            <p>线索是红星。世界书条目当作已经钉住的线索。</p>
            <ul>
              {(world.loreEntries ?? []).map((entry) => (
                <li key={entry.id}>
                  <b>{entry.keys.join(' / ') || '条目'}</b>
                  <span>{entry.content}</span>
                </li>
              ))}
              {(world.loreEntries ?? []).length === 0 ? <li className="empty">还没有线索。</li> : null}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );
}
