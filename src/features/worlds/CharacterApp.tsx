import { useMemo, useRef, useState } from 'react';
import type { CharacterKind, CharacterRecord, CharacterRelation, WorldRecord } from '../../data/db';
import { deleteCharacter, putCharacter } from '../../data/characterRepository';
import { listWorldCharacters } from '../../data/worldRepository';
import { prepareImage, savePreparedImage } from '../../services/media/imageStorage';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import { SvgIcon } from '../../components/SvgIcon';
import './character-app.css';

function kindLabel(kind?: CharacterKind) {
  return kind === 'npc' ? 'NPC' : '角色';
}

function Avatar({ worldId, character }: { worldId: string; character: Pick<CharacterRecord, 'name' | 'avatarMediaId'> }) {
  const url = useImageObjectUrl(worldId, character.avatarMediaId, true);
  return (
    <i className="ch-av" aria-hidden="true">
      {url ? <img src={url} alt="" /> : <span>{(character.name.trim() || '未').slice(0, 1)}</span>}
    </i>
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
  const current = characters.find((row) => row.id === openId);
  const editing = openId === 'new' || Boolean(current);

  return (
    <section className="ch-app" aria-label="角色">
      <div className="ch-wrap">
        <div className="ch-micro">
          <button type="button" onClick={onClose} aria-label="关闭">
            <SvgIcon name="close" />
            关闭
          </button>
          {editing ? (
            <button type="button" onClick={() => setOpenId('')}>
              名单
            </button>
          ) : null}
          <span className="r">角色</span>
          <span>{world.name.trim() || '未名'}</span>
          <span>身份不在这里改</span>
        </div>
        {editing ? (
          <Editor
            worldId={world.id}
            existing={openId === 'new' ? undefined : current}
            createKind={createKind}
            others={characters.filter((row) => row.id !== current?.id)}
            onDone={async () => {
              onCharacters(await listWorldCharacters(world.id));
              setOpenId('');
            }}
            onCancel={() => setOpenId('')}
          />
        ) : (
          <>
            <h1>居民</h1>
            <p className="ch-lede">新角色和 NPC 只在这里写。世界 App 只展示并链过来。</p>
            <div className="ch-actions">
              <button
                type="button"
                onClick={() => {
                  setCreateKind('character');
                  setOpenId('new');
                }}
              >
                新角色
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateKind('npc');
                  setOpenId('new');
                }}
              >
                新 NPC
              </button>
            </div>
            {characters.length === 0 ? <p className="ch-empty">这个世界还没有人。</p> : null}
            <ul className="ch-list">
              {characters.map((character) => (
                <li key={character.id}>
                  <button type="button" onClick={() => setOpenId(character.id)}>
                    <span className="who">
                      <Avatar worldId={world.id} character={character} />
                      <b>{character.name}</b>
                    </span>
                    <span>{kindLabel(character.kind)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Editor({
  worldId,
  existing,
  createKind,
  others,
  onDone,
  onCancel,
}: {
  worldId: string;
  existing?: CharacterRecord;
  createKind: CharacterKind;
  others: CharacterRecord[];
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<CharacterKind>(existing?.kind ?? createKind);
  const [appearance, setAppearance] = useState(existing?.appearance ?? '');
  const [background, setBackground] = useState(
    existing?.background ?? (existing && !existing.appearance ? existing.profile : '') ?? '',
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [relations, setRelations] = useState<CharacterRelation[]>(existing?.relations?.length ? existing.relations : []);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null | undefined>(existing?.avatarMediaId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preview = useImageObjectUrl(worldId, avatarMediaId || undefined, false);
  const relationTargets = useMemo(() => others.map((row) => row.name).filter(Boolean), [others]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await putCharacter({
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
      await onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法保存角色。');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    if (!window.confirm(`删除「${existing.name}」？对话和该角色私有条目会一起去掉。`)) return;
    setBusy(true);
    try {
      await deleteCharacter(worldId, existing.id);
      await onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法删除。');
      setBusy(false);
    }
  }

  async function onFile(file?: File) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const prepared = await prepareImage(file);
      const record = await savePreparedImage(worldId, prepared);
      setAvatarMediaId(record.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '图片无法使用。');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <form
      className="ch-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h1>{existing ? existing.name || '未命名' : kind === 'npc' ? '新 NPC' : '新角色'}</h1>
      <label>
        名称
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label>
        类型
        <select value={kind} onChange={(e) => setKind(e.target.value as CharacterKind)}>
          <option value="character">角色</option>
          <option value="npc">NPC</option>
        </select>
      </label>
      <label>
        画像
        <input ref={fileRef} type="file" accept="image/*" onChange={(e) => void onFile(e.target.files?.[0])} />
      </label>
      {preview ? <img className="ch-av" src={preview} alt="" /> : null}
      {avatarMediaId ? (
        <button type="button" className="ghost" onClick={() => setAvatarMediaId(null)}>
          去掉画像
        </button>
      ) : null}
      <label>
        外貌
        <textarea value={appearance} onChange={(e) => setAppearance(e.target.value)} />
      </label>
      <label>
        身份与背景
        <textarea value={background} onChange={(e) => setBackground(e.target.value)} />
      </label>
      <label>
        补充
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <p className="ch-lede">关系写在本世界其他人身上。没有名单也可以手写名字。</p>
      {relations.map((row, index) => (
        <div className="ch-rel" key={index}>
          <label>
            对方
            <input
              list="ch-rel-names"
              value={row.to}
              onChange={(e) => setRelations(relations.map((item, i) => (i === index ? { ...item, to: e.target.value } : item)))}
            />
          </label>
          <label>
            关系
            <input
              value={row.label}
              onChange={(e) => setRelations(relations.map((item, i) => (i === index ? { ...item, label: e.target.value } : item)))}
            />
          </label>
          <button type="button" className="ghost" onClick={() => setRelations(relations.filter((_, i) => i !== index))}>
            删
          </button>
        </div>
      ))}
      <datalist id="ch-rel-names">
        {relationTargets.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <button type="button" className="ghost" onClick={() => setRelations([...relations, { to: '', label: '' }])}>
        加一条关系
      </button>
      {error ? <p className="ch-lede">{error}</p> : null}
      <div className="row">
        <button type="submit" className="save" disabled={busy}>
          写入
        </button>
        <button type="button" className="ghost" onClick={onCancel}>
          取消
        </button>
        {existing ? (
          <button type="button" className="danger" onClick={() => void remove()} disabled={busy}>
            删除
          </button>
        ) : null}
      </div>
    </form>
  );
}
