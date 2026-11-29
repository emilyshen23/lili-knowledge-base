// PATCH ?id=…: edit an item. DELETE ?id=…: delete it and its files.
import { json, fail, readJson, param, route } from '../lib/http.js';
import { store } from '../lib/db.js';
import { cleanItemPatch } from '../lib/model.js';
import { deleteFiles, mediaUrls } from '../lib/blob.js';

export const PATCH = route(async (request) => {
  const id = param(request, 'id');
  if (!id) return fail('Missing id');
  const patch = cleanItemPatch(await readJson(request));
  const db = await store();
  const before = await db.get('items', id);
  if (!before) return fail('Item not found', 404);
  if (patch.folder && !(await db.get('folders', patch.folder))) patch.folder = '';
  const item = await db.patch('items', id, { ...patch, updatedAt: Date.now() });
  // Files dropped from the item's media are deleted from storage.
  if (patch.media) {
    const keep = new Set(mediaUrls(patch.media));
    await deleteFiles(mediaUrls(before.media).filter((u) => !keep.has(u)));
  }
  return json({ item });
});

export const DELETE = route(async (request) => {
  const id = param(request, 'id');
  if (!id) return fail('Missing id');
  const db = await store();
  const gone = await db.remove('items', id);
  if (gone) await deleteFiles(mediaUrls(gone.media));
  return json({ ok: true });
});
