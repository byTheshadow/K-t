import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { CharacterKind, CharacterRecord, CharacterRelation, PrivateEntry, WorldRecord } from '../../data/db';
import { deleteCharacter, patchUserInsight, putCharacter } from '../../data/characterRepository';
import { deleteMemory, listMemories, putMemory } from '../../data/memoryRepository';
import { listWorldCharacters } from '../../data/worldRepository';
import { prepareImage, savePreparedImage } from '../../services/media/imageStorage';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import './character-app.css';

function pad(n: number) {
  return String(n).padStart(2, '0');
}
function kindLabel(kind?: CharacterKind) {
  return kind === 'npc' ? 'NPC' : '角色';
}
function glyph(name: string) {
  const t = name.trim();
  return t ? [...t][0] : '未';
}
function blurb(row: CharacterRecord) {
  return ((row.background || row.appearance || '').split('\n')[0] || '').trim();
}

function Face({
  worldId,
  mediaId,
  name,
  size,
}: {
  worldId: string;
  mediaId?: string;
  name: string;
  size: 'sm' | 'lg';
}) {
  const url = useImageObjectUrl(worldId, mediaId, size === 'sm');
  return (
    <>
      <span className="cp-o" />
      <span className="cp-hat" />
      {url ? <img className="cp-img" src={url} alt="" /> : <span className={`cp-gl ${size}`}>{glyph(name)}</span>}
      <span className="cp-xh" />
    </>
  );
}

export function CharacterApp({
  world,
  characters,
  focusId,
  onCharacters,
  onClose,
}: {
  world: WorldRecord;
  characters: CharacterRecord[];
  focusId?: string;
  onCharacters: (rows: CharacterRecord[]) => void;
  onClose: () => void;
}) {
  const [openId, setOpenId] = useState<string | 'new' | ''>(focusId || '');
  const [createKind, setCreateKind] = useState<CharacterKind>('character');
  const [hitId, setHitId] = useState('');
  const current = characters.find((row) => row.id === openId);
  const editing = openId === 'new' || Boolean(current);
  const count = pad(characters.length);
  const worldName = world.name.trim() || '未名';

  function closeChrome() {
    if (editing) setOpenId('');
    else onClose();
  }

  return (
    <section className="cp" role="dialog" aria-modal="true" aria-label="角色">
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <path id="cp-sp" d="M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z" />
          <path
            id="cp-rp"
            fillRule="evenodd"
            d="M10 100a210 36 0 1 0 420 0a210 36 0 1 0 -420 0Z M52 100a168 22 0 1 0 336 0a168 22 0 1 0 -336 0Z"
          />
          <g id="cp-rr">
            <g transform="rotate(-8 220 100)">
              <g fill="currentColor">
                <use href="#cp-rp" y="3" />
                <use href="#cp-rp" y="6" />
                <use href="#cp-rp" y="9" />
              </g>
              <use href="#cp-rp" fill="var(--red)" stroke="currentColor" strokeWidth="1" />
            </g>
          </g>
        </defs>
      </svg>
      <div className="cp-deco" aria-hidden="true">
        <div className="ht b" />
        <div className="ht" />
        <i className="vl" />
        <svg className="st k" style={{ '--s': '46px', right: '12%', top: '44%' } as CSSProperties} viewBox="0 0 100 100">
          <use href="#cp-sp" />
        </svg>
        <svg className="st r" style={{ '--s': '20px', left: '46%', top: '11%', animationDelay: '-2s' } as CSSProperties} viewBox="0 0 100 100">
          <use href="#cp-sp" />
        </svg>
        <i className="cm a" />
        <i className="cm b" />
        <i className="cm c" />
        <i className="cm d" />
      </div>
      <button className="cp-x" type="button" onClick={closeChrome} aria-label="关闭">
        <i />
      </button>
      <header className="cp-top">
        <p className="cp-lb">
          <span>{worldName}</span>
        </p>
        {editing ? (
          <div className="cp-hero ed">
            <p className="micro">
              <span className="r">No-{pad((current ? characters.findIndex((row) => row.id === current.id) : characters.length) + 1)}</span>
              <span>{kindLabel(current?.kind ?? createKind)}</span>
            </p>
            <h1 className="cp-h1e" data-text={current ? current.name.trim() || '未命名' : createKind === 'npc' ? '新 NPC' : '新角色'}>
              {current ? current.name.trim() || '未命名' : createKind === 'npc' ? '新 NPC' : '新角色'}
            </h1>
          </div>
        ) : (
          <div className="cp-hero">
            <div className="cp-hw">
              <svg className="cp-ring bk" viewBox="0 0 440 200" preserveAspectRatio="none" aria-hidden="true">
                <use href="#cp-rr" />
              </svg>
              <h1 className="cp-h1">角色</h1>
              <svg className="cp-ring fr" viewBox="0 0 440 200" preserveAspectRatio="none" aria-hidden="true">
                <use href="#cp-rr" />
              </svg>
            </div>
            <div className="cp-num" aria-hidden="true" data-t={count}>
              <b>{count}</b>
            </div>
          </div>
        )}
        <p className="cp-note">身份不在这里改</p>
      </header>

      {editing ? (
        <Editor
          worldId={world.id}
          existing={openId === 'new' ? undefined : current}
          createKind={createKind}
          index={current ? characters.findIndex((row) => row.id === current.id) : characters.length}
          others={characters.filter((row) => row.id !== current?.id)}
          onCancel={() => setOpenId('')}
          onSaved={async (id) => {
            onCharacters(await listWorldCharacters(world.id));
            setHitId(id);
            setOpenId('');
          }}
          onDeleted={async () => {
            onCharacters(await listWorldCharacters(world.id));
            setOpenId('');
          }}
        />
      ) : (
        <main className="cp-main cp-v in">
          <section aria-labelledby="rsH">
            <div className="cp-sh">
              <h2 className="h2" id="rsH">
                居民
              </h2>
              <div className="cp-bt">
                <button
                  className="btn go mk"
                  type="button"
                  onClick={() => {
                    setCreateKind('character');
                    setOpenId('new');
                  }}
                >
                  新角色
                </button>
                <button
                  className="btn line"
                  type="button"
                  onClick={() => {
                    setCreateKind('npc');
                    setOpenId('new');
                  }}
                >
                  新 NPC
                </button>
              </div>
            </div>
            <p className="cp-hint">新角色和 NPC 只在这里写。世界 App 只展示并链过来。</p>
            {characters.length ? (
              <ol className="rs" aria-labelledby="rsH">
                {characters.map((character, index) => {
                  const nm = character.name.trim();
                  const sub = blurb(character);
                  return (
                    <li key={character.id} style={{ '--i': index } as CSSProperties}>
                      <button
                        className={`rw${hitId === character.id ? ' hit' : ''}`}
                        type="button"
                        onClick={() => setOpenId(character.id)}
                      >
                        <span className="rw-n" aria-hidden="true">
                          No-{pad(index + 1)}
                        </span>
                        <span className="rw-av" aria-hidden="true">
                          <Face worldId={world.id} mediaId={character.avatarMediaId} name={character.name} size="sm" />
                        </span>
                        <span className="rw-b">
                          <b className={`rw-nm${nm ? '' : ' nil'}`}>{nm || '未命名'}</b>
                          {sub ? <small>{sub}</small> : null}
                        </span>
                        <span className={`rw-ty ${character.kind === 'npc' ? 'npc' : 'ch'}`}>{kindLabel(character.kind)}</span>
                        <i className="rw-ar" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="cp-empty">
                <div className="cp-iso" aria-hidden="true">
                  <div className="cp-iw">
                    <i style={{ '--z': '0px' } as CSSProperties} />
                    <i style={{ '--z': '30px' } as CSSProperties} />
                    <i style={{ '--z': '60px' } as CSSProperties} />
                    <i style={{ '--z': '92px' } as CSSProperties} />
                  </div>
                </div>
                <p className="cp-et">这个世界还没有人。</p>
              </div>
            )}
          </section>
        </main>
      )}
    </section>
  );
}

function Editor({
  worldId,
  existing,
  createKind,
  index,
  others,
  onCancel,
  onSaved,
  onDeleted,
}: {
  worldId: string;
  existing?: CharacterRecord;
  createKind: CharacterKind;
  index: number;
  others: CharacterRecord[];
  onCancel: () => void;
  onSaved: (id: string) => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<CharacterKind>(existing?.kind ?? createKind);
  const [appearance, setAppearance] = useState(existing?.appearance ?? '');
  const [background, setBackground] = useState(
    existing?.background ?? (existing && !existing.appearance ? existing.profile : '') ?? '',
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [relations, setRelations] = useState<CharacterRelation[]>(existing?.relations?.length ? [...existing.relations] : []);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null | undefined>(existing?.avatarMediaId);
  const [busy, setBusy] = useState(false);
  const [saveErr, setSaveErr] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const [delErr, setDelErr] = useState(false);
  const [drag, setDrag] = useState(false);
  const peers = useMemo(() => others.map((row) => row.name).filter(Boolean), [others]);

  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLTextAreaElement>('.cp .ta');
    nodes.forEach((node) => {
      node.style.height = 'auto';
      node.style.height = `${Math.min(node.scrollHeight + 2, window.innerHeight * 0.6)}px`;
    });
  }, [appearance, background, notes]);

  async function save() {
    setBusy(true);
    setSaveErr(false);
    try {
      const row = await putCharacter({
        id: existing?.id,
        worldId,
        name,
        kind,
        appearance,
        background,
        notes,
        relations,
        avatarMediaId: avatarMediaId === null ? null : avatarMediaId,
      });
      await onSaved(row.id);
    } catch {
      setSaveErr(true);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setBusy(true);
    setDelErr(false);
    try {
      await deleteCharacter(worldId, existing.id);
      await onDeleted();
    } catch {
      setDelErr(true);
      setBusy(false);
    }
  }

  async function takeFile(file?: File) {
    if (!file) return;
    setImgErr(false);
    setBusy(true);
    try {
      const prepared = await prepareImage(file);
      const record = await savePreparedImage(worldId, prepared);
      setAvatarMediaId(record.id);
    } catch {
      setImgErr(true);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <form
      className="cp-form cp-v in"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="cp-ed">
        <div className="f name">
          <label className="f-lb" htmlFor="fN">
            <span className="i">01</span>名称
          </label>
          <input className="in nm" id="fN" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <fieldset className="f type">
          <legend>
            <span className="f-lb" style={{ marginBottom: 8 }}>
              <span className="i">02</span>类型
            </span>
          </legend>
          <div className="cp-seg">
            <label>
              <input className="vh" type="radio" name="ty" checked={kind !== 'npc'} onChange={() => setKind('character')} />
              <span>角色</span>
            </label>
            <label>
              <input className="vh" type="radio" name="ty" checked={kind === 'npc'} onChange={() => setKind('npc')} />
              <span>NPC</span>
            </label>
          </div>
        </fieldset>
        <div className="f pt">
          <div className="f-lb">
            <span className="i">03</span>
            <span id="ptLb">画像</span>
            {avatarMediaId ? (
              <button className="lnk" type="button" onClick={() => setAvatarMediaId(null)}>
                去掉画像
              </button>
            ) : null}
          </div>
          <label
            className={`cp-pf${drag ? ' drag' : ''}`}
            htmlFor="ptFile"
            onDragOver={(event) => {
              event.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDrag(false);
              void takeFile(event.dataTransfer.files[0]);
            }}
          >
            <div className="clip">
              <Face worldId={worldId} mediaId={avatarMediaId || undefined} name={name} size="lg" />
            </div>
            <span className="no" aria-hidden="true">
              No-{pad(index + 1)}
            </span>
            <span className="plus" aria-hidden="true" />
            <input
              ref={fileRef}
              className="vh"
              type="file"
              id="ptFile"
              accept="image/*"
              aria-labelledby="ptLb"
              onChange={(e) => void takeFile(e.target.files?.[0])}
            />
          </label>
          {imgErr ? (
            <p className="cp-err" role="alert">
              图片无法使用。
            </p>
          ) : null}
        </div>
        <div className="f look">
          <label className="f-lb" htmlFor="fL">
            <span className="i">04</span>外貌
          </label>
          <textarea className="ta" id="fL" rows={3} value={appearance} onChange={(e) => setAppearance(e.target.value)} />
        </div>
        <div className="f bio">
          <label className="f-lb" htmlFor="fB">
            <span className="i">05</span>身份与背景
          </label>
          <textarea className="ta l" id="fB" rows={6} value={background} onChange={(e) => setBackground(e.target.value)} />
        </div>
        <div className="f extra">
          <label className="f-lb" htmlFor="fX">
            <span className="i">06</span>补充
          </label>
          <textarea className="ta" id="fX" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {existing ? (
          <MemoryBlock worldId={worldId} characterId={existing.id} insight={existing.userInsight ?? ''} />
        ) : null}
        <section className="f rel" aria-labelledby="relH">
          <div className="rel-h">
            <h2 className="h2" id="relH" style={{ fontSize: 18 }}>
              关系
            </h2>
          </div>
          <p className="cp-hint sm">关系写在本世界其他人身上。没有名单也可以手写名字。</p>
          <ul className="rls">
            {relations.map((row, i) => (
              <li className="rl" key={i}>
                <i className="pin" aria-hidden="true" />
                {i < relations.length - 1 ? (
                  <svg className="th" viewBox="0 0 11 100" preserveAspectRatio="none" aria-hidden="true">
                    <path className="t0" d="M5.5 0C-6 30 17 70 5.5 100" />
                    <path className="t1" d="M5.5 0C-6 30 17 70 5.5 100" />
                    <path className="t2" d="M5.5 0C-6 30 17 70 5.5 100" />
                  </svg>
                ) : null}
                <div className="rl-f">
                  <label htmlFor={`rt${i}`}>对方</label>
                  <input
                    className="in sm"
                    id={`rt${i}`}
                    list="cp-peers"
                    autoComplete="off"
                    value={row.to}
                    onChange={(e) => setRelations(relations.map((item, n) => (n === i ? { ...item, to: e.target.value } : item)))}
                  />
                </div>
                <div className="rl-f">
                  <label htmlFor={`rr${i}`}>关系</label>
                  <input
                    className="in sm"
                    id={`rr${i}`}
                    autoComplete="off"
                    value={row.label}
                    onChange={(e) => setRelations(relations.map((item, n) => (n === i ? { ...item, label: e.target.value } : item)))}
                  />
                </div>
                <button className="rl-d" type="button" onClick={() => setRelations(relations.filter((_, n) => n !== i))}>
                  删
                </button>
              </li>
            ))}
          </ul>
          <datalist id="cp-peers">
            {peers.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
          <button className="btn line sm rl-add" type="button" onClick={() => setRelations([...relations, { to: '', label: '' }])}>
            加一条关系
          </button>
        </section>
      </div>
      <div className="cp-act">
        {saveErr ? (
          <p className="cp-err" role="alert">
            无法保存角色。
          </p>
        ) : null}
        {existing ? (
          <button className="btn dng" type="button" onClick={() => setAskDel(true)} disabled={busy}>
            删除
          </button>
        ) : null}
        <span className="sp" />
        <button className="btn ghost" type="button" onClick={onCancel}>
          取消
        </button>
        <button className="btn go mk" type="submit" aria-busy={busy}>
          写入
        </button>
      </div>
      {askDel && existing ? (
        <div className="cp-dlg">
          <div className="cp-dbox" role="alertdialog" aria-modal="true">
            <h4>删除「{existing.name.trim() || '未命名'}」？</h4>
            <p>对话和该角色私有条目会一起去掉。</p>
            {delErr ? (
              <p className="cp-err" role="alert">
                无法删除。
              </p>
            ) : null}
            <div className="cp-da">
              <button className="btn line" type="button" onClick={() => setAskDel(false)}>
                取消
              </button>
              <button className="btn dng fill" type="button" onClick={() => void remove()} aria-busy={busy}>
                删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}

function MemoryBlock({
  worldId,
  characterId,
  insight,
}: {
  worldId: string;
  characterId: string;
  insight: string;
}) {
  const [rows, setRows] = useState<PrivateEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [view, setView] = useState(insight);

  useEffect(() => {
    setView(insight);
  }, [insight]);

  useEffect(() => {
    void listMemories(worldId, characterId).then(setRows);
  }, [worldId, characterId]);

  async function add() {
    const content = draft.trim();
    if (!content) return;
    await putMemory({ worldId, characterId, content });
    setDraft('');
    setRows(await listMemories(worldId, characterId));
  }

  async function save(row: PrivateEntry, content: string) {
    await putMemory({ id: row.id, worldId, characterId, content, keywords: row.keywords });
    setRows(await listMemories(worldId, characterId));
  }

  async function remove(id: string) {
    await deleteMemory(worldId, characterId, id);
    setRows(await listMemories(worldId, characterId));
  }

  return (
    <section className="f extra" aria-labelledby="memH">
      <div className="f-lb">
        <span className="i">07</span>
        <span id="memH">记忆</span>
      </div>
      <p className="cp-hint sm">对用户的理解会在聊天里自己改写。记忆和反思同一轮落下，不另打模型。</p>
      <label className="f-lb" htmlFor="ins">
        对用户的理解
      </label>
      <textarea
        className="ta"
        id="ins"
        rows={4}
        value={view}
        onChange={(event) => setView(event.target.value)}
        onBlur={() => {
          if (view.trim() !== insight.trim()) void patchUserInsight(worldId, characterId, view);
        }}
      />
      <p className="cp-hint sm">下面是落下的事实与反思，可改可删。</p>
      <ul className="rls">
        {rows.map((row) => (
          <li className="rl" key={row.id}>
            <textarea
              className="ta"
              rows={2}
              defaultValue={row.content}
              onBlur={(event) => {
                const next = event.target.value.trim();
                if (next && next !== row.content) void save(row, next);
              }}
            />
            <button className="rl-d" type="button" onClick={() => void remove(row.id)}>
              删
            </button>
          </li>
        ))}
      </ul>
      <textarea className="ta" rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="手写一条记忆" />
      <button className="btn line sm rl-add" type="button" onClick={() => void add()}>
        加上这条
      </button>
    </section>
  );
}
