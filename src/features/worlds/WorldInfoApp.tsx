import { useMemo, useState, type CSSProperties } from 'react';
import type { CharacterRecord, WorldIdentity, WorldRecord } from '../../data/db';
import { putWorld } from '../../data/worldRepository';
import { engineSummary } from './timeEngine';
import './world-info.css';

const TABS = [
  ['name', '名称', 'Name', '给世界一个名字。每个字会被拆成墨块、描边、点阵。'],
  ['era', '纪年', 'Era', '时间引擎只在世界时钟里改。这里只看摘要。'],
  ['rule', '规则', 'Rules', '这个世界怎么运转。不是历法，也不是海报推杆。'],
  ['place', '地点', 'Places', '地点是点。写进来后会出现在构成海报上。'],
  ['resident', '居民', 'Residents', '居民是方块。改人去角色 App。'],
  ['clue', '线索', 'Clues', '线索是红星。关键词命中才会进对话。'],
] as const;

function newId() {
  return crypto.randomUUID();
}

function worldNo(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 900;
  return `No-${String((name ? h : 0) + 100).padStart(3, '0')}`;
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
  const [placeDraft, setPlaceDraft] = useState('');
  const [lore, setLore] = useState((world.loreEntries ?? []).map((entry) => ({ ...entry, keys: [...entry.keys] })));
  const [clueKey, setClueKey] = useState('');
  const [clueBody, setClueBody] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const chars = [...(name.trim() || '虚无')].slice(0, 6);
  const filled = [
    Boolean(world.name.trim()),
    Boolean(world.timeEngine),
    Boolean(world.rules?.trim() || world.description?.trim()),
    (world.places?.length ?? 0) > 0,
    characters.length > 0,
    (world.loreEntries?.length ?? 0) > 0,
  ];
  const filledCount = filled.filter(Boolean).length;
  const current = TABS.find((item) => item[0] === tab) ?? TABS[0];
  const eraLine = engineSummary(world.timeEngine);
  const no = worldNo(world.name);

  const marks = useMemo(() => {
    const items: Array<{ k: 'place' | 'resident' | 'clue'; t: string }> = [
      ...places.filter(Boolean).map((t) => ({ k: 'place' as const, t })),
      ...characters.map((c) => ({ k: 'resident' as const, t: c.name })),
      ...lore.filter((e) => e.content.trim()).map((e) => ({ k: 'clue' as const, t: e.keys[0] || e.content.slice(0, 6) })),
    ];
    return items.map((item, i) => ({
      ...item,
      x: 18 + ((i * 37) % 64),
      y: 42 + ((i * 23) % 48),
    }));
  }, [places, characters, lore]);

  async function persist(patch: Partial<WorldRecord>, note = '已写入') {
    setBusy(true);
    try {
      const next = { ...world, ...patch, updatedAt: Date.now() };
      await putWorld(next);
      onWorld(next);
      setToast(note);
      window.setTimeout(() => setToast(''), 1800);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="wi" aria-label="世界">
      <div className="wi-gh" aria-hidden="true">
        {current[1][0]}
      </div>
      <button className="wi-x" type="button" onClick={onClose} aria-label="关闭" />
      <div className="wi-app">
        <header className="wi-top">
          <div className="wi-brand">
            <b>世界</b>
            <i>world information</i>
          </div>
          <div className="wi-clk">
            <b>
              <i />
              {world.name.trim() || '未名'}
            </b>
            <span>
              成形 {filledCount} / 6
            </span>
          </div>
        </header>
        <div className="wi-pw">
          <div className="wi-poster">
            <div className="wi-bgd" aria-hidden="true">
              <i className="wi-b1" />
              <i className="wi-b2" />
              <i className="wi-b4" />
              <i className="wi-b3" />
            </div>
            <h1 className={`wi-ti${name.trim() ? '' : ' empty'}`} style={{ '--n': Math.max(chars.length, 2) } as CSSProperties}>
              {chars.map((ch, i) => (
                <span key={`${ch}${i}`} className={`wi-t${i % 3} n`}>
                  {ch}
                </span>
              ))}
            </h1>
            <svg className="wi-marks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {marks.map((item) =>
                item.k === 'place' ? (
                  <g key={item.t + item.x} transform={`translate(${item.x} ${item.y})`}>
                    <circle r="1.4" fill="currentColor" />
                    <circle r="3" fill="none" stroke="currentColor" strokeDasharray="1.2 1.6" />
                  </g>
                ) : item.k === 'resident' ? (
                  <g key={item.t + item.x} transform={`translate(${item.x} ${item.y})`}>
                    <rect x="-2" y="-2" width="4" height="4" fill="var(--paper)" stroke="currentColor" />
                  </g>
                ) : (
                  <g key={item.t + item.x} transform={`translate(${item.x} ${item.y}) rotate(45)`}>
                    <rect x="-1.4" y="-1.4" width="2.8" height="2.8" fill="var(--red)" />
                  </g>
                ),
              )}
            </svg>
            <p className="wi-meta">
              {no} · {eraLine}
              <br />
              {description.trim() || '尚无一句话'}
            </p>
            <div className={`wi-stamp${filledCount === 6 ? ' on' : ''}`}>
              世界成立
              <small>{no}</small>
            </div>
          </div>
        </div>
        <nav className="wi-rail" role="tablist" aria-label="世界信息分类">
          {TABS.map(([id, zh], i) => (
            <button
              key={id}
              type="button"
              role="tab"
              className={filled[i] ? 'ok' : ''}
              aria-selected={tab === id}
              onClick={() => setTab(id)}
            >
              <i className="wi-nd" />
              <span>{zh}</span>
            </button>
          ))}
        </nav>
        <main className="wi-panel">
          <div className="wi-pn" key={tab}>
            <header className="wi-ph">
              <h2>{current[1]}</h2>
              <i>{current[2]}</i>
              <span>
                {tab === 'place' ? `${places.filter(Boolean).length}` : tab === 'resident' ? `${characters.length}` : tab === 'clue' ? `${lore.length}` : ''}
              </span>
            </header>
            <p className="wi-ds">{current[3]}</p>

            {tab === 'name' ? (
              <>
                <label className="wi-lab" htmlFor="wi-nm">
                  世界名
                </label>
                <input className="wi-fld" id="wi-nm" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
                <label className="wi-lab" htmlFor="wi-tg">
                  一句话 / 背景
                </label>
                <input className="wi-fld sm" id="wi-tg" value={description} onChange={(e) => setDescription(e.target.value)} />
                <div className="wi-row">
                  <button
                    className="wi-btn go"
                    type="button"
                    disabled={busy}
                    onClick={() => void persist({ name: name.trim() || '未名', description: description.trim() })}
                  >
                    写入名称
                  </button>
                </div>
              </>
            ) : null}

            {tab === 'era' ? (
              <>
                <p className="wi-era">{eraLine}</p>
                <p className="wi-ds">时间只在世界时钟里改。这里不搬推杆。</p>
              </>
            ) : null}

            {tab === 'rule' ? (
              <>
                <label className="wi-lab" htmlFor="wi-rule">
                  规则
                </label>
                <textarea className="wi-ta" id="wi-rule" value={rules} onChange={(e) => setRules(e.target.value)} />
                <div className="wi-row">
                  <button className="wi-btn go" type="button" disabled={busy} onClick={() => void persist({ rules: rules.trim() })}>
                    写入规则
                  </button>
                </div>
              </>
            ) : null}

            {tab === 'place' ? (
              <>
                <div className="wi-add">
                  <input
                    className="wi-fld sm"
                    value={placeDraft}
                    placeholder="地点名"
                    onChange={(e) => setPlaceDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (placeDraft.trim()) setPlaces([...places, placeDraft.trim()]);
                        setPlaceDraft('');
                      }
                    }}
                  />
                  <button
                    className="wi-btn go"
                    type="button"
                    onClick={() => {
                      if (placeDraft.trim()) setPlaces([...places, placeDraft.trim()]);
                      setPlaceDraft('');
                    }}
                  >
                    放入
                  </button>
                </div>
                <ul className="wi-ls">
                  {places.map((place, index) => (
                    <li key={`${place}-${index}`}>
                      <span className="wi-ic place" />
                      <b>{place}</b>
                      <button className="wi-xbtn" type="button" aria-label={`移除 ${place}`} onClick={() => setPlaces(places.filter((_, i) => i !== index))}>
                        ×
                      </button>
                    </li>
                  ))}
                  {places.length === 0 ? <li className="em">还是空的。写一个再放入。</li> : null}
                </ul>
                <div className="wi-row">
                  <button
                    className="wi-btn go"
                    type="button"
                    disabled={busy}
                    onClick={() => void persist({ places: places.map((item) => item.trim()).filter(Boolean) })}
                  >
                    保存地点
                  </button>
                </div>
              </>
            ) : null}

            {tab === 'resident' ? (
              <ul className="wi-ls">
                <li>
                  <span className="wi-ic resident" />
                  <b>身份 · {identity?.name.trim() || '进入后再决定'}</b>
                </li>
                {characters.map((character) => (
                  <li key={character.id}>
                    <span className="wi-ic resident" />
                    <button type="button" onClick={() => onOpenRoster(character.id)}>
                      <b>{character.name}</b>
                    </button>
                    <span className="em">打开角色</span>
                  </li>
                ))}
                {characters.length === 0 ? <li className="em">还没有写入角色。</li> : null}
              </ul>
            ) : null}

            {tab === 'clue' ? (
              <>
                <label className="wi-lab">关键词</label>
                <input className="wi-fld sm" value={clueKey} onChange={(e) => setClueKey(e.target.value)} placeholder="用顿号分开" />
                <label className="wi-lab">内容</label>
                <textarea className="wi-ta" value={clueBody} onChange={(e) => setClueBody(e.target.value)} />
                <div className="wi-row">
                  <button
                    className="wi-btn go"
                    type="button"
                    onClick={() => {
                      if (!clueBody.trim() && !clueKey.trim()) return;
                      setLore([
                        ...lore,
                        {
                          id: newId(),
                          keys: clueKey.split(/[、,，]/).map((k) => k.trim()).filter(Boolean),
                          content: clueBody.trim(),
                          ai: false,
                        },
                      ]);
                      setClueKey('');
                      setClueBody('');
                    }}
                  >
                    放入
                  </button>
                </div>
                <ul className="wi-ls">
                  {lore.map((entry) => (
                    <li key={entry.id}>
                      <span className="wi-ic clue" />
                      <b>{entry.keys.join(' / ') || entry.content.slice(0, 12)}</b>
                      <button className="wi-xbtn" type="button" onClick={() => setLore(lore.filter((item) => item.id !== entry.id))}>
                        ×
                      </button>
                    </li>
                  ))}
                  {lore.length === 0 ? <li className="em">还没有线索。</li> : null}
                </ul>
                <div className="wi-row">
                  <button
                    className="wi-btn go"
                    type="button"
                    disabled={busy}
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
                </div>
              </>
            ) : null}
          </div>
        </main>
      </div>
      <p className={`wi-toast${toast ? ' on' : ''}`}>{toast}</p>
    </section>
  );
}
