// GET: which version of the site this is. Open tabs use it to notice a newer one, and previews use
// it to say that they are a fixed copy and to link to the live site.
import { json } from '../lib/http.js';

export async function GET() {
  const live = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return json({
    version: process.env.VERCEL_GIT_COMMIT_SHA || '',
    preview: process.env.VERCEL_ENV === 'preview',
    live: live ? `https://${live}/` : '',
  });
}
