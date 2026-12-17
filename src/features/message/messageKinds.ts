import type { MessageKindId, MessageRecord } from '../../data/db';

export type MessageKindHandler = {
  id: MessageKindId;
  summarize: (message: MessageRecord) => string;
};

const textKind: MessageKindHandler = {
  id: 'text',
  summarize: (message) => message.text?.trim() || '',
};

function cardLabel(message: MessageRecord) {
  switch (message.payload?.card) {
    case 'transfer':
      return `转账 ${message.payload.amount ?? ''}`.trim();
    case 'gift':
      return `礼物 ${message.payload.title ?? ''}`.trim();
    case 'food':
      return `外卖 ${message.payload.title ?? ''}`.trim();
    case 'location':
      return `地点 ${message.payload.title ?? ''}`.trim();
    case 'appointment':
      return `预约 ${message.payload.title ?? ''}`.trim();
    case 'poke':
      return '戳了你一下';
    default:
      return message.text?.trim() || '卡片';
  }
}

const handlers: Record<MessageKindId, MessageKindHandler> = {
  text: textKind,
  sticker: { id: 'sticker', summarize: () => '表情' },
  voice_text: { id: 'voice_text', summarize: (message) => message.payload?.transcript || message.text || '语音' },
  image_text: { id: 'image_text', summarize: (message) => message.payload?.description || '图片' },
  voice: { id: 'voice', summarize: (message) => message.payload?.transcript || '语音' },
  image: { id: 'image', summarize: () => '图片' },
  image_gen: { id: 'image_gen', summarize: (message) => message.payload?.genPrompt || '生图' },
  card: { id: 'card', summarize: cardLabel },
  system: { id: 'system', summarize: cardLabel },
};

export function messageKind(id: MessageKindId | undefined): MessageKindHandler {
  return handlers[id ?? 'text'] ?? textKind;
}

export function registerMessageKind(handler: MessageKindHandler) {
  handlers[handler.id] = handler;
}

function cardContext(message: MessageRecord) {
  const p = message.payload;
  if (!p?.card) return messageKind(message.kind).summarize(message);
  const bits = [cardLabel(message)];
  if (p.note) bits.push(p.note);
  if (p.status) bits.push(`状态 ${p.status}`);
  if (p.merchant) bits.push(p.merchant);
  if (p.eta) bits.push(p.eta);
  if (p.description) bits.push(p.description);
  return bits.filter(Boolean).join(' · ');
}

export function contextLine(message: MessageRecord) {
  if (message.kind === 'voice_text' || message.kind === 'voice') {
    const spoken = message.payload?.transcript?.trim() || message.text?.trim();
    return spoken ? `[语音] ${spoken}` : '[语音]';
  }
  if (message.kind === 'image_text' || message.kind === 'image' || message.kind === 'image_gen') {
    const seen = message.payload?.description?.trim() || message.payload?.genPrompt?.trim() || message.text?.trim();
    return seen ? `[图片] ${seen}` : '[图片]';
  }
  if (message.kind === 'sticker') {
    return `[表情包] ${message.payload?.title || message.payload?.stickerId || '一张贴纸'}`;
  }
  if (message.kind === 'card' || message.kind === 'system') {
    const line = cardContext(message);
    return line ? `[卡片] ${line}` : '';
  }
  if (message.kind === 'text' && message.text?.trim()) {
    return message.text.trim();
  }
  const summary = messageKind(message.kind).summarize(message);
  return summary ? `[${summary}]` : '';
}
