// POST { ids, note, sheet, letters } — saves what was just sent from Inspo as the latest picks (owner only,
// via route()). `sheet` is a small JPEG of the set, base64. Claude reads them through api/mcp.js.
import { json, fail, readJson, route } from '../lib/http.js';
import { savePick } from '../lib/picks.js';

export const POST = route(async (request) => {
  const p = await readJson(request);
  const ids = Array.isArray(p.ids) ? [...new Set(p.ids.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 120)))].slice(0, 60) : [];
  if (!ids.length) return fail('Nothing was picked');
  const note = typeof p.note === 'string' ? p.note.trim().slice(0, 2000) : '';
  let sheet = typeof p.sheet === 'string' && p.sheet.length < 130_000 ? Buffer.from(p.sheet, 'base64') : null;
  if (sheet && !(sheet[0] === 0xff && sheet[1] === 0xd8)) sheet = null;
  const pick = await savePick({ ids, note, sheet, letters: p.letters === true });
  return json({ pick }, 201);
});
