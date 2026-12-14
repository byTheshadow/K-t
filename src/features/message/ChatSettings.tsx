import { useRef, useState } from 'react';
import type { ChatRoomSetting, TypingSkinId } from '../../data/db';
import { listTypingSkins } from '../../data/chatSettingsRepository';
import { saveWorldImage } from '../../services/media/imageStorage';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import { TypingIndicator } from './TypingIndicator';

export function ChatSettings({
  worldId,
  name,
  settings,
  onSave,
  onClear,
  onDelete,
}: {
  worldId: string;
  name: string;
  settings: ChatRoomSetting;
  onSave: (
    patch: Partial<Pick<ChatRoomSetting, 'typingSkinId' | 'typingText' | 'placeholder' | 'backgroundMediaId'>>,
  ) => Promise<void>;
  onClear: () => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [skin, setSkin] = useState<TypingSkinId>(settings.typingSkinId);
  const [text, setText] = useState(settings.typingText);
  const [placeholder, setPlaceholder] = useState(settings.placeholder);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = text.trim() || `${name} 正在输入…`;
  const bg = useImageObjectUrl(worldId, settings.backgroundMediaId, true);
  const skins = listTypingSkins();

  async function save() {
    await onSave({ typingSkinId: skin, typingText: text.trim(), placeholder: placeholder.trim() });
    setNotice('已保存这个聊天窗。');
  }

  return (
    <div className="msg-set">
      <section className="msg-set-hero">
        <em>这一扇窗</em>
        <h2>{name}</h2>
        <p>只改这一扇，不影响同一个角色的其他窗。</p>
      </section>
      <section>
        <h2>输入占位</h2>
        <label>
          输入框里的提示
          <input value={placeholder} maxLength={40} placeholder={`写给 ${name}…`} onChange={(event) => setPlaceholder(event.target.value)} />
        </label>
      </section>
      <section>
        <h2>聊天背景</h2>
        <button type="button" className="msg-bg-pick" onClick={() => fileRef.current?.click()}>
          {bg ? <img src={bg} alt="" /> : <span>选一张图</span>}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            void saveWorldImage(worldId, file)
              .then((media) => onSave({ backgroundMediaId: media.id }))
              .then(() => setNotice('背景已换。'))
              .catch((error) => setNotice(error instanceof Error ? error.message : '背景保存失败。'));
          }}
        />
        {settings.backgroundMediaId ? (
          <button
            type="button"
            className="msg-text-btn"
            onClick={() =>
              void onSave({ backgroundMediaId: '' }).then(() => setNotice('背景已去掉。'))
            }
          >
            去掉背景
          </button>
        ) : null}
      </section>
      <section>
        <h2>打字指示器</h2>
        <p>皮肤走注册表，之后可以继续加，不必改聊天页。</p>
        <div className="msg-skin-row">
          {skins.map((item) => (
            <button key={item.id} type="button" className={skin === item.id ? 'is-on' : ''} onClick={() => setSkin(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <TypingIndicator skin={skin} label={preview} />
        <label>
          自定义文案
          <input value={text} maxLength={24} placeholder={`${name} 正在输入…`} onChange={(event) => setText(event.target.value)} />
        </label>
      </section>
      <button type="button" className="msg-go" onClick={() => void save()}>
        保存
      </button>
      {notice ? <p className="msg-set-ok">{notice}</p> : null}
      <section className="msg-danger">
        <h2>这个旧窗</h2>
        <button
          type="button"
          className="msg-text-btn"
          disabled={busy}
          onClick={() => {
            if (!window.confirm('清除这扇窗里的全部聊天记录？该窗相关记忆也会删掉。')) return;
            setBusy(true);
            void onClear()
              .then(() => setNotice('记录已清空。'))
              .finally(() => setBusy(false));
          }}
        >
          清除聊天记录
        </button>
        <button
          type="button"
          className="msg-text-btn is-warn"
          disabled={busy}
          onClick={() => {
            if (!window.confirm('删除这扇聊天窗？记录与该窗相关记忆都会去掉。')) return;
            setBusy(true);
            void onDelete().finally(() => setBusy(false));
          }}
        >
          删除这个旧窗
        </button>
      </section>
    </div>
  );
}
