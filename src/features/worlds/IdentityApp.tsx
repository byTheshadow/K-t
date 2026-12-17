import { useEffect, useRef, useState } from 'react';
import type { WorldIdentity, WorldRecord } from '../../data/db';
import { ensureWorldIdentity, putWorldIdentity } from '../../data/worldRepository';
import { prepareImage, savePreparedImage } from '../../services/media/imageStorage';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import './identity-app.css';

function glyph(name: string) {
  const t = name.trim();
  return t ? [...t][0] : '你';
}

export function IdentityApp({
  world,
  identity,
  onIdentity,
  onClose,
}: {
  world: WorldRecord;
  identity?: WorldIdentity;
  onIdentity: (next: WorldIdentity) => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(identity?.name ?? '');
  const [profile, setProfile] = useState(identity?.profile ?? '');
  const [notes, setNotes] = useState(identity?.notes ?? '');
  const [avatarMediaId, setAvatarMediaId] = useState<string | null | undefined>(identity?.avatarMediaId);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [imgErr, setImgErr] = useState(false);
  const url = useImageObjectUrl(world.id, avatarMediaId || undefined, false);

  useEffect(() => {
    let alive = true;
    void ensureWorldIdentity(world.id).then((row) => {
      if (!alive) return;
      onIdentity(row);
      setName(row.name);
      setProfile(row.profile);
      setNotes(row.notes ?? '');
      setAvatarMediaId(row.avatarMediaId);
    });
    return () => {
      alive = false;
    };
  }, [world.id]);

  async function takeFile(file?: File) {
    if (!file) return;
    setImgErr(false);
    setBusy(true);
    try {
      const record = await savePreparedImage(world.id, await prepareImage(file));
      setAvatarMediaId(record.id);
    } catch {
      setImgErr(true);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      const next = await putWorldIdentity({
        worldId: world.id,
        name,
        profile,
        notes,
        avatarMediaId: avatarMediaId === null ? null : avatarMediaId,
      });
      onIdentity(next);
      setToast('已写入这个世界里的你');
      window.setTimeout(() => setToast(''), 1600);
    } finally {
      setBusy(false);
    }
  }

  const title = name.trim() || '你';

  return (
    <section className="idapp" role="dialog" aria-modal="true" aria-label="身份">
      <button type="button" className="id-x" onClick={onClose} aria-label="关闭" />
      <div className="id-wrap">
        <header className="id-top">
          <b>身份</b>
          <i>who you are · one</i>
        </header>
        <h1 className="id-hd">{title}</h1>
        <p className="id-ds">这是你在这个世界里唯一的自己。称呼、人设、头像和给 AI 的备注都可以改，不能删掉这张卡。</p>
        <label className="id-face" htmlFor="id-avatar">
          <span className="id-face-pic">
            {url ? <img src={url} alt="" /> : <b>{glyph(title)}</b>}
          </span>
          <span>头像 · 点这里换</span>
          <input
            ref={fileRef}
            id="id-avatar"
            className="vh"
            type="file"
            accept="image/*"
            onChange={(event) => void takeFile(event.target.files?.[0])}
          />
        </label>
        {avatarMediaId ? (
          <button type="button" className="id-btn" disabled={busy} onClick={() => setAvatarMediaId(null)}>
            去掉头像
          </button>
        ) : null}
        {imgErr ? <p className="id-err">图片无法使用。</p> : null}
        <label className="id-lab" htmlFor="id-name">
          称呼
        </label>
        <input id="id-name" className="id-fld" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} />
        <label className="id-lab" htmlFor="id-profile">
          人设
        </label>
        <textarea
          id="id-profile"
          className="id-ta"
          value={profile}
          onChange={(event) => setProfile(event.target.value)}
          placeholder="你是谁、怎么说话、角色面对你时该知道什么。"
        />
        <label className="id-lab" htmlFor="id-notes">
          备注 · 给 AI
        </label>
        <textarea
          id="id-notes"
          className="id-ta sm"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="其他指导：禁忌、口吻、不要做的事、这个世界里你希望角色怎么对待你。"
        />
        <div className="id-row">
          <button type="button" className="id-btn go" disabled={busy} onClick={() => void save()}>
            写入
          </button>
        </div>
        <p className="id-note">这个 App 常驻，不能卸装。</p>
      </div>
      <p className={`id-toast${toast ? ' on' : ''}`}>{toast}</p>
    </section>
  );
}
