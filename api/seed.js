// POST — loads the starter folders and items into an empty library. Safe to call twice: ids are fixed.
import { json, fail, route } from '../lib/http.js';
import { store } from '../lib/db.js';
import { newItem } from '../lib/model.js';
import { folders, items } from '../lib/seed-data.js';

export const POST = route(async () => {
  const db = await store();
  if ((await db.count('items')) > 0) return fail('Your library already has items, so the starter set wasn’t added.', 409);
  const now = Date.now();
  for (const [i, f] of folders.entries()) await db.insert('folders', { ...f, createdAt: now + i });
  // Keep list order under "Newest": earlier entries get later timestamps.
  for (const [i, it] of items.entries()) {
    const doc = newItem({ ...it, createdAt: now - i * 1000 });
    doc.id = `seed-${i}-${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
    doc.preview = doc.url ? 'pending' : 'none';
    await db.insert('items', doc);
  }
  return json({ folders: folders.length, items: items.length }, 201);
});
