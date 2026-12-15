import { useState } from 'react';
import type { CharacterRecord, WorldIdentity, WorldRecord } from '../../data/db';
import { putWorld } from '../../data/worldRepository';
import { SvgIcon } from '../../components/SvgIcon';
import { engineSummary } from './timeEngine';
import './world-info.css';

const TABS = [
  ['name', '名称'],
  ['bg', '背景'],
  ['rule', '规则'],
  ['place', '地点'],
  ['resident', '居民'],
  ['clue', '线索'],
] as const;

function newId() {
  return crypto.randomUUID();
}

export function WorldInfoApp({
  world,
  identity,
  characters,
  onWorld,
  onClose,
  onOpenRoster,
}: {
  world: WorldRecord;
  identity?: WorldIdentity;
  characters: CharacterRecord[];
  onWorld: (world: WorldRecord) => void;
  onClose: () => void;
  onOpenRoster: (characterId?: string) => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('name');
  const [name, setName] = useState(world.name);
  const [description, setDescription] = useState(world.description ?? '');
  const [rules, setRules] = useState(world.rules ?? '');
  const [places, setPlaces] = useState<string[]>(world.places?.length ? [...world.places] : []);
  const [lore, setLore] = useState(
    (world.loreEntries ?? []).map((entry) => ({ ...entry, keys: [...entry.keys] })),
  );

  async function persist(patch: Partial<WorldRecord>) {
    const next = { ...world, ...patch, updatedAt: Date.now() };
    await putWorld(next);
    onWorld(next);
  }

  return (
    <section className="wi-app" aria-label="世界">
      <div className="wi-wrap">
        <div className="wi-micro">
          <button type="button" onClick={onClose} aria-label="关闭">
            <SvgIcon name="close" />
            关闭
          </button>
          <span className="r">世界</span>
          <span>{world.name.trim() || '未名'}</span>
          <span>名称、背景、规则、地点、线索可改</span>
        </div>
        <h1>{name.trim() || '未名'}</h1>
        <p className="wi-lede">时间只在世界时钟里改。居民从这里进角色 App。不要把海报点阵再搬到顶上。</p>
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
              <h2>名称</h2>
              <p className="note">这个世界怎么被称呼。</p>
              <label>
                名称
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <button type="button" className="wi-save" onClick={() => void persist({ name: name.trim() || '未名' })}>
                保存名称
              </button>
            </>
          ) : null}
          {tab === 'bg' ? (
            <>
              <h2>一句话 / 背景</h2>
              <p className="note">创建时写下的背景可以在这里改长。</p>
              <label>
                背景
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
              <button type="button" className="wi-save" onClick={() => void persist({ description: description.trim() })}>
                保存背景
              </button>
            </>
          ) : null}
          {tab === 'rule' ? (
            <>
              <h2>规则</h2>
              <p className="note">这个世界怎么运转。不是时间引擎。</p>
              <label>
                规则
                <textarea value={rules} onChange={(e) => setRules(e.target.value)} />
              </label>
              <button type="button" className="wi-save" onClick={() => void persist({ rules: rules.trim() })}>
                保存规则
              </button>
            </>
          ) : null}
          {tab === 'place' ? (
            <>
              <h2>地点</h2>
              <p className="note">地点是点。可增改删。</p>
              <ul className="wi-list">
                {places.map((place, index) => (
                  <li key={index}>
                    <div className="row">
                      <input
                        value={place}
                        onChange={(e) => setPlaces(places.map((item, i) => (i === index ? e.target.value : item)))}
                      />
                      <button type="button" className="ghost" onClick={() => setPlaces(places.filter((_, i) => i !== index))}>
                        删
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <button type="button" className="wi-add" onClick={() => setPlaces([...places, ''])}>
                加一个地点
              </button>
              <button
                type="button"
                className="wi-save"
                onClick={() => void persist({ places: places.map((item) => item.trim()).filter(Boolean) })}
              >
                保存地点
              </button>
            </>
          ) : null}
          {tab === 'resident' ? (
            <>
              <h2>居民</h2>
              <p className="note">只展示。改人去角色 App。身份仍是你自己。</p>
              <div className="wi-people">
                <p>
                  <b>身份 · {identity?.name.trim() || '进入后再决定'}</b>
                </p>
                {characters.map((character) => (
                  <button key={character.id} type="button" onClick={() => onOpenRoster(character.id)}>
                    <b>{character.name}</b>
                    <span>打开角色</span>
                  </button>
                ))}
                {characters.length === 0 ? <p className="note">还没有写入角色。</p> : null}
              </div>
            </>
          ) : null}
          {tab === 'clue' ? (
            <>
              <h2>线索</h2>
              <p className="note">世界书条目。关键词命中才会进对话。</p>
              <ul className="wi-list">
                {lore.map((entry, index) => (
                  <li key={entry.id}>
                    <label>
                      关键词（用顿号或逗号分开）
                      <input
                        value={entry.keys.join('、')}
                        onChange={(e) =>
                          setLore(
                            lore.map((item, i) =>
                              i === index
                                ? { ...item, keys: e.target.value.split(/[、,，]/).map((k) => k.trim()).filter(Boolean) }
                                : item,
                            ),
                          )
                        }
                      />
                    </label>
                    <div className="row">
                      <textarea
                        value={entry.content}
                        onChange={(e) =>
                          setLore(lore.map((item, i) => (i === index ? { ...item, content: e.target.value } : item)))
                        }
                      />
                      <button type="button" className="ghost" onClick={() => setLore(lore.filter((_, i) => i !== index))}>
                        删
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="wi-add"
                onClick={() => setLore([...lore, { id: newId(), keys: [], content: '', ai: false }])}
              >
                加一条线索
              </button>
              <button
                type="button"
                className="wi-save"
                onClick={() =>
                  void persist({
                    loreEntries: lore
                      .map((entry) => ({ ...entry, content: entry.content.trim(), keys: entry.keys.filter(Boolean) }))
                      .filter((entry) => entry.content || entry.keys.length),
                  })
                }
              >
                保存线索
              </button>
            </>
          ) : null}
          {tab === 'name' || tab === 'bg' || tab === 'rule' ? (
            <p className="wi-era">{engineSummary(world.timeEngine)}</p>
          ) : null}
        </section>
      </div>
    </section>
  );
}
