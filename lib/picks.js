// What was sent from Inspo: which references, the note about how to use them, and one lettered
// picture of the whole set. Kept in a hidden record (ids starting with "__" never show as folders).
import { store } from './db.js';
import { folderChain } from './model.js';
import { putFile, deleteFiles } from './blob.js';

const ID = '__picks';
const KEEP = 20;

export async function readPicks(db) {
  const r = await (db || (await store())).get('folders', ID);
  return r && Array.isArray(r.picks) ? r.picks : [];
}

// Private notes about people never leave through here, whatever ids are asked for
export function shareable(item, folders) {
  const chain = folderChain(folders, item.folder);
  const portfolio = chain.some((f) => /portfolio/i.test(f.name)) || (item.tags || []).includes('portfolio');
  return portfolio || !(item.type === 'person' || chain.some((f) => f.tab === 'person'));
}

export async function savePick({ ids, note, sheet, letters }) {
  const db = await store(), old = await readPicks(db), at = Date.now();
  let sheetUrl = null;
  if (sheet) { try { sheetUrl = await putFile(`picks/${at}.jpg`, sheet, 'image/jpeg'); } catch (e) { console.error('sheet not saved', e); } }
  // `letters`: the picture is marked A, B, C. Sets sent before that have numbers.
  const pick = { at, ids, note, ...(letters ? { letters: true } : {}), ...(sheetUrl ? { sheet: sheetUrl } : {}) };
  const picks = [pick, ...old].slice(0, KEEP);
  if (!(await db.patch('folders', ID, { picks }))) await db.insert('folders', { id: ID, name: ID, parent: ID, createdAt: 0, picks });
  await deleteFiles(old.slice(KEEP - 1).map((p) => p.sheet).filter(Boolean));
  return pick;
}

// A, B … Z, AA, AB: matches the letters in public/inspo.js
export const letter = (i) => (i > 25 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
