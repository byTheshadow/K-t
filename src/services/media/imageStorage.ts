import { db, type MediaRecord } from '../../data/db';
import { storageError } from '../../data/dataMaintenance';

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const THUMBNAIL_EDGE = 480;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export async function saveWorldImage(worldId: string, file: File): Promise<MediaRecord> {
  if (!await db.worlds.get(worldId)) throw new Error('找不到所属世界。');
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) throw new Error('暂不支持这种图片格式；HEIC 照片请先转换为 JPEG。');
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('图片必须小于 20 MB。');
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error('浏览器无法读取这张图片，请换用 JPEG、PNG 或 WebP。'); }
  try {
    if (bitmap.width * bitmap.height > MAX_PIXELS) throw new Error('图片像素过大，请先缩小后再添加。');
    const ratio = Math.min(1, THUMBNAIL_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('无法生成图片缩略图。');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const thumbnailBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('缩略图生成失败。')), 'image/webp', 0.78);
    });
    canvas.width = canvas.height = 0;
    const record: MediaRecord = {
      id: crypto.randomUUID(), worldId, blob: file, mimeType: file.type,
      byteSize: file.size, width: bitmap.width, height: bitmap.height,
      thumbnailBlob, createdAt: Date.now(),
    };
    try { await db.media.add(record); }
    catch (error) { throw storageError(error); }
    return record;
  } finally { bitmap.close(); }
}

export async function getImageObjectUrl(worldId: string, mediaId: string, thumbnail = true): Promise<string> {
  const media = await db.media.get(mediaId);
  if (!media || media.worldId !== worldId) throw new Error('找不到当前世界的图片。');
  return URL.createObjectURL(thumbnail && media.thumbnailBlob ? media.thumbnailBlob : media.blob);
}

export function releaseImageObjectUrl(url?: string | null): void {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}
