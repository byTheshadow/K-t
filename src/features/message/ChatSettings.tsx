import { useState } from 'react';
import type { ChatRoomSetting, TypingSkinId } from '../../data/db';
import { TYPING_SKINS } from '../../data/chatSettingsRepository';
import { sanitizeBubbleCss } from './bubbleCss';
import { listMcpTools } from './mcpRegistry';
import { TypingIndicator } from './TypingIndicator';

export function ChatSettings({
  name,
  settings,
  onSave,
}: {
  name: string;
  settings: ChatRoomSetting;
  onSave: (patch: Partial<Pick<ChatRoomSetting, 'typingSkinId' | 'typingText' | 'allowProactive' | 'bubbleCss'>>) => Promise<void>;
}) {
  const [skin, setSkin] = useState<TypingSkinId>(settings.typingSkinId);
  const [text, setText] = useState(settings.typingText);
  const [proactive, setProactive] = useState(settings.allowProactive);
  const [css, setCss] = useState(settings.bubbleCss);
  const [notice, setNotice] = useState('');
  const tools = listMcpTools();
  const preview = (text.trim() || `${name} 正在输入…`);

  async function save() {
    const bubbleCss = sanitizeBubbleCss(css);
    await onSave({ typingSkinId: skin, typingText: text.trim(), allowProactive: proactive, bubbleCss });
    setCss(bubbleCss);
    setNotice(bubbleCss !== css.trim() && css.trim() ? '气泡 CSS 已按白名单消毒。' : '已保存。');
  }

  return (
    <div className="msg-set">
      <section>
        <h2>打字指示器</h2>
        <p>只作用于和 {name} 的这一扇窗。</p>
        <div className="msg-skin-row">
          {TYPING_SKINS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={skin === item.id ? 'is-on' : ''}
              onClick={() => setSkin(item.id)}
            >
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
      <section>
        <h2>主动消息</h2>
        <label className="msg-switch">
          <input type="checkbox" checked={proactive} onChange={(event) => setProactive(event.target.checked)} />
          允许 {name} 主动发消息
        </label>
        <p>关闭后这个聊天窗不会再收到角色自己发起的消息。打开后，本窗空闲较久时偶尔会来一句。</p>
      </section>
      <section>
        <h2>气泡 CSS</h2>
        <p>仅允许颜色、边框、圆角、字号等安全属性，禁止 url 与脚本。</p>
        <textarea rows={4} value={css} maxLength={2000} onChange={(event) => setCss(event.target.value)} placeholder="color: …; border-radius: 18px;" />
      </section>
      <section>
        <h2>MCP</h2>
        <p>{tools.length ? tools.map((item) => item.title).join('、') : '尚未连接任何工具。普通聊天不受影响。'}</p>
      </section>
      <button type="button" className="msg-go" onClick={() => void save()}>
        保存这个聊天窗
      </button>
      {notice ? <p className="msg-set-ok">{notice}</p> : null}
    </div>
  );
}
