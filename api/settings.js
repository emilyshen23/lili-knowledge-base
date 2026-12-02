// GET: library-wide settings (what's pinned on Home). PATCH: change them (owner only, via route()).
// Stored as a hidden record in the folders table (ids starting with "__" never show as folders).
import { json, readJson, route } from '../lib/http.js';
import { store } from '../lib/db.js';

const ID = '__settings';
// Home pins: folders (f:<id>), library tabs (t:<type>), To Do and Review / Try out
const PIN = /^(f:[\w-]{1,80}|t:(reference|resource|person|idea|workflow)|todo|star)$/;

const clean = (home) => (Array.isArray(home) ? [...new Set(home.filter((x) => typeof x === 'string' && PIN.test(x)))].slice(0, 40) : null);

export const GET = route(async () => {
  const db = await store();
  const s = await db.get('folders', ID);
  return json({ settings: { home: s && Array.isArray(s.home) ? s.home : null } });
});

export const PATCH = route(async (request) => {
  const p = await readJson(request);
  const home = clean(p.home);
  const db = await store();
  const cur = await db.get('folders', ID);
  const s = cur ? await db.patch('folders', ID, { home }) : await db.insert('folders', { id: ID, home });
  return json({ settings: { home: s && Array.isArray(s.home) ? s.home : home } });
});
