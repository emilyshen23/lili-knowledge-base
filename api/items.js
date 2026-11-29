// GET: every item and folder. POST: create an item.
import { json, readJson, route } from '../lib/http.js';
import { store } from '../lib/db.js';
import { newItem } from '../lib/model.js';
import { hasAI } from '../lib/ai.js';

export const GET = route(async () => {
  const db = await store();
  const [items, folders] = await Promise.all([db.list('items'), db.list('folders')]);
  return json({ items, folders });
});

export const POST = route(async (request) => {
  const body = await readJson(request);
  const db = await store();
  const doc = newItem({ ...body, createdAt: Date.now() });
  // New items wait for Claude to file them, when filing is set up.
  if (hasAI() && body.autofile !== false) doc.state = 'filing';
  if (doc.url && !doc.media.length) doc.preview = 'pending';
  if (doc.folder && !(await db.get('folders', doc.folder))) doc.folder = '';
  const item = await db.insert('items', doc);
  return json({ item }, 201);
});
