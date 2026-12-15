import type { CharacterRecord, MessageKindId, MessagePayload, WorldIdentity, WorldRecord } from '../../data/db';
import { recentMessages, type ContextScope } from '../../data/scopedRepository';
import { contextLine } from '../../features/message/messageKinds';
import { requestTextCompletion, type ChatMessage } from './textProvider';
import { aiTimeLine } from '../../features/worlds/timeEngine';

function clip(value: string, max: number) {
  const text = value.trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export type CharacterReply = {
  kind: MessageKindId;
  text?: string;
  payload?: MessagePayload;
};

function durationFor(transcript: string) {
  return Math.min(16000, 800 + transcript.length * 70);
}

export function parseCharacterReply(raw: string): CharacterReply {
  const text = raw.trim();
  const tagged = text.match(/^(VOICE|PHOTO|IMAGE|语音|图片)\s*[:：]?\s*\r?\n?([\s\S]+)$/i);
  if (tagged) {
    const mark = tagged[1].toUpperCase();
    const body = tagged[2].trim();
    if (mark === 'VOICE' || mark === '语音') {
      return { kind: 'voice_text', payload: { transcript: body, durationMs: durationFor(body) } };
    }
    return { kind: 'image_text', payload: { description: body } };
  }
  return { kind: 'text', text };
}

export async function requestCharacterReply(input: {
  scope: ContextScope;
  world: WorldRecord;
  character: CharacterRecord;
  identity?: WorldIdentity;
  nudge?: string;
  signal?: AbortSignal;
}): Promise<CharacterReply> {
  const history = await recentMessages(input.scope, 24);
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        `你正在「${input.world.name}」这个世界里，以角色「${input.character.name}」的身份用手机发线上消息。`,
        aiTimeLine(input.world.timeEngine),
        '只输出角色会发出去的内容，不要解释、不要标签、不要扮演系统。',
        '默认发一条文字短信。若要发语音，第一行只写 VOICE，第二行写说出口的话。若要发一张照片，第一行只写 PHOTO，第二行写照片里能看见的画面。语音和照片对双方来说都是真实媒体。',
        input.nudge ? input.nudge : '',
        input.world.description ? `世界背景：${clip(input.world.description, 800)}` : '',
        input.character.profile ? `角色设定：${clip(input.character.profile, 800)}` : '',
        input.identity?.name
          ? `你面对的用户在本世界的身份叫「${input.identity.name}」。${clip(input.identity.profile || '', 400)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    },
    ...history
      .map((row) => ({
        role: row.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: contextLine(row),
      }))
      .filter((row) => row.content),
  ];

  const result = await requestTextCompletion({ messages, signal: input.signal });
  return parseCharacterReply(result.content);
}
