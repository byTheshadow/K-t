import { db } from './db';

const privateTables = [db.memories, db.worldBook, db.knowledge] as const;

export async function deleteWorld(worldId: string): Promise<void> {
  await db.transaction('rw', [db.worlds, db.identities, db.characters, db.sessions, db.messages, db.media, db.appInstalls, ...privateTables], async () => {
    await Promise.all([
      db.identities.where('worldId').equals(worldId).delete(),
      db.characters.where('worldId').equals(worldId).delete(),
      db.sessions.where('worldId').equals(worldId).delete(),
      db.messages.where('worldId').equals(worldId).delete(),
      db.media.where('worldId').equals(worldId).delete(),
      db.appInstalls.where('worldId').equals(worldId).delete(),
      ...privateTables.map((table) => table.where('worldId').equals(worldId).delete()),
    ]);
    await db.worlds.delete(worldId);
  });
}

/** Remove unreferenced media globally, or only within a selected world. */
export async function removeOrphanMedia(worldId?: string): Promise<number> {
  return db.transaction('rw', db.characters, db.messages, db.media, async () => {
    const referenced = new Set<string>();
    await db.characters.each((character) => {
      if (character.avatarMediaId) referenced.add(character.avatarMediaId);
    });
    await db.messages.each((message) => {
      for (const id of message.mediaIds ?? []) referenced.add(id);
    });
    const orphans: string[] = [];
    await db.media.each((media) => {
      if ((!worldId || media.worldId === worldId) && !referenced.has(media.id)) orphans.push(media.id);
    });
    await db.media.bulkDelete(orphans);
    return orphans.length;
  });
}

export function storageError(error: unknown): Error {
  if (error instanceof DOMException && ['QuotaExceededError', 'UnknownError'].includes(error.name)) {
    return new Error('本地存储空间不足。请导出备份并清理不再需要的世界或图片。');
  }
  return error instanceof Error ? error : new Error('本地数据操作失败。');
}
