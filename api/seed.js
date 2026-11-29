// POST — keeps the starter library up to date. The page calls this on every load.
// First visit: adds all starter folders and items. Later: adds only things marked with a newer
// version `v` in lib/seed-data.js, once. Deleting a starter item never brings it back.
import { json, route } from '../lib/http.js';
import { store } from '../lib/db.js';
import { newItem, domain } from '../lib/model.js';
import { folders, items, patches, SEED_VERSION } from '../lib/seed-data.js';

const META = '__meta';

export const POST = route(async () => {
  const db = await store();
  const meta = await db.get('folders', META);
  let version = meta && Number.isFinite(meta.seedVersion) ? meta.seedVersion : null;
  if (version === null) version = (await db.count('items')) > 0 ? 1 : 0;
  if (version >= SEED_VERSION) return json({ added: 0 });

  const now = Date.now();
  let added = 0;
  for (const [i, f] of folders.entries()) {
    if ((f.v || 1) <= version || (await db.get('folders', f.id))) continue;
    const { v, ...folder } = f;
    await db.insert('folders', { ...folder, createdAt: now + i });
  }
  for (const [i, it] of items.entries()) {
    if ((it.v || 1) <= version) continue;
    const { v, id, ...rest } = it;
    // First load keeps list order under "Newest"; later additions land on top.
    const doc = newItem({ ...rest, createdAt: version === 0 ? now - i * 1000 : now + i });
    doc.id = id || `seed-${i}-${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
    if (await db.get('items', doc.id)) continue;
    doc.preview = doc.url ? 'pending' : 'none';
    await db.insert('items', doc);
    added++;
  }
  if (version > 0) {
    const existing = await db.list('items');
    for (const p of patches.filter((x) => x.v > version)) {
      const it = existing.find((i) => i.title === p.title && (p.always || !i.url));
      if (!it) continue;
      const linkFix = p.set.url ? { source: domain(p.set.url), preview: 'pending', media: it.media || [] } : {};
      await db.patch('items', it.id, { ...p.set, ...linkFix });
    }
  }
  if (meta) await db.patch('folders', META, { seedVersion: SEED_VERSION });
  else await db.insert('folders', { id: META, name: META, parent: META, seedVersion: SEED_VERSION, createdAt: 0 });
  return json({ added }, added ? 201 : 200);
});
