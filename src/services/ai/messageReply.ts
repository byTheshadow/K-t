import type { CharacterRecord, WorldIdentity, WorldRecord } from '../../data/db';
import { recentMessages, type ContextScope } from '../../data/scopedRepository';
import { contextLine } from '../../features/message/messageKinds';
import { requestTextCompletion, type ChatMessage } from './textProvider';

function clip(value: string, max: number) {
  const text = value.trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export async function requestCharacterReply(input: {
  scope: ContextScope;
  world: WorldRecord;
  character: CharacterRecord;
  identity?: WorldIdentity;
  nudge?: string;
  signal?: AbortSignal;
}): Promise<string> {
  const history = await recentMessages(input.scope, 24);
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        `你正在「${input.world.name}」这个世界里，以角色「${input.character.name}」的身份用手机发线上消息。`,
        '只输出角色会发出去的正文，不要解释、不要标签、不要扮演系统。',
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
  return result.content.trim();
}
