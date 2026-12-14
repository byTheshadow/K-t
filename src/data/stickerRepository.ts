import { db, type StickerRecord } from './db';
import { deleteMedia, saveWorldImage } from '../services/media/imageStorage';

function id() {
  return crypto.randomUUID();
}

export async function listStickers(worldId: string) {
  const rows = await db.stickers.where('worldId').equals(worldId).toArray();
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

export async function addSticker(worldId: string, file: File | Blob, name: string): Promise<StickerRecord> {
  const media = await saveWorldImage(worldId, file);
  const row: StickerRecord = {
    id: id(),
    worldId,
    name: name.trim() || '表情',
    mediaId: media.id,
    createdAt: Date.now(),
  };
  await db.stickers.add(row);
  return row;
}

export async function removeSticker(worldId: string, stickerId: string) {
  const row = await db.stickers.get(stickerId);
  if (!row || row.worldId !== worldId) return;
  await db.stickers.delete(stickerId);
  await deleteMedia(worldId, row.mediaId);
}
