// GET: what's configured, so the page can show the right hints.
import { json, isEditor } from '../lib/http.js';
import { hasDatabase } from '../lib/db.js';
import { hasBlob } from '../lib/blob.js';
import { hasAI } from '../lib/ai.js';

// Wrong passwords wait a moment before answering, to slow down guessing
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function GET(request) {
  const tried = Boolean(request.headers.get('x-edit-key'));
  const canEdit = isEditor(request);
  if (tried && !canEdit) await wait(900);
  return json({
    canEdit,
    // true when the owner password is set, so the page shows the owner / guest screen
    locked: Boolean(process.env.EDIT_KEY),
    ai: hasAI(),
    database: hasDatabase(),
    files: hasBlob(),
    screenshotsKey: Boolean(process.env.MICROLINK_API_KEY),
  });
}
