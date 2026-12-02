// GET: what's configured, so the page can show the right hints.
import { json, isEditor } from '../lib/http.js';
import { hasDatabase } from '../lib/db.js';
import { hasBlob } from '../lib/blob.js';
import { hasAI } from '../lib/ai.js';

export async function GET(request) {
  return json({
    canEdit: isEditor(request),
    ai: hasAI(),
    database: hasDatabase(),
    files: hasBlob(),
    screenshotsKey: Boolean(process.env.MICROLINK_API_KEY),
  });
}
