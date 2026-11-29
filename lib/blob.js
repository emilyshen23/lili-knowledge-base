// File storage on Vercel Blob (Vercel → Storage → Create → Blob sets BLOB_READ_WRITE_TOKEN).
import { HttpError } from './http.js';

export const hasBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
export const extFor = (type) => EXT[(type || '').split(';')[0].trim()] || 'bin';
export const ALLOWED = Object.keys(EXT).filter((t) => t !== 'image/svg+xml');

export async function putFile(pathname, data, contentType) {
  if (!hasBlob()) throw new HttpError('No file storage connected yet. In Vercel, open Storage → Create → Blob, then redeploy.', 500);
  const { put } = await import('@vercel/blob');
  const res = await put(pathname, data, { access: 'public', contentType, addRandomSuffix: true });
  return res.url;
}

export async function deleteFiles(urls) {
  const list = (urls || []).filter((u) => typeof u === 'string' && /^https:\/\/.+\.blob\.vercel-storage\.com\//.test(u));
  if (!list.length || !hasBlob()) return;
  try {
    const { del } = await import('@vercel/blob');
    await del(list);
  } catch (e) {
    console.error('blob delete failed', e);
  }
}

export const mediaUrls = (media) => (media || []).flatMap((m) => [m.url, m.poster]).filter(Boolean);
