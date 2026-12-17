import { db, type MediaRecord } from '../../data/db';

function asStorageError(error: unknown): Error {
  if (error instanceof DOMException && ['QuotaExceededError', 'UnknownError'].includes(error.name)) {
    return new Error('本地存储空间不足。请导出备份并清理不再需要的世界或图片。');
  }
  return error instanceof Error ? error : new Error('本地数据操作失败。');
}

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const DISPLAY_EDGE = 1600;
const THUMBNAIL_EDGE = 360;
const DISPLAY_QUALITY = 0.82;
const THUMB_QUALITY = 0.72;
const MAX_STORE_BYTES = 1_200_000;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/bmp']);

export type PreparedImage = {
  blob: Blob;
  thumbnailBlob: Blob;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
};

const objectUrls = new Map<string, { url: string; refs: number }>();

function cacheKey(mediaId: string, thumbnail: boolean) {
  return `${mediaId}:${thumbnail ? 't' : 'f'}`;
}

function revokeSlot(key: string) {
  const slot = objectUrls.get(key);
  if (!slot) return;
  URL.revokeObjectURL(slot.url);
  objectUrls.delete(key);
}

export function revokeMediaObjectUrls(mediaIds: Iterable<string>): void {
  const ids = new Set(mediaIds);
  for (const key of [...objectUrls.keys()]) {
    const id = key.slice(0, key.lastIndexOf(':'));
    if (ids.has(id)) revokeSlot(key);
  }
}

function sniffType(file: Blob): string {
  const type = (file.type || '').toLowerCase();
  if (type === 'image/jpg') return 'image/jpeg';
  return type;
}

async function supportsWebp(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.5));
  canvas.width = canvas.height = 0;
  return Boolean(blob && blob.type === 'image/webp' && blob.size > 0);
}

let webpReady: Promise<boolean> | undefined;

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('图片压缩失败。'))), mime, quality);
  });
}

async function encodeFrame(
  bitmap: ImageBitmap,
  maxEdge: number,
  quality: number,
  mime: string,
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d', { alpha: mime !== 'image/jpeg' });
    if (!context) throw new Error('无法处理这张图片。');
    if (mime === 'image/jpeg') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(bitmap, 0, 0, width, height);
    let blob = await canvasToBlob(canvas, mime, quality);
    let q = quality;
    while (blob.size > MAX_STORE_BYTES && q > 0.45) {
      q -= 0.12;
      blob = await canvasToBlob(canvas, mime, q);
    }
    if (blob.size > MAX_STORE_BYTES && maxEdge > 960) {
      return encodeFrame(bitmap, Math.floor(maxEdge * 0.75), q, mime);
    }
    if (blob.size > MAX_STORE_BYTES) throw new Error('压缩后仍过大，请换一张更小的图。');
    return { blob, width, height };
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function prepareImage(file: Blob): Promise<PreparedImage> {
  const type = sniffType(file);
  if (type === 'image/heic' || type === 'image/heif') {
    throw new Error('暂不支持 HEIC 照片，请先转换为 JPEG。');
  }
  if (type && !ACCEPTED_IMAGE_TYPES.has(type)) {
    throw new Error('暂不支持这种图片格式；HEIC 照片请先转换为 JPEG。');
  }
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('图片必须小于 20 MB。');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('浏览器无法读取这张图片，请换用 JPEG、PNG 或 WebP。');
  }

  try {
    if (bitmap.width * bitmap.height > MAX_PIXELS) throw new Error('图片像素过大，请先缩小后再添加。');
    const mime = (await (webpReady ??= supportsWebp())) ? 'image/webp' : 'image/jpeg';
    const display = await encodeFrame(bitmap, DISPLAY_EDGE, DISPLAY_QUALITY, mime);
    const thumb = await encodeFrame(bitmap, THUMBNAIL_EDGE, THUMB_QUALITY, mime);
    return {
      blob: display.blob,
      thumbnailBlob: thumb.blob,
      mimeType: mime,
      byteSize: display.blob.size,
      width: display.width,
      height: display.height,
    };
  } finally {
    bitmap.close();
  }
}

export function mediaRecordFromPrepared(worldId: string, prepared: PreparedImage, id = crypto.randomUUID()): MediaRecord {
  return {
    id,
    worldId,
    blob: prepared.blob,
    mimeType: prepared.mimeType,
    byteSize: prepared.byteSize,
    width: prepared.width,
    height: prepared.height,
    thumbnailBlob: prepared.thumbnailBlob,
    createdAt: Date.now(),
  };
}

export async function savePreparedImage(worldId: string, prepared: PreparedImage): Promise<MediaRecord> {
  if (!(await db.worlds.get(worldId))) throw new Error('找不到所属世界。');
  const record = mediaRecordFromPrepared(worldId, prepared);
  try {
    await db.media.add(record);
  } catch (error) {
    throw asStorageError(error);
  }
  return record;
}

export async function saveWorldImage(worldId: string, file: File | Blob): Promise<MediaRecord> {
  return savePreparedImage(worldId, await prepareImage(file));
}

export async function getImageObjectUrl(worldId: string, mediaId: string, thumbnail = true): Promise<string> {
  const key = cacheKey(mediaId, thumbnail);
  const hit = objectUrls.get(key);
  if (hit) {
    hit.refs += 1;
    return hit.url;
  }
  const media = await db.media.get(mediaId);
  if (!media || media.worldId !== worldId) throw new Error('找不到当前世界的图片。');
  const source = thumbnail && media.thumbnailBlob ? media.thumbnailBlob : media.blob;
  const url = URL.createObjectURL(source);
  objectUrls.set(key, { url, refs: 1 });
  return url;
}

export function releaseImageObjectUrl(url?: string | null): void {
  if (!url?.startsWith('blob:')) return;
  for (const [key, slot] of objectUrls) {
    if (slot.url !== url) continue;
    slot.refs -= 1;
    if (slot.refs <= 0) revokeSlot(key);
    return;
  }
  URL.revokeObjectURL(url);
}

export async function deleteMedia(worldId: string, mediaId: string): Promise<void> {
  await purgeMediaIds(worldId, [mediaId]);
}

export async function purgeMediaIds(worldId: string | undefined, mediaIds: string[]): Promise<number> {
  const unique = [...new Set(mediaIds.filter(Boolean))];
  if (!unique.length) return 0;
  revokeMediaObjectUrls(unique);
  await db.transaction('rw', [db.media, db.characters, db.identities, db.messages, db.chatSettings, db.stickers], async () => {
    const keep = new Set(unique);
    await db.characters.toCollection().modify((character) => {
      if (character.avatarMediaId && keep.has(character.avatarMediaId)) {
        if (worldId && character.worldId !== worldId) return;
        delete character.avatarMediaId;
      }
    });
    await db.identities.toCollection().modify((identity) => {
      if (identity.avatarMediaId && keep.has(identity.avatarMediaId)) {
        if (worldId && identity.worldId !== worldId) return;
        delete identity.avatarMediaId;
      }
    });
    await db.messages.toCollection().modify((message) => {
      if (!message.mediaIds?.length) return;
      if (worldId && message.worldId !== worldId) return;
      const next = message.mediaIds.filter((id) => !keep.has(id));
      if (next.length !== message.mediaIds.length) message.mediaIds = next.length ? next : undefined;
    });
    await db.chatSettings.toCollection().modify((settings) => {
      if (worldId && settings.worldId !== worldId) return;
      if (settings.backgroundMediaId && keep.has(settings.backgroundMediaId)) delete settings.backgroundMediaId;
    });
    await db.stickers.toCollection().modify((sticker) => {
      if (worldId && sticker.worldId !== worldId) return;
      if (keep.has(sticker.mediaId)) sticker.mediaId = '';
    });
    for (const id of unique) {
      const row = await db.media.get(id);
      if (!row) continue;
      if (worldId && row.worldId !== worldId) continue;
      await db.media.delete(id);
    }
  });
  return unique.length;
}

export async function recompressStoredMedia(): Promise<number> {
  const ids = await db.media.toCollection().primaryKeys();
  let changed = 0;
  for (const id of ids) {
    const row = await db.media.get(id);
    if (!row) continue;
    const oversized = row.byteSize > MAX_STORE_BYTES || Math.max(row.width, row.height) > DISPLAY_EDGE || !row.thumbnailBlob;
    if (!oversized) continue;
    try {
      const prepared = await prepareImage(row.blob);
      revokeMediaObjectUrls([row.id]);
      await db.media.put({
        ...row,
        blob: prepared.blob,
        thumbnailBlob: prepared.thumbnailBlob,
        mimeType: prepared.mimeType,
        byteSize: prepared.byteSize,
        width: prepared.width,
        height: prepared.height,
      });
      changed += 1;
    } catch {
      /* leave the row; caller can delete it by hand */
    }
  }
  return changed;
}
