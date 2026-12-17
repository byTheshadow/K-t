import { db } from './db';
import { purgeMediaIds, revokeMediaObjectUrls } from '../services/media/imageStorage';

const privateTables = [db.memories, db.worldBook, db.knowledge] as const;

export async function deleteWorld(worldId: string): Promise<void> {
  const mediaIds = (await db.media.where('worldId').equals(worldId).primaryKeys()).map(String);
  revokeMediaObjectUrls(mediaIds);
  await db.transaction('rw', [db.worlds, db.identities, db.characters, db.sessions, db.messages, db.media, db.appInstalls, db.chatSettings, db.stickers, db.calendarEvents, db.lightconeEvents, ...privateTables], async () => {
    await Promise.all([
      db.identities.where('worldId').equals(worldId).delete(),
      db.characters.where('worldId').equals(worldId).delete(),
      db.sessions.where('worldId').equals(worldId).delete(),
      db.messages.where('worldId').equals(worldId).delete(),
      db.media.where('worldId').equals(worldId).delete(),
      db.appInstalls.where('worldId').equals(worldId).delete(),
      db.chatSettings.where('worldId').equals(worldId).delete(),
      db.stickers.where('worldId').equals(worldId).delete(),
      db.calendarEvents.where('worldId').equals(worldId).delete(),
      db.lightconeEvents.where('worldId').equals(worldId).delete(),
      ...privateTables.map((table) => table.where('worldId').equals(worldId).delete()),
    ]);
    await db.worlds.delete(worldId);
  });
}

export async function referencedMediaIds(worldId?: string): Promise<Set<string>> {
  const referenced = new Set<string>();
  await db.characters.each((character) => {
    if (worldId && character.worldId !== worldId) return;
    if (character.avatarMediaId) referenced.add(character.avatarMediaId);
  });
  await db.identities.each((identity) => {
    if (worldId && identity.worldId !== worldId) return;
    if (identity.avatarMediaId) referenced.add(identity.avatarMediaId);
  });
  await db.messages.each((message) => {
    if (worldId && message.worldId !== worldId) return;
    for (const id of message.mediaIds ?? []) referenced.add(id);
  });
  await db.chatSettings.each((settings) => {
    if (worldId && settings.worldId !== worldId) return;
    if (settings.backgroundMediaId) referenced.add(settings.backgroundMediaId);
  });
  await db.stickers.each((sticker) => {
    if (worldId && sticker.worldId !== worldId) return;
    if (sticker.mediaId) referenced.add(sticker.mediaId);
  });
  return referenced;
}

/** Remove unreferenced media globally, or only within a selected world. Blobs are dropped from IndexedDB. */
export async function removeOrphanMedia(worldId?: string): Promise<number> {
  const referenced = await referencedMediaIds(worldId);
  const orphans: string[] = [];
  await db.media.each((media) => {
    if ((!worldId || media.worldId === worldId) && !referenced.has(media.id)) orphans.push(media.id);
  });
  if (!orphans.length) return 0;
  await purgeMediaIds(worldId, orphans);
  return orphans.length;
}

export async function deleteMessageMediaForWorld(worldId: string): Promise<void> {
  const ids: string[] = [];
  await db.messages.where('worldId').equals(worldId).each((message) => {
    for (const id of message.mediaIds ?? []) ids.push(id);
  });
  await purgeMediaIds(worldId, ids);
}

export function storageError(error: unknown): Error {
  if (error instanceof DOMException && ['QuotaExceededError', 'UnknownError'].includes(error.name)) {
    return new Error('本地存储空间不足。请导出备份并清理不再需要的世界或图片。');
  }
  return error instanceof Error ? error : new Error('本地数据操作失败。');
}
