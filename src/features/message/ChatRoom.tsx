import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterRecord, ChatRoomSetting, MessageRecord, WorldIdentity, WorldRecord } from '../../data/db';
import {
  addMessage,
  deleteMessage,
  dueScheduled,
  messagesBefore,
  markSessionRead,
  patchMessagePayload,
  releaseScheduled,
  setMessageStatus,
} from '../../data/messageRepository';
import { recentMessages, type ContextScope } from '../../data/scopedRepository';
import { saveWorldImage } from '../../services/media/imageStorage';
import { saveVoiceBlob } from '../../services/media/voiceStorage';
import { applyReplyPrivate } from '../../data/memoryRepository';
import { requestCharacterReply } from '../../services/ai/messageReply';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import { Composer, type ComposeInput } from './Composer';
import { MessageBody } from './MessageBody';
import { TypingIndicator } from './TypingIndicator';
import { messageKind } from './messageKinds';
import { SvgIcon } from '../../components/SvgIcon';

function explainFailure(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }
  return '对方没能回复：发生了未知错误。';
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function clockOf(ts: number) {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function relativeDay(ts: number, now = Date.now()) {
  const day = (value: number) => {
    const d = new Date(value);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  const diff = Math.round((day(now) - day(ts)) / 86_400_000);
  const time = new Date(ts);
  const hour = time.getHours();
  const slot = hour < 6 ? '凌晨' : hour < 12 ? '上午' : hour < 18 ? '下午' : '晚上';
  const stamp = `${slot} ${hour % 12 || 12}:${pad(time.getMinutes())}`;
  if (diff <= 0) return `今天 ${stamp}`;
  if (diff === 1) return `昨天 ${stamp}`;
  if (diff < 7) return `${diff} 天前 ${stamp}`;
  return `${time.getMonth() + 1} 月 ${time.getDate()} 日 ${stamp}`;
}

function worldCal(world: WorldRecord, ts: number) {
  const d = new Date(ts);
  return `${world.name} · ${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

function ReadMarks({ on }: { on: boolean }) {
  return (
    <>
      <svg className={'msg-rd' + (on ? ' is-on' : '')} viewBox="0 0 16 10" aria-hidden="true">
        <path d="M1.2 5.2l2.3 2.4L8.4 2" />
        <path d="M6.4 5.2l2.3 2.4L13.8 2" />
      </svg>
      <span className="msg-seen">已读</span>
    </>
  );
}

function LinkWave({ typing }: { typing: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    let alive = true;
    const draw = (ms: number) => {
      if (!alive) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const mid = h / 2;
      const t = ms / 1000;
      const color = getComputedStyle(canvas).color;
      const acc = getComputedStyle(canvas).getPropertyValue('--acc') || color;
      const peaks = typing
        ? [0, 1, 2].map((k) => w * (1 - ((t * 0.9 + k / 3) % 1)))
        : [w * ((t * 0.28) % 1), w * (1 - ((t * 0.28 + 0.5) % 1))];
      const amp = typing ? 12 : 8;
      const env = (x: number) => Math.min(1, peaks.reduce((sum, p) => sum + Math.exp(-(((x - p) / 11) ** 2)), 0));
      ctx.lineWidth = 1.1;
      let px = 0;
      let py = mid;
      for (let x = 1.5; x <= w; x += 1.5) {
        const e = env(x);
        const y = mid + Math.sin(x * 0.9 - t * 16) * e * amp + (Math.random() - 0.5) * (typing ? 3 : 1.2);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = e > 0.25 ? acc : color;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
        px = x;
        py = y;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [typing]);
  return <canvas ref={canvasRef} aria-hidden="true" />;
}

function Face({
  worldId,
  mediaId,
  label,
  accent,
  onPoke,
}: {
  worldId: string;
  mediaId?: string;
  label: string;
  accent?: boolean;
  onPoke?: () => void;
}) {
  const url = useImageObjectUrl(worldId, mediaId, true);
  const last = useRef(0);
  const inner = url ? <img src={url} alt="" /> : <span>{label.slice(0, 1)}</span>;
  if (!onPoke) {
    return <span className={'msg-face' + (accent ? ' is-u' : '')}>{inner}</span>;
  }
  return (
    <button
      type="button"
      className="msg-face"
      aria-label={`双击戳一下${label}`}
      onClick={() => {
        const now = Date.now();
        if (now - last.current < 420) {
          last.current = 0;
          onPoke();
          return;
        }
        last.current = now;
      }}
    >
      {inner}
    </button>
  );
}

export function ChatRoom({
  world,
  character,
  identity,
  scope,
  settings,
  onCharacter,
}: {
  world: WorldRecord;
  character: CharacterRecord;
  identity?: WorldIdentity;
  scope: ContextScope;
  settings: ChatRoomSetting;
  onCharacter?: (row: CharacterRecord) => void;
}) {
  const [rows, setRows] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [notice, setNotice] = useState('');
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [quote, setQuote] = useState<{ id: string; text: string } | undefined>();
  const [menuId, setMenuId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bg = useImageObjectUrl(world.id, settings.backgroundMediaId, false);
  const typingLines = useMemo(
    () => settings.typingText.split('\n').map((line) => line.trim()).filter(Boolean),
    [settings.typingText],
  );
  const [lineIndex, setLineIndex] = useState(0);
  useEffect(() => {
    if (typingLines.length < 2) return;
    const id = window.setInterval(() => setLineIndex((value) => (value + 1) % typingLines.length), 3000);
    return () => window.clearInterval(id);
  }, [typingLines]);

  async function reload() {
    const list = await recentMessages(scope, 50);
    setRows(list);
    setHasMore(list.length === 50);
    await markSessionRead(scope);
  }

  useEffect(() => {
    void reload();
    return () => abortRef.current?.abort();
  }, [scope.sessionId]);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: 'end' });
  }, [rows, typing]);

  useEffect(() => {
    const tick = window.setInterval(() => {
      void (async () => {
        const due = await dueScheduled(scope);
        for (const row of due) {
          await releaseScheduled(row.id);
        }
        if (due.length) await reload();
      })();
    }, 12_000);
    return () => clearInterval(tick);
  }, [scope.sessionId]);

  const groups = useMemo(() => {
    const items: Array<{ key: string; at: number; label: string; cal: string; messages: MessageRecord[] }> = [];
    for (const row of rows) {
      const label = relativeDay(row.createdAt);
      const last = items[items.length - 1];
      if (last && last.label === label) last.messages.push(row);
      else items.push({ key: `${row.id}-day`, at: row.createdAt, label, cal: worldCal(world, row.createdAt), messages: [row] });
    }
    return items;
  }, [rows, world]);

  async function askReply(nudge?: string) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setTyping(true);
    try {
      const turn = await requestCharacterReply({
        scope,
        world,
        character,
        identity,
        nudge,
        signal: controller.signal,
      });
      const characterRow = await addMessage(scope, {
        sender: 'character',
        kind: turn.reply.kind,
        text: turn.reply.text,
        payload: turn.reply.payload,
        status: 'sent',
        readState: 'read',
      });
      setRows((current) =>
        current
          .map((row) => (row.sender === 'user' && row.status === 'sent' ? { ...row, readState: 'read' as const } : row))
          .concat(characterRow),
      );
      const nextCharacter = await applyReplyPrivate(scope, turn.priv);
      if (nextCharacter) onCharacter?.(nextCharacter);
    } catch (error) {
      if (controller.signal.aborted) return 'aborted';
      const reason = explainFailure(error);
      setNotice(reason);
      return reason;
    } finally {
      setTyping(false);
    }
    return true;
  }

  async function compose(input: ComposeInput) {
    setNotice('');
    let mediaIds: string[] | undefined;
    if (input.media) {
      if (input.kind === 'image') mediaIds = [(await saveWorldImage(world.id, input.media)).id];
      if (input.kind === 'voice') mediaIds = [(await saveVoiceBlob(world.id, input.media)).id];
    }
    const payload = {
      ...input.payload,
      quotedText: input.payload?.quotedText ?? quote?.text,
    };
    const userRow = await addMessage(scope, {
      sender: 'user',
      kind: input.kind,
      text: input.text,
      mediaIds,
      quotedMessageId: input.quotedMessageId ?? quote?.id,
      payload,
      status: input.status ?? 'sent',
      readState: 'sent',
    });
    setQuote(undefined);
    setRows((current) => [...current, userRow]);
    if (input.status === 'pending' || !input.wantReply) return;
    const lastUser = userRow;
    const ok = await askReply(
      input.kind === 'system' && input.payload?.card === 'poke'
        ? '对方戳了你一下。只回一句很短的反应。'
        : input.kind !== 'text'
          ? `用户发来「${messageKind(input.kind).summarize(userRow)}」。用一两句话回应。`
          : undefined,
    );
    if (typeof ok === 'string' && ok !== 'aborted') {
      const nextPayload = { ...lastUser.payload, failReason: ok };
      await patchMessagePayload(lastUser.id, nextPayload);
      setRows((current) => current.map((row) => (row.id === lastUser.id ? { ...row, payload: nextPayload } : row)));
    }
  }

  async function retryReply(row: MessageRecord) {
    const nextPayload = { ...row.payload, failReason: undefined };
    await patchMessagePayload(row.id, nextPayload);
    if (row.status === 'failed') await setMessageStatus(row.id, 'sent', 'sent');
    setRows((current) =>
      current.map((item) => (item.id === row.id ? { ...item, status: 'sent', payload: nextPayload } : item)),
    );
    setNotice('');
    const ok = await askReply(
      row.kind === 'system' && row.payload?.card === 'poke'
        ? '对方戳了你一下。只回一句很短的反应。'
        : row.kind !== 'text'
          ? `用户发来「${messageKind(row.kind).summarize(row)}」。用一两句话回应。`
          : undefined,
    );
    if (typeof ok === 'string' && ok !== 'aborted') {
      const failed = { ...nextPayload, failReason: ok };
      await patchMessagePayload(row.id, failed);
      setRows((current) => current.map((item) => (item.id === row.id ? { ...item, payload: failed } : item)));
    }
  }

  async function retry(row: MessageRecord) {
    if (row.payload?.failReason) {
      await retryReply(row);
      return;
    }
    if (row.sender !== 'user' || row.status !== 'failed') return;
    if (row.kind === 'text' && row.text) {
      setDraft(row.text);
      await deleteMessage(scope, row.id);
      setRows((current) => current.filter((item) => item.id !== row.id));
      return;
    }
    await retryReply(row);
  }

  async function remove(row: MessageRecord) {
    await deleteMessage(scope, row.id);
    setRows((current) => current.filter((item) => item.id !== row.id));
    setMenuId(null);
  }

  async function reroll(row: MessageRecord) {
    if (row.sender !== 'character' || typing) return;
    await deleteMessage(scope, row.id);
    setRows((current) => current.filter((item) => item.id !== row.id));
    setMenuId(null);
    const ok = await askReply('请换一种说法再回刚才那条。只输出新的正文。');
    if (typeof ok === 'string' && ok !== 'aborted') setNotice(ok);
  }

  async function loadEarlier() {
    const first = rows[0];
    if (!first) return;
    const older = await messagesBefore(scope, first.createdAt, 40);
    setHasMore(older.length === 40);
    setRows((current) => [...older, ...current]);
  }

  async function flipCard(row: MessageRecord, status: NonNullable<MessageRecord['payload']>['status']) {
    await patchMessagePayload(row.id, { ...row.payload, status });
    setRows((current) => current.map((item) => (item.id === row.id ? { ...item, payload: { ...item.payload, status } } : item)));
  }

  async function poke() {
    await compose({
      kind: 'system',
      payload: { card: 'poke' },
      wantReply: true,
      status: 'sent',
    });
  }

  return (
    <>
      {bg ? (
        <div
          className={`msg-room-bg is-${settings.backgroundMode || 'dot'}`}
          style={{ backgroundImage: `url(${bg})`, ['--veil' as string]: `${Math.min(80, settings.backgroundVeil ?? 20)}%` }}
        />
      ) : null}
      <div className={'msg-link' + (typing ? ' is-typ' : '')}>
        <LinkWave typing={typing} />
        <em>{notice || '已连接'}</em>
      </div>
      <div className="msg-ch" ref={listRef}>
        {rows.length === 0 ? (
          <div className="msg-empty-poke">
            <Face worldId={world.id} mediaId={character.avatarMediaId} label={character.name} onPoke={() => void poke()} />
            <p>还没有消息。双击头像可以戳一戳。</p>
          </div>
        ) : null}
        {hasMore ? (
          <button type="button" className="msg-more" onClick={() => void loadEarlier()}>
            更早的消息
          </button>
        ) : null}
        {groups.map((group) => (
          <Fragment key={group.key}>
            <button
              type="button"
              className="msg-day"
              aria-expanded={openDay === group.at}
              onClick={() => setOpenDay((value) => (value === group.at ? null : group.at))}
            >
              <span className="rel">{group.label}</span>
              <span className="cal">{group.cal}</span>
            </button>
            {group.messages.map((row) => (
              <article
                key={row.id}
                className={'msg-m ' + (row.sender === 'user' ? 'is-u' : 'is-c') + (row.status === 'pending' ? ' is-wait' : '')}
              >
                {row.sender === 'character' ? (
                  <Face worldId={world.id} mediaId={character.avatarMediaId} label={character.name} onPoke={() => void poke()} />
                ) : (
                  <Face worldId={world.id} mediaId={identity?.avatarMediaId} label={identity?.name || '我'} accent />
                )}
                <small>
                  {row.status === 'pending' ? '定时' : clockOf(row.createdAt)}
                  <ReadMarks on={row.readState === 'read'} />
                </small>
                {row.payload?.quotedText ? <q className="msg-q">{row.payload.quotedText}</q> : null}
                <MessageBody worldId={world.id} row={row} />
                {row.status === 'failed' || row.payload?.failReason ? (
                  <div className="msg-fail-box">
                    <p>{row.payload?.failReason || notice || '这条消息没发出去，原因不明。'}</p>
                    <button type="button" className="msg-fail" onClick={() => void retry(row)}>
                      按这个原因修好后，点此再试
                    </button>
                  </div>
                ) : null}
                {row.payload?.card === 'transfer' && row.payload.status === 'pending' ? (
                  <button type="button" className="msg-fail" onClick={() => void flipCard(row, 'received')}>
                    标记已收
                  </button>
                ) : null}
                {row.payload?.card === 'appointment' && row.payload.status === 'pending' ? (
                  <button type="button" className="msg-fail" onClick={() => void flipCard(row, 'accepted')}>
                    标记已确认
                  </button>
                ) : null}
                {row.sender === 'character' ? (
                  <button
                    type="button"
                    className="msg-roll"
                    aria-label="换一句"
                    title="换一句"
                    disabled={typing}
                    onClick={() => void reroll(row)}
                  >
                    <SvgIcon name="refresh" />
                  </button>
                ) : null}
                <button type="button" className="msg-act" aria-label="消息操作" onClick={() => setMenuId((id) => (id === row.id ? null : row.id))}>
                  ···
                </button>
                {menuId === row.id ? (
                  <div className="msg-acts">
                    <button type="button" onClick={() => { setQuote({ id: row.id, text: messageKind(row.kind).summarize(row) || '消息' }); setMenuId(null); }}>
                      引用
                    </button>
                    <button type="button" onClick={() => void remove(row)}>
                      删除
                    </button>
                    {row.sender === 'character' ? (
                      <button type="button" onClick={() => void reroll(row)}>
                        换一句
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </article>
            ))}
          </Fragment>
        ))}
        {typing ? (
          <TypingIndicator
            skin={settings.typingSkinId}
            label={typingLines[lineIndex % Math.max(1, typingLines.length)] || `${character.name} 正在输入…`}
          />
        ) : null}
      </div>
      <Composer
        worldId={world.id}
        name={character.name}
        draft={draft}
        typing={typing}
        quote={quote}
        placeholder={settings.placeholder.trim() || `写给 ${character.name}…`}
        onDraft={setDraft}
        onClearQuote={() => setQuote(undefined)}
        onCompose={compose}
        onAskReply={async () => {
          const ok = await askReply();
          if (typeof ok !== 'string' || ok === 'aborted') return;
          const lastUser = [...rows].reverse().find((row) => row.sender === 'user');
          if (!lastUser) return;
          const nextPayload = { ...lastUser.payload, failReason: ok };
          await patchMessagePayload(lastUser.id, nextPayload);
          setRows((current) => current.map((row) => (row.id === lastUser.id ? { ...row, payload: nextPayload } : row)));
        }}
      />
    </>
  );
}
