import type { MessageRecord } from '../../data/db';
import { useImageObjectUrl } from '../../services/media/useImageObjectUrl';
import { LocationSketch } from './LocationSketch';
import { StickerArt } from './stickerPack';
import { GiftMark } from './GiftMark';

function Waveform({ durationMs }: { durationMs?: number }) {
  const bars = 18;
  const span = Math.max(1, Math.round((durationMs ?? 1200) / 180));
  return (
    <svg className="msg-wave" viewBox="0 0 90 24" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => {
        const h = 6 + ((i * 7 + span * 3) % 14);
        return <rect key={i} x={i * 5} y={(24 - h) / 2} width="3" height={h} rx="1" />;
      })}
    </svg>
  );
}

function ImageBubble({ worldId, mediaId }: { worldId: string; mediaId?: string }) {
  const url = useImageObjectUrl(worldId, mediaId, false);
  if (!url) return <p className="msg-t">图片</p>;
  return <img className="msg-photo" src={url} alt="" />;
}

function VoiceBubble({ worldId, row }: { worldId: string; row: MessageRecord }) {
  const url = useImageObjectUrl(worldId, row.mediaIds?.[0], false);
  const ms = row.payload?.durationMs ?? 0;
  const sec = Math.max(1, Math.round(ms / 1000));
  return (
    <div className="msg-voice">
      <Waveform durationMs={ms} />
      {url ? <audio controls src={url} preload="metadata" /> : null}
      <span>{sec}″</span>
      {row.payload?.transcript ? <p>{row.payload.transcript}</p> : null}
    </div>
  );
}

function CardBubble({ row }: { row: MessageRecord }) {
  const card = row.payload?.card;
  if (card === 'location') {
    return (
      <div className="msg-card">
        <LocationSketch />
        {row.payload?.title ? <strong>{row.payload.title}</strong> : null}
        {row.payload?.note ? <p>{row.payload.note}</p> : null}
      </div>
    );
  }
  if (card === 'transfer') {
    return (
      <div className="msg-card is-pay">
        <em>转账</em>
        <b>¥ {row.payload?.amount || '0.00'}</b>
        {row.payload?.note ? <p>{row.payload.note}</p> : null}
        <small>{row.payload?.status === 'received' ? '已收' : row.payload?.status === 'returned' ? '已退' : '待收'}</small>
      </div>
    );
  }
  if (card === 'gift') {
    return (
      <div className="msg-card is-gift">
        <GiftMark />
        <strong>{row.payload?.title || '一份礼物'}</strong>
        {row.payload?.note ? <p>{row.payload.note}</p> : null}
      </div>
    );
  }
  if (card === 'food') {
    return (
      <div className="msg-card">
        <em>外卖</em>
        <strong>{row.payload?.title || '一份餐'}</strong>
        {row.payload?.merchant ? <p>{row.payload.merchant}</p> : null}
        {row.payload?.eta ? <small>约 {row.payload.eta}</small> : null}
        {row.payload?.note ? <p>{row.payload.note}</p> : null}
      </div>
    );
  }
  if (card === 'appointment') {
    return (
      <div className="msg-card">
        <em>预约</em>
        <strong>{row.payload?.title || '一件事'}</strong>
        {row.payload?.note ? <p>{row.payload.note}</p> : null}
        <small>
          {row.payload?.status === 'accepted' ? '已确认' : row.payload?.status === 'declined' ? '已拒绝' : '待确认'}
        </small>
      </div>
    );
  }
  if (card === 'poke') {
    return (
      <p className="msg-poke">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="7" fill="none" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </svg>
        戳了一下
      </p>
    );
  }
  return <p className="msg-t">{row.text}</p>;
}

export function MessageBody({ worldId, row }: { worldId: string; row: MessageRecord }) {
  if (row.kind === 'sticker') {
    const mediaId = row.payload?.stickerMediaId || row.mediaIds?.[0];
    if (mediaId) {
      return (
        <div className="msg-stk is-real">
          <ImageBubble worldId={worldId} mediaId={mediaId} />
        </div>
      );
    }
    return (
      <div className="msg-stk">
        <StickerArt id={row.payload?.stickerId || 'dot'} />
      </div>
    );
  }
  if (row.kind === 'voice_text') {
    const ms = row.payload?.durationMs ?? 0;
    const sec = Math.max(1, Math.round(ms / 1000));
    return (
      <div className="msg-voice is-plain">
        <Waveform durationMs={ms} />
        <span>{sec}″</span>
      </div>
    );
  }
  if (row.kind === 'image_text') {
    return (
      <div className="msg-photo-text">
        <div className="msg-photo-frame" aria-hidden="true" />
        <p>{row.payload?.description || row.text}</p>
      </div>
    );
  }
  if (row.kind === 'voice') return <VoiceBubble worldId={worldId} row={row} />;
  if (row.kind === 'image') return <ImageBubble worldId={worldId} mediaId={row.mediaIds?.[0]} />;
  if (row.kind === 'image_gen') {
    return (
      <div className="msg-card is-sketch">
        <em>{row.status === 'pending' ? '生图中' : row.status === 'failed' ? '生图未接入' : '生图'}</em>
        <p>{row.payload?.genPrompt || row.text}</p>
      </div>
    );
  }
  if (row.kind === 'card' || row.kind === 'system') return <CardBubble row={row} />;
  return <p className="msg-t">{row.text}</p>;
}
