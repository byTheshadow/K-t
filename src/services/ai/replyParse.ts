import type { MessageKindId, MessagePayload, StickerRecord } from '../../data/db';
import { STICKERS } from '../../features/message/stickerPack';

export type CharacterReply = {
  kind: MessageKindId;
  text?: string;
  payload?: MessagePayload;
};

export type ReplyPrivate = {
  insight?: string;
  reflect?: string;
  memories: Array<{ keywords: string[]; content: string }>;
};

export type ParsedTurn = {
  reply: CharacterReply;
  priv: ReplyPrivate;
};

export function splitPrivateTail(raw: string) {
  const text = raw.trim().replace(/^```[a-z]*\s*/i, '').replace(/```$/, '').trim();
  const hit = text.match(/\n(?:@@|===AFTER===|<<<)\s*\n?/i);
  if (!hit || hit.index == null) return { visible: text, tail: '' };
  return { visible: text.slice(0, hit.index).trim(), tail: text.slice(hit.index + hit[0].length).trim() };
}

function parseMemoryLines(raw: string): Array<{ keywords: string[]; content: string }> {
  const out: Array<{ keywords: string[]; content: string }> = [];
  for (const line of raw.split(/\r?\n/)) {
    const text = line.trim();
    if (!/^MEM\b/i.test(text) && !text.startsWith('记忆')) continue;
    const body = text.replace(/^(MEM|记忆)\s*[:：|]?\s*/i, '');
    const parts = body.split('|').map((part) => part.trim());
    if (parts.length >= 2) {
      const keywords = parts[0].split(/[,，、\s]+/).filter(Boolean).slice(0, 8);
      const content = parts.slice(1).join(' | ').trim();
      if (content) out.push({ keywords, content: content.slice(0, 280) });
    } else if (body.length > 8) {
      out.push({ keywords: [], content: body.slice(0, 280) });
    }
  }
  return out.slice(0, 2);
}

export function parsePrivateTail(tail: string): ReplyPrivate {
  if (!tail.trim()) return { memories: [] };
  const map = fields(tail);
  return {
    insight: pick(map, ['view', 'insight', '理解']) || undefined,
    reflect: pick(map, ['reflect', '反思']) || undefined,
    memories: parseMemoryLines(tail),
  };
}

function durationFor(transcript: string) {
  return Math.min(16000, 800 + transcript.length * 70);
}

function fields(body: string) {
  const out: Record<string, string> = {};
  let key = '';
  for (const line of body.split(/\r?\n/)) {
    const hit = line.match(/^([A-Za-z\u4e00-\u9fff]+)\s*[:：]\s*(.*)$/);
    if (hit) {
      key = hit[1].trim().toLowerCase();
      out[key] = hit[2].trim();
    } else if (key) {
      out[key] = `${out[key]}\n${line}`.trim();
    }
  }
  return out;
}

function pick(map: Record<string, string>, names: string[]) {
  for (const name of names) {
    if (map[name]?.trim()) return map[name].trim();
  }
  return '';
}

function matchSticker(name: string, stickers: StickerRecord[]): CharacterReply {
  const q = name.trim().toLowerCase();
  const imported = stickers.find((row) => row.name.trim().toLowerCase() === q) ?? stickers.find((row) => row.name.toLowerCase().includes(q));
  if (imported) {
    return {
      kind: 'sticker',
      payload: { stickerId: imported.id, stickerMediaId: imported.mediaId, title: imported.name },
    };
  }
  const built = STICKERS.find((row) => row.label === name.trim() || row.id === q);
  return { kind: 'sticker', payload: { stickerId: built?.id || 'dot', title: built?.label || name.trim() || '表情' } };
}

export function parseTurn(raw: string, stickers: StickerRecord[] = []): ParsedTurn {
  const { visible, tail } = splitPrivateTail(raw);
  return { reply: parseCharacterReply(visible, stickers), priv: parsePrivateTail(tail) };
}

export function parseCharacterReply(raw: string, stickers: StickerRecord[] = []): CharacterReply {
  const text = raw.trim();
  const nl = text.indexOf('\n');
  const head = (nl === -1 ? text : text.slice(0, nl)).trim();
  const body = nl === -1 ? '' : text.slice(nl + 1).trim();
  const mark = head.replace(/[:：]\s*$/, '').toUpperCase();
  const map = fields(body);

  if (/^(VOICE|语音)$/i.test(mark)) {
    const spoken = pick(map, ['transcript', 'text', '内容']) || body || head.replace(/^(VOICE|语音)\s*[:：]?\s*/i, '');
    return { kind: 'voice_text', payload: { transcript: spoken, durationMs: durationFor(spoken) } };
  }
  if (/^(PHOTO|IMAGE|图片|照片)$/i.test(mark)) {
    const seen = pick(map, ['description', 'desc', '画面', '内容']) || body;
    return { kind: 'image_text', payload: { description: seen || '一张照片' } };
  }
  if (/^(STICKER|表情|表情包)$/i.test(mark)) {
    return matchSticker(pick(map, ['name', 'title', '名称']) || body || head, stickers);
  }
  if (/^(TRANSFER|PAY|转账)$/i.test(mark)) {
    return {
      kind: 'card',
      payload: {
        card: 'transfer',
        amount: pick(map, ['amount', '金额']) || '0',
        note: pick(map, ['note', '备注', '说明']),
        status: /received|已收/i.test(pick(map, ['status', '状态']))
          ? 'received'
          : /returned|已退/i.test(pick(map, ['status', '状态']))
            ? 'returned'
            : 'pending',
      },
    };
  }
  if (/^(GIFT|礼物)$/i.test(mark)) {
    return {
      kind: 'card',
      payload: {
        card: 'gift',
        title: pick(map, ['title', 'name', '名称']) || body || '一份礼物',
        note: pick(map, ['note', '寄语', '备注']),
        amount: pick(map, ['amount', '金额']) || undefined,
      },
    };
  }
  if (/^(FOOD|外卖)$/i.test(mark)) {
    return {
      kind: 'card',
      payload: {
        card: 'food',
        title: pick(map, ['title', 'name', '餐品', '名称']) || '一份餐',
        merchant: pick(map, ['merchant', '店', '商家']) || undefined,
        eta: pick(map, ['eta', '时间']) || undefined,
        note: pick(map, ['note', '叮嘱', '备注']) || undefined,
      },
    };
  }
  if (/^(LOCATION|LOC|地点)$/i.test(mark)) {
    return {
      kind: 'card',
      payload: {
        card: 'location',
        title: pick(map, ['title', 'name', '地点', '名称']) || body || '一个地方',
        note: pick(map, ['note', '感想', '备注']) || undefined,
      },
    };
  }
  if (/^(POKE|戳|戳一戳)$/i.test(mark)) {
    return { kind: 'system', payload: { card: 'poke' } };
  }
  return { kind: 'text', text };
}
