// POST raw file bytes (Content-Type = the file's type, X-Filename = its name). Returns {url}.
// Vercel caps a function request at 4.5 MB, so the browser shrinks big images first.
import { json, fail, route } from '../lib/http.js';
import { putFile, extFor, ALLOWED } from '../lib/blob.js';
import { slug } from '../lib/model.js';

export const POST = route(async (request) => {
  const type = (request.headers.get('content-type') || '').split(';')[0].trim();
  if (!ALLOWED.includes(type)) return fail('Only images (JPG, PNG, WebP, GIF, AVIF) and videos (MP4, WebM, MOV) can be uploaded', 415);
  const buf = Buffer.from(await request.arrayBuffer());
  if (!buf.length) return fail('Empty file');
  if (buf.length > 4_400_000) return fail('That file is over 4.4 MB. Trim the recording or export a smaller one.', 413);
  let name = 'file';
  try {
    name = slug(decodeURIComponent(request.headers.get('x-filename') || '').replace(/\.[a-z0-9]+$/i, '')).slice(0, 60) || 'file';
  } catch {}
  const url = await putFile(`uploads/${name}.${extFor(type)}`, buf, type);
  return json({ url }, 201);
});
