import { useEffect, useRef, useState } from 'react';
import type { MessageKindId, MessagePayload, MessageRecord, StickerRecord } from '../../data/db';
import { addSticker, listStickers, removeSticker } from '../../data/stickerRepository';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import { SvgIcon } from '../../components/SvgIcon';

export type ComposeInput = {
  kind: MessageKindId;
  text?: string;
  media?: File | Blob;
  payload?: MessagePayload;
  quotedMessageId?: string;
  wantReply: boolean;
  status?: MessageRecord['status'];
};

type Sheet = 'none' | 'menu' | 'sticker' | 'pay' | 'gift' | 'food' | 'loc' | 'vtext' | 'itext';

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
  const [sheet, setSheet] = useState<Sheet>('none');
  const [amount, setAmount] = useState('20');
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [stickers, setStickers] = useState<StickerRecord[]>([]);
  const [notice, setNotice] = useState('');
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sheet !== 'sticker') return;
    void listStickers(worldId).then(setStickers);
  }, [sheet, worldId]);

  function close() {
    setSheet('none');
    setNotice('');
  }

  async function sendText() {
    const text = draft.trim();
    if (!text) return;
    onDraft('');
    if (areaRef.current) areaRef.current.style.height = 'auto';
    await onCompose({
      kind: 'text',
      text,
      quotedMessageId: quote?.id,
      payload: quote ? { quotedText: quote.text } : undefined,
      wantReply: false,
      status: 'sent',
    });
  }

  async function sendCard(input: ComposeInput) {
    await onCompose(input);
    setTitle('');
    setNote('');
    close();
  }

  return (
    <>
      {sheet !== 'none' ? (
        <div className="msg-sheet" role="dialog" aria-modal="true" aria-label="聊天附件">
          <div className="msg-sheet-bar">
            <strong>
              {sheet === 'menu'
                ? '发送'
                : sheet === 'sticker'
                  ? '表情包'
                  : sheet === 'pay'
                    ? '转账'
                    : sheet === 'gift'
                      ? '礼物'
                      : sheet === 'food'
                        ? '外卖'
                        : sheet === 'loc'
                          ? '地点'
                          : sheet === 'vtext'
                            ? '语音'
                            : '图片'}
            </strong>
            <button type="button" onClick={close} aria-label="关闭">
              ×
            </button>
          </div>
          {sheet === 'menu' ? (
            <div className="msg-grid">
              {[
                ['sticker', '表情包'],
                ['pay', '转账'],
                ['gift', '礼物'],
                ['food', '外卖'],
                ['loc', '地点'],
                ['vtext', '语音'],
                ['itext', '图片'],
              ].map(([id, label]) => (
                <button key={id} type="button" onClick={() => setSheet(id as Sheet)}>
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          {sheet === 'sticker' ? (
            <div className="msg-sheet-body">
              <p>导入真实贴纸后，点一张发出去。</p>
              <div className="msg-stks">
                {stickers.map((item) => (
                  <StickerTile
                    key={item.id}
                    worldId={worldId}
                    sticker={item}
                    onSend={() =>
                      void sendCard({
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
              <button type="button" className="msg-go ghost" onClick={() => importRef.current?.click()}>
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
            </div>
          ) : null}
          {sheet === 'pay' ? (
            <div className="msg-pay">
              <em>转账给 {name}</em>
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
              <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" aria-label="金额" />
              <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="添加转账说明" maxLength={40} />
              <button
                type="button"
                className="msg-go"
                onClick={() =>
                  void sendCard({
                    kind: 'card',
                    payload: { card: 'transfer', amount, note, status: 'pending' },
                    wantReply: false,
                    status: 'sent',
                  })
                }
              >
                转账
              </button>
            </div>
          ) : null}
          {sheet === 'gift' ? (
            <div className="msg-gift">
              <div className="msg-gift-box" aria-hidden="true">
                <i />
                <i />
              </div>
              <em>送给 {name}</em>
              <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="这是什么礼物" maxLength={40} />
              <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="纸条（可选）" maxLength={80} />
              <button
                type="button"
                className="msg-go"
                disabled={!title.trim()}
                onClick={() =>
                  void sendCard({
                    kind: 'card',
                    payload: { card: 'gift', title: title.trim(), note },
                    wantReply: false,
                    status: 'sent',
                  })
                }
              >
                包好送出
              </button>
            </div>
          ) : null}
          {sheet === 'food' || sheet === 'loc' ? (
            <div className="msg-sheet-body">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={sheet === 'food' ? '点了什么' : '在什么地方'}
                maxLength={80}
              />
              <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="补充（可选）" maxLength={80} />
              <button
                type="button"
                className="msg-go"
                disabled={!title.trim()}
                onClick={() =>
                  void sendCard(
                    sheet === 'food'
                      ? {
                          kind: 'card',
                          payload: { card: 'food', title: title.trim(), note, merchant: '附近一家店', eta: '35 分钟' },
                          wantReply: false,
                          status: 'sent',
                        }
                      : {
                          kind: 'card',
                          payload: { card: 'location', title: title.trim(), note },
                          wantReply: false,
                          status: 'sent',
                        },
                  )
                }
              >
                发送
              </button>
            </div>
          ) : null}
          {sheet === 'vtext' ? (
            <div className="msg-sheet-body">
              <p>写成你说出口的话。对方会把它当成一条真实语音。</p>
              <textarea rows={4} value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} placeholder="说了什么…" />
              <button
                type="button"
                className="msg-go"
                disabled={!title.trim()}
                onClick={() => {
                  const transcript = title.trim();
                  void sendCard({
                    kind: 'voice_text',
                    payload: { transcript, durationMs: Math.min(12000, 800 + transcript.length * 80) },
                    wantReply: false,
                    status: 'sent',
                  });
                }}
              >
                发出去
              </button>
            </div>
          ) : null}
          {sheet === 'itext' ? (
            <div className="msg-sheet-body">
              <p>写成照片里能看见的画面。对方会把它当成一张真实图片。</p>
              <div className="msg-photo-frame is-edit" aria-hidden="true" />
              <textarea rows={4} value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} placeholder="画面里有什么…" />
              <button
                type="button"
                className="msg-go"
                disabled={!title.trim()}
                onClick={() =>
                  void sendCard({
                    kind: 'image_text',
                    payload: { description: title.trim() },
                    wantReply: false,
                    status: 'sent',
                  })
                }
              >
                发出去
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      <form
        className={'msg-dock' + (sheet !== 'none' ? ' is-open' : '')}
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
        <div className="msg-cmp">
          <button
            type="button"
            className="msg-menu"
            aria-label="功能菜单"
            aria-expanded={sheet !== 'none'}
            onClick={() => setSheet((current) => (current === 'none' ? 'menu' : 'none'))}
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
            placeholder={placeholder}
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
          <button className="msg-ico" type="submit" disabled={!draft.trim()} aria-label="发送消息" title="发送，先不叫对方回">
            <SvgIcon name="send" />
          </button>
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
    </>
  );
}
