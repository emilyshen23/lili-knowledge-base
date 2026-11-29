// File storage on Vercel Blob (Vercel → Storage → Create → Blob sets BLOB_READ_WRITE_TOKEN).
// In local mode (npm run local) files are saved in .local/files instead.
import { writeFileSync, unlinkSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { HttpError } from './http.js';

const localDir = () => process.env.LOCAL_FILES_DIR || '';
export const hasBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || localDir());

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
export const extFor = (type) => EXT[(type || '').split(';')[0].trim()] || 'bin';
export const typeFor = (name) => Object.keys(EXT).find((t) => name.endsWith('.' + EXT[t])) || 'application/octet-stream';
export const ALLOWED = Object.keys(EXT).filter((t) => t !== 'image/svg+xml');

export async function putFile(pathname, data, contentType) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && localDir()) {
    mkdirSync(localDir(), { recursive: true });
    const name = pathname.replace(/\//g, '_').replace(/(\.[a-z0-9]+)$/, `-${randomBytes(4).toString('hex')}$1`);
    writeFileSync(join(localDir(), name), Buffer.isBuffer(data) ? data : Buffer.from(data));
    return `/local-files/${name}`;
  }
  if (!hasBlob()) throw new HttpError('No file storage connected yet. In Vercel, open Storage → Create → Blob, then redeploy.', 500);
  const { put } = await import('@vercel/blob');
  const res = await put(pathname, data, { access: 'public', contentType, addRandomSuffix: true });
  return res.url;
}

// Local files as bytes, so Claude can see screenshots in local mode too.
export function readLocalFile(url) {
  if (!localDir() || !url.startsWith('/local-files/')) return null;
  const name = url.slice('/local-files/'.length);
  if (!/^[\w.-]+$/.test(name)) return null;
  try { return readFileSync(join(localDir(), name)); } catch { return null; }
}

export async function deleteFiles(urls) {
  const all = (urls || []).filter((u) => typeof u === 'string');
  for (const u of all.filter((x) => x.startsWith('/local-files/'))) {
    const name = u.slice('/local-files/'.length);
    if (localDir() && /^[\w.-]+$/.test(name)) { try { unlinkSync(join(localDir(), name)); } catch {} }
  }
  const list = all.filter((u) => /^https:\/\/.+\.blob\.vercel-storage\.com\//.test(u));
  if (!list.length || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    const { del } = await import('@vercel/blob');
    await del(list);
  } catch (e) {
    console.error('blob delete failed', e);
  }
}

export const mediaUrls = (media) => (media || []).flatMap((m) => [m.url, m.poster]).filter(Boolean);
