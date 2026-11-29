// POST ?id=… — Claude reads the link, note and images, then fills in title, summary, tags,
// discipline, platform, collection and (if one clearly fits) folder.
import { json, fail, param, route } from '../lib/http.js';
import { store } from '../lib/db.js';
import { fetchMeta } from '../lib/meta.js';
import { hasAI, buildPrompt, askClaude, fromClaude } from '../lib/ai.js';
import { readLocalFile, typeFor } from '../lib/blob.js';

export const POST = route(async (request) => {
  const id = param(request, 'id');
  if (!id) return fail('Missing id');
  const db = await store();
  const item = await db.get('items', id);
  if (!item) return fail('Item not found', 404);
  if (!hasAI()) {
    const updated = item.state ? await db.patch('items', id, { state: '' }) : item;
    return json({ item: updated, ai: false });
  }

  const [items, folders] = await Promise.all([db.list('items'), db.list('folders')]);
  const page = item.url ? await fetchMeta(item.url) : null;
  const images = (item.media || [])
    .map((m) => (m.kind === 'video' ? m.poster : m.url))
    .filter((u) => typeof u === 'string')
    .map((u) => {
      if (u.startsWith('https://')) return { type: 'url', url: u };
      const type = typeFor(u);
      const bytes = readLocalFile(u);
      return bytes && ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(type) && bytes.length < 4_500_000
        ? { type: 'base64', media_type: type, data: bytes.toString('base64') }
        : null;
    })
    .filter(Boolean)
    .slice(0, 3);

  try {
    const answer = await askClaude(buildPrompt(item, page, items, folders, images.length), images);
    const updated = await db.patch('items', id, { ...fromClaude(answer, item, items, folders), state: '', updatedAt: Date.now() });
    return json({ item: updated, ai: true });
  } catch (e) {
    console.error('enrich failed', e);
    const updated = await db.patch('items', id, { state: '' });
    const busy = e && (e.status === 429 || e.status === 529);
    return json({ item: updated, ai: true, error: busy ? 'Claude is busy right now. Try Re-file in a minute.' : 'Claude couldn’t file this one. Try Re-file, or edit it by hand.' });
  }
});
