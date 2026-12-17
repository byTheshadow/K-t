import { db, type CharacterKind, type CharacterRecord, type CharacterRelation } from './db';
import { purgeMediaIds } from '../services/media/imageStorage';
import { storageError } from './dataMaintenance';

function joinProfile(input: Pick<CharacterRecord, 'appearance' | 'background' | 'notes'>) {
  return [input.appearance, input.background, input.notes].map((part) => (part ?? '').trim()).filter(Boolean).join('\n');
}

export async function putCharacter(input: {
  id?: string;
  worldId: string;
  name: string;
  kind?: CharacterKind;
  appearance?: string;
  background?: string;
  notes?: string;
  relations?: CharacterRelation[];
  avatarMediaId?: string | null;
}) {
  const now = Date.now();
  const existing = input.id ? await db.characters.get(input.id) : undefined;
  if (existing && existing.worldId !== input.worldId) throw new Error('角色不属于这个世界。');
  const appearance = (input.appearance ?? existing?.appearance ?? '').trim();
  const background = (input.background ?? existing?.background ?? '').trim();
  const notes = (input.notes ?? existing?.notes ?? '').trim();
  const next: CharacterRecord = {
    id: existing?.id ?? input.id ?? crypto.randomUUID(),
    worldId: input.worldId,
    name: input.name.trim() || '未命名',
    kind: input.kind ?? existing?.kind ?? 'character',
    appearance,
    background,
    notes,
    relations: (input.relations ?? existing?.relations ?? []).map((row) => ({ to: row.to.trim(), label: row.label.trim() })).filter((row) => row.to || row.label),
    profile: joinProfile({ appearance, background, notes }) || existing?.profile || '',
    avatarMediaId: input.avatarMediaId === null ? undefined : input.avatarMediaId ?? existing?.avatarMediaId,
    userInsight: existing?.userInsight,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  try {
    await db.characters.put(next);
  } catch (error) {
    throw storageError(error);
  }
  return next;
}

export async function patchUserInsight(worldId: string, characterId: string, userInsight: string) {
  const row = await db.characters.get(characterId);
  if (!row || row.worldId !== worldId) throw new Error('角色不属于这个世界。');
  const next = { ...row, userInsight: userInsight.trim(), updatedAt: Date.now() };
  await db.characters.put(next);
  return next;
}

export async function deleteCharacter(worldId: string, characterId: string) {
  const row = await db.characters.get(characterId);
  if (!row || row.worldId !== worldId) return;
  const mediaIds = row.avatarMediaId ? [row.avatarMediaId] : [];
  const sessionIds = (await db.sessions.where('worldId').equals(worldId).toArray())
    .filter((session) => session.characterId === characterId)
    .map((session) => session.id);
  const messageIds = (await db.messages.where('worldId').equals(worldId).toArray())
    .filter((message) => message.characterId === characterId)
    .map((message) => message.id);
  const settingIds = (await db.chatSettings.where('worldId').equals(worldId).toArray())
    .filter((item) => item.characterId === characterId)
    .map((item) => item.id);
  await db.transaction('rw', [db.characters, db.sessions, db.messages, db.chatSettings, db.memories, db.worldBook, db.knowledge], async () => {
    if (sessionIds.length) await db.sessions.bulkDelete(sessionIds);
    if (messageIds.length) await db.messages.bulkDelete(messageIds);
    if (settingIds.length) await db.chatSettings.bulkDelete(settingIds);
    await db.memories.where('[worldId+characterId]').equals([worldId, characterId]).delete();
    await db.worldBook.where('[worldId+characterId]').equals([worldId, characterId]).delete();
    await db.knowledge.where('[worldId+characterId]').equals([worldId, characterId]).delete();
    await db.characters.delete(characterId);
  });
  if (mediaIds.length) await purgeMediaIds(worldId, mediaIds);
}
