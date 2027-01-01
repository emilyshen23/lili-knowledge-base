// Preview images: the page's own share image (og:image) or a live screenshot.
// Screenshots use Microlink (free: ~50 a day, no key). Add MICROLINK_API_KEY for more.
import { UA } from './meta.js';
import { putFile, extFor } from './blob.js';

// Sites that only show a login wall to screenshot bots.
export const NO_SCREENSHOT = /(^|\.)(x\.com|twitter\.com|tiktok\.com|instagram\.com|threads\.net|linkedin\.com|facebook\.com)$/i;

export async function screenshot(url) {
  const key = process.env.MICROLINK_API_KEY;
  const params = new URLSearchParams({
    url,
    screenshot: 'true',
    meta: 'false',
    'viewport.width': '1440',
    'viewport.height': '900',
    'viewport.deviceScaleFactor': '1',
  });
  try {
    const res = await fetch(`${key ? 'https://pro.microlink.io' : 'https://api.microlink.io'}/?${params}`, {
      headers: key ? { 'x-api-key': key } : {},
      signal: AbortSignal.timeout(28000),
    });
    if (res.status === 429) return { rateLimited: true };
    const j = await res.json().catch(() => null);
    const shot = j && j.data && j.data.screenshot && j.data.screenshot.url;
    return shot ? { url: shot } : {};
  } catch {
    return {};
  }
}

// Copies a post's video into Blob (the caller checks the host; redirects are refused so it can't leave it).
export async function keepVideo(src, name) {
  try {
    const res = await fetch(src, { headers: { 'user-agent': UA }, redirect: 'error', signal: AbortSignal.timeout(40000) });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (!res.ok || type !== 'video/mp4' || Number(res.headers.get('content-length')) > 25_000_000) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 800 || buf.length > 25_000_000) return null;
    return await putFile(`previews/${name}.mp4`, buf, type);
  } catch (e) {
    if (e && e.expose) throw e;
    return null;
  }
}

// Copies a remote image into Blob so the preview never breaks or changes.
export async function keepImage(src, name) {
  try {
    const res = await fetch(src, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (!type.startsWith('image/') || type === 'image/svg+xml') return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 800 || buf.length > 10_000_000) return null;
    return await putFile(`previews/${name}.${extFor(type)}`, buf, type);
  } catch (e) {
    if (e && e.expose) throw e;
    return null;
  }
}
