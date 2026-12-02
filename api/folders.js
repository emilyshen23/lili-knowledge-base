// POST: new folder. PATCH ?id=: rename / move. DELETE ?id=: delete; its items and subfolders move up a level.
import { json, fail, readJson, param, route } from '../lib/http.js';
import { store } from '../lib/db.js';
import { cleanFolderPatch, folderChain } from '../lib/model.js';

export const POST = route(async (request) => {
  const p = cleanFolderPatch(await readJson(request));
  if (!p.name) return fail('A folder needs a name');
  const db = await store();
  const parent = p.parent ? await db.get('folders', p.parent) : null;
  if (p.parent && !parent) p.parent = '';
  // Subfolders live in the same library tab as their parent
  const tab = parent ? parent.tab || '' : p.tab || '';
  const folder = await db.insert('folders', { name: p.name, parent: p.parent || '', order: p.order ?? Date.now(), tab });
  return json({ folder }, 201);
});

export const PATCH = route(async (request) => {
  const id = param(request, 'id');
  if (!id) return fail('Missing id');
  const p = cleanFolderPatch(await readJson(request));
  const db = await store();
  if (p.parent) {
    const folders = await db.list('folders');
    // A folder can't move inside itself.
    if (p.parent === id || folderChain(folders, p.parent).some((f) => f.id === id)) return fail('A folder can’t go inside itself');
  }
  const folder = await db.patch('folders', id, p);
  if (!folder) return fail('Folder not found', 404);
  return json({ folder });
});

export const DELETE = route(async (request) => {
  const id = param(request, 'id');
  if (!id) return fail('Missing id');
  const db = await store();
  const folder = await db.get('folders', id);
  if (!folder) return json({ ok: true });
  const parent = folder.parent || '';
  const [folders, items] = await Promise.all([db.list('folders'), db.list('items')]);
  for (const f of folders.filter((x) => x.parent === id)) await db.patch('folders', f.id, { parent });
  for (const i of items.filter((x) => x.folder === id)) await db.patch('items', i.id, { folder: parent });
  await db.remove('folders', id);
  return json({ ok: true, movedTo: parent });
});
