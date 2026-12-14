import { useRef, useState } from 'react';
import type { MessageKindId, MessagePayload, MessageRecord } from '../../data/db';
import { STICKERS, StickerArt } from './stickerPack';

export type ComposeInput = {
  kind: MessageKindId;
  text?: string;
  media?: File | Blob;
  payload?: MessagePayload;
  quotedMessageId?: string;
  wantReply: boolean;
  status?: MessageRecord['status'];
};

type Panel = 'none' | 'tabs' | 'image' | 'voice' | 'pay' | 'more';

export function Composer({
  name,
  draft,
  typing,
  quote,
  onDraft,
  onClearQuote,
  onCompose,
}: {
  name: string;
  draft: string;
  typing: boolean;
  quote?: { id: string; text: string };
  onDraft: (value: string) => void;
  onClearQuote: () => void;
  onCompose: (input: ComposeInput) => Promise<void>;
}) {
  const [panel, setPanel] = useState<Panel>('none');
  const [more, setMore] = useState('');
  const [amount, setAmount] = useState('20');
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [hold, setHold] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startAt = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  function toggle(next: Panel) {
    setPanel((current) => (current === next ? 'none' : next));
    setMore('');
  }

  async function sendText() {
    const text = draft.trim();
    if (!text || typing) return;
    onDraft('');
    if (areaRef.current) {
      areaRef.current.style.height = 'auto';
    }
    await onCompose({
      kind: 'text',
      text,
      quotedMessageId: quote?.id,
      payload: quote ? { quotedText: quote.text } : undefined,
      wantReply: true,
      status: 'sent',
    });
  }

  async function startVoice() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunks.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.current.push(event.data);
    };
    recorder.start();
    rec.current = recorder;
    startAt.current = Date.now();
    setHold(true);
  }

  async function stopVoice() {
    const recorder = rec.current;
    setHold(false);
    if (!recorder) return;
    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
    });
    rec.current = null;
    const blob = new Blob(chunks.current, { type: recorder.mimeType || 'audio/webm' });
    await onCompose({
      kind: 'voice',
      media: blob,
      payload: { durationMs: Date.now() - startAt.current, quotedText: quote?.text },
      quotedMessageId: quote?.id,
      wantReply: true,
      status: 'sent',
    });
    setPanel('none');
  }

  return (
    <form
      className={'msg-dock' + (panel !== 'none' ? ' is-open' : '')}
      onSubmit={(event) => {
        event.preventDefault();
        void sendText();
      }}
    >
      {quote ? (
        <div className="msg-quote-bar">
          <span>引用：{quote.text}</span>
          <button type="button" onClick={onClearQuote} aria-label="取消引用">
            ×
          </button>
        </div>
      ) : null}
      {panel === 'image' ? (
        <div className="msg-pane">
          <button type="button" className="msg-go" onClick={() => fileRef.current?.click()}>
            从相册选择真图片
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void onCompose({ kind: 'image', media: file, wantReply: true, status: 'sent' });
              setPanel('none');
            }}
          />
        </div>
      ) : null}
      {panel === 'voice' ? (
        <div className="msg-pane">
          <button
            type="button"
            className={'msg-hold' + (hold ? ' is-on' : '')}
            onPointerDown={() => void startVoice().catch(() => setHold(false))}
            onPointerUp={() => void stopVoice()}
          >
            {hold ? '松开发送' : '按住说话'}
          </button>
        </div>
      ) : null}
      {panel === 'pay' ? (
        <div className="msg-pane">
          <div className="msg-chips">
            {['20', '66', '200'].map((value) => (
              <button key={value} type="button" onClick={() => setAmount(value)}>
                ¥ {value}
              </button>
            ))}
          </div>
          <input value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="金额" inputMode="decimal" />
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="备注（可选）" maxLength={40} />
          <button
            type="button"
            className="msg-go"
            onClick={() => {
              void onCompose({
                kind: 'card',
                payload: { card: 'transfer', amount, note, status: 'pending' },
                wantReply: true,
                status: 'sent',
              });
              setPanel('none');
            }}
          >
            转账给{name}
          </button>
        </div>
      ) : null}
      {panel === 'more' ? (
        <div className="msg-pane">
          <div className="msg-chips">
            {[
              ['sticker', '表情'],
              ['poke', '戳一戳'],
              ['gift', '礼物'],
              ['food', '外卖'],
              ['loc', '地点'],
              ['vtext', '文字语音'],
              ['itext', '文字图'],
              ['gen', '生图'],
              ['later', '定时'],
              ['meet', '预约'],
            ].map(([id, label]) => (
              <button key={id} type="button" onClick={() => setMore(id)}>
                {label}
              </button>
            ))}
          </div>
          {more === 'sticker' ? (
            <div className="msg-stks">
              {STICKERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  onClick={() => {
                    void onCompose({ kind: 'sticker', payload: { stickerId: item.id }, wantReply: true, status: 'sent' });
                    setPanel('none');
                  }}
                >
                  <StickerArt id={item.id} />
                </button>
              ))}
            </div>
          ) : null}
          {more === 'poke' ? (
            <button
              type="button"
              className="msg-go"
              onClick={() => {
                void onCompose({
                  kind: 'system',
                  payload: { card: 'poke' },
                  wantReply: true,
                  status: 'sent',
                });
                setPanel('none');
              }}
            >
              戳一下{name}
            </button>
          ) : null}
          {more === 'gift' || more === 'food' || more === 'loc' || more === 'meet' || more === 'itext' || more === 'gen' ? (
            <>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={more === 'gift' ? '礼物名' : more === 'food' ? '餐品' : more === 'loc' ? '地点备注' : more === 'meet' ? '预约事项' : '画面描述'}
                maxLength={80}
              />
              <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="补充（可选）" maxLength={80} />
              <button
                type="button"
                className="msg-go"
                disabled={!title.trim()}
                onClick={() => {
                  const value = title.trim();
                  if (more === 'gift')
                    void onCompose({ kind: 'card', payload: { card: 'gift', title: value, note }, wantReply: true, status: 'sent' });
                  else if (more === 'food')
                    void onCompose({
                      kind: 'card',
                      payload: { card: 'food', title: value, note, merchant: '附近一家店', eta: '35 分钟' },
                      wantReply: true,
                      status: 'sent',
                    });
                  else if (more === 'loc')
                    void onCompose({ kind: 'card', payload: { card: 'location', title: value, note }, wantReply: true, status: 'sent' });
                  else if (more === 'meet')
                    void onCompose({
                      kind: 'card',
                      payload: { card: 'appointment', title: value, note, status: 'pending' },
                      wantReply: true,
                      status: 'sent',
                    });
                  else if (more === 'itext')
                    void onCompose({ kind: 'image_text', payload: { description: value }, wantReply: true, status: 'sent' });
                  else
                    void onCompose({
                      kind: 'image_gen',
                      payload: { genPrompt: value, status: 'pending' },
                      wantReply: false,
                      status: 'failed',
                    });
                  setTitle('');
                  setNote('');
                  setPanel('none');
                }}
              >
                发送
              </button>
            </>
          ) : null}
          {more === 'vtext' ? (
            <button
              type="button"
              className="msg-go"
              disabled={!draft.trim()}
              onClick={() => {
                const transcript = draft.trim();
                onDraft('');
                void onCompose({
                  kind: 'voice_text',
                  payload: { transcript, durationMs: Math.min(12000, 800 + transcript.length * 80) },
                  wantReply: true,
                  status: 'sent',
                });
                setPanel('none');
              }}
            >
              把当前输入当成文字语音发出
            </button>
          ) : null}
          {more === 'later' ? (
            <>
              <input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
              <button
                type="button"
                className="msg-go"
                disabled={!draft.trim() || !when}
                onClick={() => {
                  const deliverAt = new Date(when).getTime();
                  const text = draft.trim();
                  onDraft('');
                  void onCompose({
                    kind: 'text',
                    text,
                    payload: { deliverAt, status: 'scheduled' },
                    wantReply: false,
                    status: 'pending',
                  });
                  setPanel('none');
                }}
              >
                定时发送
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      <div className="msg-cmp">
        <button
          type="button"
          className="msg-menu"
          aria-label="功能菜单"
          aria-expanded={panel !== 'none'}
          onClick={() => toggle(panel === 'none' ? 'tabs' : 'none')}
        >
          <i />
          <i />
          <i />
        </button>
        <textarea
          ref={areaRef}
          rows={1}
          maxLength={500}
          value={draft}
          placeholder="写点什么…"
          aria-label="消息内容"
          onChange={(event) => {
            onDraft(event.target.value);
            event.target.style.height = 'auto';
            event.target.style.height = `${Math.min(event.target.scrollHeight, 96)}px`;
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void sendText();
            }
          }}
        />
        <button className="msg-send" type="submit" disabled={!draft.trim() || typing} aria-label="发送">
          <svg viewBox="0 0 24 24">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
      <div className="msg-tabs">
        <button type="button" onClick={() => toggle('image')}>
          图片
        </button>
        <button type="button" onClick={() => toggle('voice')}>
          语音
        </button>
        <button type="button" onClick={() => toggle('pay')}>
          转账
        </button>
        <button type="button" onClick={() => toggle('more')}>
          更多
        </button>
      </div>
    </form>
  );
}
