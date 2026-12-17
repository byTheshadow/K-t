import { db, type CharacterRecord, type PrivateEntry } from './db';
import { patchUserInsight } from './characterRepository';
import type { ContextScope } from './scopedRepository';

function clip(value: string, max: number) {
  const text = value.trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export type ReplyPrivate = {
  insight?: string;
  reflect?: string;
  memories: Array<{ keywords: string[]; content: string }>;
};

export async function listMemories(worldId: string, characterId: string) {
  const rows = await db.memories.where('[worldId+characterId]').equals([worldId, characterId]).toArray();
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function putMemory(input: {
  id?: string;
  worldId: string;
  characterId: string;
  content: string;
  keywords?: string[];
  sourceSessionId?: string;
  sourceConversationType?: PrivateEntry['sourceConversationType'];
}) {
  const content = input.content.trim();
  if (!content) throw new Error('记忆不能空。');
  const existing = input.id ? await db.memories.get(input.id) : undefined;
  if (existing && (existing.worldId !== input.worldId || existing.characterId !== input.characterId)) {
    throw new Error('记忆不属于这个角色。');
  }
  const now = Date.now();
  const row: PrivateEntry = {
    id: existing?.id ?? crypto.randomUUID(),
    worldId: input.worldId,
    characterId: input.characterId,
    content,
    keywords: (input.keywords ?? existing?.keywords ?? []).map((word) => word.trim()).filter(Boolean).slice(0, 8),
    sourceSessionId: input.sourceSessionId ?? existing?.sourceSessionId,
    sourceConversationType: input.sourceConversationType ?? existing?.sourceConversationType,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.memories.put(row);
  return row;
}

export async function deleteMemory(worldId: string, characterId: string, memoryId: string) {
  const row = await db.memories.get(memoryId);
  if (!row || row.worldId !== worldId || row.characterId !== characterId) return;
  await db.memories.delete(memoryId);
}

/** 同一轮回复尾巴落下，不再另打模型。 */
export async function applyReplyPrivate(scope: ContextScope, priv: ReplyPrivate): Promise<CharacterRecord | undefined> {
  const existing = await listMemories(scope.worldId, scope.characterId);
  if (priv.reflect?.trim()) {
    const content = clip(`反思：${priv.reflect.trim()}`, 280);
    if (!existing.some((row) => row.content === content)) {
      await putMemory({
        worldId: scope.worldId,
        characterId: scope.characterId,
        content,
        keywords: ['反思'],
        sourceSessionId: scope.sessionId,
        sourceConversationType: scope.conversationType,
      });
    }
  }
  for (const item of priv.memories.slice(0, 2)) {
    if (existing.some((row) => row.content === item.content)) continue;
    await putMemory({
      worldId: scope.worldId,
      characterId: scope.characterId,
      content: item.content,
      keywords: item.keywords,
      sourceSessionId: scope.sessionId,
      sourceConversationType: scope.conversationType,
    });
  }
  if (!priv.insight?.trim()) return undefined;
  return patchUserInsight(scope.worldId, scope.characterId, clip(priv.insight, 800));
}
