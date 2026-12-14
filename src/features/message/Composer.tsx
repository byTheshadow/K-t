import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { MessageKindId, MessagePayload, MessageRecord, StickerRecord } from '../../data/db';
import { addSticker, listStickers, removeSticker } from '../../data/stickerRepository';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import { SvgIcon } from '../../components/SvgIcon';
import { GiftMark } from './GiftMark';
import { TickTabs } from './TickTabs';

export type ComposeInput = {
  kind: MessageKindId;
  text?: string;
  media?: File | Blob;
  payload?: MessagePayload;
  quotedMessageId?: string;
  wantReply: boolean;
  status?: MessageRecord['status'];
};

type Mode = 'text' | 'voice' | 'image' | 'sticker' | 'pay' | 'gift' | 'food' | 'loc';

const MODES: Array<{ id: Mode; label: string }> = [
  { id: 'text', label: '文字' },
  { id: 'voice', label: '语音' },
  { id: 'image', label: '图片' },
  { id: 'sticker', label: '表情' },
  { id: 'pay', label: '转账' },
  { id: 'gift', label: '礼物' },
  { id: 'food', label: '外卖' },
  { id: 'loc', label: '地点' },
];

function StickerTile({
  worldId,
  sticker,
  onSend,
  onRemove,
}: {
  worldId: string;
  sticker: StickerRecord;
  onSend: () => void;
  onRemove: () => void;
}) {
  const url = useImageObjectUrl(worldId, sticker.mediaId, true);
  return (
    <div className="msg-stk-tile">
      <button type="button" onClick={onSend} aria-label={sticker.name}>
        {url ? <img src={url} alt="" /> : <span>{sticker.name}</span>}
      </button>
      <button type="button" className="msg-stk-del" onClick={onRemove} aria-label={`删除 ${sticker.name}`}>
        ×
      </button>
    </div>
  );
}

function placeholderFor(mode: Mode, name: string, fallback: string) {
  switch (mode) {
    case 'voice':
      return '说出口的话…发出去就是语音';
    case 'image':
      return '照片里能看见什么…发出去就是图片';
    case 'gift':
      return `送给 ${name} 的是什么`;
    case 'food':
      return '点了什么';
    case 'loc':
      return '在什么地方';
    case 'pay':
      return '转账说明（可空）';
    case 'sticker':
      return '点一张表情发出去，或导入';
    default:
      return fallback;
  }
}

export function Composer({
  worldId,
  name,
  draft,
  typing,
  quote,
  placeholder,
  onDraft,
  onClearQuote,
  onCompose,
  onAskReply,
}: {
  worldId: string;
  name: string;
  draft: string;
  typing: boolean;
  quote?: { id: string; text: string };
  placeholder: string;
  onDraft: (value: string) => void;
  onClearQuote: () => void;
  onCompose: (input: ComposeInput) => Promise<void>;
  onAskReply: () => Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>('text');
  const [amount, setAmount] = useState('20');
  const [stickers, setStickers] = useState<StickerRecord[]>([]);
  const [notice, setNotice] = useState('');
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== 'sticker') return;
    void listStickers(worldId).then(setStickers);
  }, [mode, worldId]);

  function clearDraft() {
    onDraft('');
    if (areaRef.current) areaRef.current.style.height = 'auto';
  }

  async function sendNow() {
    const text = draft.trim();
    const quoted = quote ? { quotedMessageId: quote.id, payload: { quotedText: quote.text } as MessagePayload } : {};
    if (mode === 'sticker') return;
    if (mode === 'pay') {
      await onCompose({
        kind: 'card',
        payload: { card: 'transfer', amount, note: text, status: 'pending', ...quoted.payload },
        quotedMessageId: quoted.quotedMessageId,
        wantReply: false,
        status: 'sent',
      });
      clearDraft();
      return;
    }
    if (!text) return;
    if (mode === 'voice') {
      await onCompose({
        kind: 'voice_text',
        payload: { transcript: text, durationMs: Math.min(12000, 800 + text.length * 80), ...quoted.payload },
        quotedMessageId: quoted.quotedMessageId,
        wantReply: false,
        status: 'sent',
      });
    } else if (mode === 'image') {
      await onCompose({
        kind: 'image_text',
        payload: { description: text, ...quoted.payload },
        quotedMessageId: quoted.quotedMessageId,
        wantReply: false,
        status: 'sent',
      });
    } else if (mode === 'gift') {
      await onCompose({
        kind: 'card',
        payload: { card: 'gift', title: text, ...quoted.payload },
        quotedMessageId: quoted.quotedMessageId,
        wantReply: false,
        status: 'sent',
      });
    } else if (mode === 'food') {
      await onCompose({
        kind: 'card',
        payload: { card: 'food', title: text, merchant: '附近一家店', eta: '35 分钟', ...quoted.payload },
        quotedMessageId: quoted.quotedMessageId,
        wantReply: false,
        status: 'sent',
      });
    } else if (mode === 'loc') {
      await onCompose({
        kind: 'card',
        payload: { card: 'location', title: text, ...quoted.payload },
        quotedMessageId: quoted.quotedMessageId,
        wantReply: false,
        status: 'sent',
      });
    } else {
      await onCompose({
        kind: 'text',
        text,
        quotedMessageId: quoted.quotedMessageId,
        payload: quoted.payload,
        wantReply: false,
        status: 'sent',
      });
    }
    clearDraft();
  }

  const canSend = mode === 'pay' || (mode !== 'sticker' && Boolean(draft.trim()));

  return (
    <form
      className={'msg-dock is-' + mode}
      onSubmit={(event) => {
        event.preventDefault();
        void sendNow();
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
      <TickTabs value={mode} items={MODES} label="发送方式" onChange={(id) => setMode(id as Mode)} />
      <AnimatePresence initial={false}>
        {mode === 'sticker' ? (
          <motion.div
            key="sticker"
            className="msg-tray"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <div className="msg-stks">
              {stickers.map((item) => (
                <StickerTile
                  key={item.id}
                  worldId={worldId}
                  sticker={item}
                  onSend={() =>
                    void onCompose({
                      kind: 'sticker',
                      payload: { stickerId: item.id, stickerMediaId: item.mediaId, title: item.name },
                      wantReply: false,
                      status: 'sent',
                    })
                  }
                  onRemove={() =>
                    void removeSticker(worldId, item.id).then(() => listStickers(worldId).then(setStickers))
                  }
                />
              ))}
            </div>
            <button type="button" className="msg-text-btn" onClick={() => importRef.current?.click()}>
              导入表情包
            </button>
            <input
              ref={importRef}
              type="file"
              accept="image/*"
              hidden
              multiple
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = '';
                void (async () => {
                  for (const file of files) {
                    await addSticker(worldId, file, file.name.replace(/\.[^.]+$/, ''));
                  }
                  setStickers(await listStickers(worldId));
                })().catch((error) => setNotice(error instanceof Error ? error.message : '导入失败。'));
              }}
            />
            {notice ? <p className="msg-set-ok">{notice}</p> : null}
          </motion.div>
        ) : null}
        {mode === 'pay' ? (
          <motion.div
            key="pay"
            className="msg-pay-mini"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <b>
              <small>¥</small>
              {amount}
            </b>
            <div className="msg-chips">
              {['20', '66', '200', '520'].map((value) => (
                <button key={value} type="button" className={amount === value ? 'is-on' : ''} onClick={() => setAmount(value)}>
                  {value}
                </button>
              ))}
            </div>
          </motion.div>
        ) : null}
        {mode === 'gift' ? (
          <motion.div
            key="gift"
            className="msg-gift-mini"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <GiftMark lifted={Boolean(draft.trim())} />
            <em>点发送，盒子会作为礼物出去</em>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <div className="msg-cmp">
        {mode === 'voice' ? (
          <span className="msg-mode-mark" aria-hidden="true">
            <svg viewBox="0 0 24 16">
              {[3, 6, 9, 12, 15, 18, 21].map((x, i) => (
                <rect key={x} x={x - 1} y={4 + (i % 3)} width="1.6" height={8 - (i % 3) * 2} rx="0.6" />
              ))}
            </svg>
          </span>
        ) : null}
        {mode !== 'sticker' ? (
          <textarea
            ref={areaRef}
            rows={1}
            maxLength={500}
            value={draft}
            placeholder={placeholderFor(mode, name, placeholder)}
            aria-label="消息内容"
            onChange={(event) => {
              onDraft(event.target.value);
              event.target.style.height = 'auto';
              event.target.style.height = `${Math.min(event.target.scrollHeight, 96)}px`;
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void sendNow();
              }
            }}
          />
        ) : (
          <p className="msg-tray-hint">点表情发出。导入走左边那一行。</p>
        )}
        {mode !== 'sticker' ? (
          <button className="msg-ico" type="submit" disabled={!canSend} aria-label="发送消息" title="发送，先不叫对方回">
            <SvgIcon name="send" />
          </button>
        ) : null}
        <button
          type="button"
          className="msg-ico is-acc"
          disabled={typing}
          onClick={() => void onAskReply()}
          aria-label="让对方回复"
          title="让对方回复"
        >
          <SvgIcon name="spark" />
        </button>
      </div>
    </form>
  );
}
