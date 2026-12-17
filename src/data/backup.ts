import { db, type MediaRecord, type WorldRecord, type CharacterRecord, type SessionRecord, type MessageRecord } from './db';
import { storageError } from './dataMaintenance';
import { prepareImage, revokeMediaObjectUrls } from '../services/media/imageStorage';
import type { Table } from 'dexie';

const TABLES = ['worlds', 'identities', 'characters', 'sessions', 'messages', 'memories', 'worldBook', 'knowledge', 'settings'] as const;
const EXTRA_TABLES = ['appInstalls', 'chatSettings', 'stickers', 'calendarEvents', 'lightconeEvents'] as const;
const MAX_BACKUP_BYTES = 100 * 1024 * 1024;
const MAX_MEDIA_BYTES = 20 * 1024 * 1024;
type EncodedMedia = Omit<MediaRecord, 'blob' | 'thumbnailBlob'> & { blob: string; thumbnailBlob?: string };
type Backup = { format: 'kt-local-backup'; version: 2; exportedAt: number; tables: Record<string, unknown[]>; media: EncodedMedia[] };

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return btoa(parts.join(''));
}
function base64ToBlob(encoded: string, mimeType: string): Blob {
  const binary = atob(encoded);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < binary.length; i += 8192) parts.push(Uint8Array.from(binary.slice(i, i + 8192), (char) => char.charCodeAt(0)));
  return new Blob(parts, { type: mimeType });
}
export async function exportBackup(): Promise<Blob> {
  const tables: Record<string, unknown[]> = {};
  for (const name of TABLES) tables[name] = await db[name].toArray();
  for (const name of EXTRA_TABLES) tables[name] = await db[name].toArray();
  const media: EncodedMedia[] = [];
  let bytes = 0;
  for (const id of await db.media.toCollection().primaryKeys()) {
    const row = await db.media.get(id);
    if (!row) continue;
    bytes += row.blob.size + (row.thumbnailBlob?.size ?? 0);
    if (bytes > MAX_BACKUP_BYTES) throw new Error('备份超过 100 MB，请先清理不再使用的图片。');
    media.push({ id: row.id, worldId: row.worldId, mimeType: row.mimeType, byteSize: row.byteSize,
      width: row.width, height: row.height, createdAt: row.createdAt, blob: await blobToBase64(row.blob),
      thumbnailBlob: row.thumbnailBlob ? await blobToBase64(row.thumbnailBlob) : undefined });
  }
  return new Blob([JSON.stringify({ format: 'kt-local-backup', version: 2, exportedAt: Date.now(), tables, media })], { type: 'application/json' });
}
function records<T>(backup: Backup, name: string): T[] { return backup.tables[name] as T[]; }
function validBackup(backup: Backup): boolean {
  if (!backup || backup.format !== 'kt-local-backup' || backup.version !== 2 || !backup.tables ||
      !Array.isArray(backup.media) || TABLES.some((name) => !Array.isArray(backup.tables[name]))) return false;
  if (backup.tables.appInstalls !== undefined && !Array.isArray(backup.tables.appInstalls)) return false;
  if (backup.tables.stickers !== undefined && !Array.isArray(backup.tables.stickers)) return false;
  const worlds = new Set(records<WorldRecord>(backup, 'worlds').map((x) => x.id));
  const characters = new Map(records<CharacterRecord>(backup, 'characters').map((x) => [x.id, x.worldId]));
  const sessions = new Map(records<SessionRecord>(backup, 'sessions').map((x) => [x.id, x]));
  const mediaWorld = new Map<string, string>();
  for (const item of backup.media) {
    if (!item || typeof item.id !== 'string' || !worlds.has(item.worldId) || typeof item.blob !== 'string' ||
        !Number.isFinite(item.byteSize) || item.byteSize < 0 || item.byteSize > MAX_MEDIA_BYTES ||
        typeof item.mimeType !== 'string' || !(item.mimeType.startsWith('image/') || item.mimeType.startsWith('audio/'))) return false;
    if (mediaWorld.has(item.id)) return false;
    mediaWorld.set(item.id, item.worldId);
  }
  if (records<CharacterRecord>(backup, 'characters').some((x) =>
    !worlds.has(x.worldId) || (x.avatarMediaId && mediaWorld.get(x.avatarMediaId) !== x.worldId))) return false;
  if (records<SessionRecord>(backup, 'sessions').some((x) =>
    !worlds.has(x.worldId) || characters.get(x.characterId) !== x.worldId)) return false;
  if (records<MessageRecord>(backup, 'messages').some((x) => {
    const session = sessions.get(x.sessionId);
    return !session || session.worldId !== x.worldId || session.characterId !== x.characterId ||
      session.conversationType !== x.conversationType || x.mediaIds?.some((id) => mediaWorld.get(id) !== x.worldId);
  })) return false;
  for (const name of ['memories', 'worldBook', 'knowledge'] as const) {
    if (records<{ worldId: string; characterId: string }>(backup, name).some((x) => characters.get(x.characterId) !== x.worldId)) return false;
  }
  if (
    records<{ worldId: string; avatarMediaId?: string }>(backup, 'identities').some(
      (x) => !worlds.has(x.worldId) || (x.avatarMediaId && mediaWorld.get(x.avatarMediaId) !== x.worldId),
    )
  ) {
    return false;
  }
  const installs = backup.tables.appInstalls;
  if (Array.isArray(installs) && installs.some((row) => typeof row !== 'object' || !row || !worlds.has((row as { worldId: string }).worldId))) {
    return false;
  }
  const chatSettings = backup.tables.chatSettings;
  if (Array.isArray(chatSettings) && chatSettings.some((row) => typeof row !== 'object' || !row || !worlds.has((row as { worldId: string }).worldId))) {
    return false;
  }
  const stickers = backup.tables.stickers;
  if (Array.isArray(stickers) && stickers.some((row) => typeof row !== 'object' || !row || !worlds.has((row as { worldId: string }).worldId))) {
    return false;
  }
  const calendarEvents = backup.tables.calendarEvents;
  if (Array.isArray(calendarEvents) && calendarEvents.some((row) => typeof row !== 'object' || !row || !worlds.has((row as { worldId: string }).worldId))) {
    return false;
  }
  const lightconeEvents = backup.tables.lightconeEvents;
  if (Array.isArray(lightconeEvents) && lightconeEvents.some((row) => typeof row !== 'object' || !row || !worlds.has((row as { worldId: string }).worldId))) {
    return false;
  }
  return true;
}

/**
 * Restoring a backup replaces all local business data. Callers must require
 * explicit user confirmation and pass replaceExisting: true after it.
 */
export async function importBackup(file: File, options?: { replaceExisting?: boolean }): Promise<void> {
  if (options?.replaceExisting !== true) throw new Error('必须先确认替换当前本地数据。');
  if (file.size > MAX_BACKUP_BYTES * 1.4) throw new Error('备份文件过大。');
  let parsed: Backup;
  try { parsed = JSON.parse(await file.text()) as Backup; }
  catch { throw new Error('备份文件不是有效的 JSON。'); }
  try { if (!validBackup(parsed)) throw new Error('备份格式、版本或数据关联无效。'); }
  catch { throw new Error('备份格式、版本或数据关联无效。'); }

  let media: MediaRecord[];
  try {
    media = await Promise.all(parsed.media.map(async (row) => {
      const blob = base64ToBlob(row.blob, row.mimeType);
      if (blob.size !== row.byteSize || blob.size > MAX_MEDIA_BYTES) throw new Error('媒体大小不匹配。');
      if (row.mimeType.startsWith('audio/')) {
        return {
          id: row.id,
          worldId: row.worldId,
          blob,
          mimeType: row.mimeType,
          byteSize: blob.size,
          width: 0,
          height: 0,
          createdAt: row.createdAt,
        };
      }
      const prepared = await prepareImage(blob);
      return {
        id: row.id,
        worldId: row.worldId,
        blob: prepared.blob,
        thumbnailBlob: prepared.thumbnailBlob,
        mimeType: prepared.mimeType,
        byteSize: prepared.byteSize,
        width: prepared.width,
        height: prepared.height,
        createdAt: row.createdAt,
      };
    }));
  } catch { throw new Error('备份中的图片数据损坏。'); }

  const tables = [...TABLES.map((name) => db[name] as Table<unknown, string>), db.appInstalls as Table<unknown, string>, db.chatSettings as Table<unknown, string>, db.stickers as Table<unknown, string>, db.calendarEvents as Table<unknown, string>, db.lightconeEvents as Table<unknown, string>, db.media as Table<unknown, string>];
  try {
    revokeMediaObjectUrls((await db.media.toCollection().primaryKeys()).map(String));
    await db.transaction('rw', tables, async () => {
      for (const table of tables) await table.clear();
      for (const name of TABLES) await (db[name] as Table<unknown, string>).bulkAdd(parsed.tables[name]);
      const installs = parsed.tables.appInstalls;
      if (Array.isArray(installs) && installs.length) await db.appInstalls.bulkAdd(installs as never[]);
      const chatSettings = parsed.tables.chatSettings;
      if (Array.isArray(chatSettings) && chatSettings.length) await db.chatSettings.bulkAdd(chatSettings as never[]);
      const stickers = parsed.tables.stickers;
      if (Array.isArray(stickers) && stickers.length) await db.stickers.bulkAdd(stickers as never[]);
      const calendarEvents = parsed.tables.calendarEvents;
      if (Array.isArray(calendarEvents) && calendarEvents.length) await db.calendarEvents.bulkAdd(calendarEvents as never[]);
      const lightconeEvents = parsed.tables.lightconeEvents;
      if (Array.isArray(lightconeEvents) && lightconeEvents.length) await db.lightconeEvents.bulkAdd(lightconeEvents as never[]);
      await db.media.bulkAdd(media);
    });
  } catch (error) { throw storageError(error); }
}

