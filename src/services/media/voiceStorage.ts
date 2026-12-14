import { db, type MediaRecord } from '../../data/db';

const MAX_VOICE_BYTES = 8 * 1024 * 1024;

export async function saveVoiceBlob(worldId: string, blob: Blob): Promise<MediaRecord> {
  if (!(await db.worlds.get(worldId))) throw new Error('找不到所属世界。');
  if (blob.size > MAX_VOICE_BYTES) throw new Error('语音过长，请再录一段更短的。');
  const record: MediaRecord = {
    id: crypto.randomUUID(),
    worldId,
    blob,
    mimeType: blob.type || 'audio/webm',
    byteSize: blob.size,
    width: 0,
    height: 0,
    createdAt: Date.now(),
  };
  await db.media.add(record);
  return record;
}
