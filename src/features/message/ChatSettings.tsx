import { useRef, useState } from 'react';
import type { ChatRoomSetting, TypingSkinId } from '../../data/db';
import { saveWorldImage } from '../../services/media/imageStorage';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import { TypingIndicator } from './TypingIndicator';

const SKINS: Array<{ id: TypingSkinId; label: string }> = [
  { id: 'scramble', label: '乱码解码' },
  { id: 'reveal', label: '逐字浮现' },
  { id: 'dots', label: '方块跳格' },
];

const MODES = [
  { id: 'dot', label: '半调点阵' },
  { id: 'gray', label: '黑白' },
  { id: 'raw', label: '原图' },
] as const;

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
    patch: Partial<
      Pick<ChatRoomSetting, 'typingSkinId' | 'typingText' | 'placeholder' | 'backgroundMediaId' | 'backgroundMode' | 'backgroundVeil'>
    >,
  ) => Promise<void>;
  onClear: () => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [skin, setSkin] = useState<TypingSkinId>(
    SKINS.some((item) => item.id === settings.typingSkinId) ? settings.typingSkinId : 'scramble',
  );
  const [lines, setLines] = useState(() =>
    settings.typingText.split('\n').map((line) => line.trim()).filter(Boolean),
  );
  const [draftLine, setDraftLine] = useState('');
  const [placeholder, setPlaceholder] = useState(settings.placeholder);
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>(settings.backgroundMode ?? 'dot');
  const [veil, setVeil] = useState(settings.backgroundVeil ?? 20);
  const [confirm, setConfirm] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = lines[0] || `${name} 正在输入…`;
  const bg = useImageObjectUrl(worldId, settings.backgroundMediaId, true);

  async function persist(extra?: Parameters<typeof onSave>[0]) {
    await onSave({
      typingSkinId: skin,
      typingText: lines.join('\n'),
      placeholder: placeholder.trim(),
      backgroundMode: mode,
      backgroundVeil: veil,
      ...extra,
    });
  }

  return (
    <div className="win-set">
      <header className="win-hero">
        <p>SETTING</p>
        <h2>
          这扇窗
          <br />
          想怎么亮着
        </h2>
        <span>HOW SHOULD THIS WINDOW GLOW</span>
      </header>
      <p className="win-meta">
        类型 / 聊天窗口 · {name}
      </p>

      <div className="win-grid">
        <div>
          <section>
            <b aria-hidden="true">
              言<small>输入区</small>
            </b>
            <div>
              <h3>输入框提示文字</h3>
              <input value={placeholder} maxLength={30} placeholder="说点什么……" onChange={(event) => setPlaceholder(event.target.value)} onBlur={() => void persist()} />
              <p>最多 30 字，留空则不显示。</p>
            </div>
          </section>
          <section>
            <b aria-hidden="true">
              景<small>画面底层</small>
            </b>
            <div>
              <h3>聊天背景</h3>
              <button type="button" className="win-bg" onClick={() => fileRef.current?.click()}>
                {bg ? (
                  <img src={bg} alt="" className={`is-${mode}`} style={{ ['--veil' as string]: `${veil}%` }} />
                ) : (
                  <span>换一张图</span>
                )}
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
                    .then((media) => persist({ backgroundMediaId: media.id }))
                    .then(() => setNotice('背景已换。'))
                    .catch((error) => setNotice(error instanceof Error ? error.message : '背景保存失败。'));
                }}
              />
              {settings.backgroundMediaId ? (
                <>
                  <div className="win-row">
                    {MODES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={mode === item.id ? 'is-on' : ''}
                        onClick={() => {
                          setMode(item.id);
                          void persist({ backgroundMode: item.id });
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <label>
                    蒙版 {veil}
                    <input
                      type="range"
                      min={0}
                      max={80}
                      value={veil}
                      onChange={(event) => setVeil(Number(event.target.value))}
                      onPointerUp={(event) => {
                        const next = Number((event.target as HTMLInputElement).value);
                        setVeil(next);
                        void persist({ backgroundVeil: next });
                      }}
                    />
                  </label>
                  <button type="button" className="win-text" onClick={() => void persist({ backgroundMediaId: '' }).then(() => setNotice('背景已去掉。'))}>
                    去掉背景
                  </button>
                </>
              ) : null}
            </div>
          </section>
          <section>
            <b aria-hidden="true">
              候<small>等待回应</small>
            </b>
            <div>
              <h3>打字指示器</h3>
              <div className="win-row">
                {SKINS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={skin === item.id ? 'is-on' : ''}
                    onClick={() => {
                      setSkin(item.id);
                      void persist({ typingSkinId: item.id });
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <TypingIndicator skin={skin} label={preview} />
            </div>
          </section>
          <section>
            <b aria-hidden="true">
              句<small>轮播文案</small>
            </b>
            <div>
              <h3>自定义轮播文案</h3>
              <ol>
                {lines.map((line, index) => (
                  <li key={`${line}${index}`}>
                    {line}
                    <button
                      type="button"
                      aria-label="删这句"
                      onClick={() => {
                        const next = lines.filter((_, i) => i !== index);
                        setLines(next);
                        void persist({ typingText: next.join('\n') });
                      }}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ol>
              <div className="win-row">
                <input value={draftLine} maxLength={24} placeholder="写一句新文案" onChange={(event) => setDraftLine(event.target.value)} />
                <button
                  type="button"
                  onClick={() => {
                    const next = draftLine.trim();
                    if (!next) return;
                    const list = [...lines, next];
                    setLines(list);
                    setDraftLine('');
                    void persist({ typingText: list.join('\n') });
                  }}
                >
                  添加
                </button>
              </div>
            </div>
          </section>
        </div>
        <aside className="win-preview">
          <span>取景中</span>
          <div className="win-screen">
            <p className="them">海面很安静。你想从哪里开始？</p>
            <p className="me">从那座灯塔开始吧。</p>
            <TypingIndicator skin={skin} label={preview} />
            <div className="win-box">{placeholder.trim() || '说点什么……'}</div>
          </div>
        </aside>
      </div>

      <div className="win-end">
        <section>
          <b aria-hidden="true">
            清<small>只清消息</small>
          </b>
          <div>
            <h3>清除聊天记录</h3>
            <p>窗口和设置保留，消息清除后找不回来。</p>
            <button
              type="button"
              className="win-red"
              disabled={busy}
              onClick={() => {
                if (!window.confirm('确定清除全部消息？')) return;
                setBusy(true);
                void onClear()
                  .then(() => setNotice('记录已清空。'))
                  .finally(() => setBusy(false));
              }}
            >
              清除聊天记录
            </button>
          </div>
        </section>
        <section>
          <b aria-hidden="true">
            断<small>剪断这根线</small>
          </b>
          <div>
            <h3>删除这个窗口</h3>
            <p>窗口、消息、设置一起删除，无法恢复。输入「删除」确认。</p>
            <div className="win-row">
              <input value={confirm} placeholder="删除" aria-label="输入删除以确认" onChange={(event) => setConfirm(event.target.value)} />
              <button
                type="button"
                className="win-red"
                disabled={busy || confirm.trim() !== '删除'}
                onClick={() => {
                  setBusy(true);
                  void onDelete().finally(() => setBusy(false));
                }}
              >
                删除这个窗口
              </button>
            </div>
          </div>
        </section>
      </div>
      {notice ? <p className="win-ok">{notice}</p> : null}
    </div>
  );
}
