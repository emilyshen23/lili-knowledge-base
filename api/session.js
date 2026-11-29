// GET: who am I + what's configured. POST {password}: sign in. DELETE: sign out.
import { json, fail, readJson } from '../lib/http.js';
import { authed, checkPassword, hasPassword, sessionCookie } from '../lib/auth.js';
import { hasDatabase } from '../lib/db.js';
import { hasBlob } from '../lib/blob.js';
import { hasAI } from '../lib/ai.js';

export async function GET(request) {
  const ok = authed(request);
  return json({
    authed: ok,
    passwordSet: hasPassword(),
    ...(ok ? { ai: hasAI(), database: hasDatabase(), files: hasBlob(), screenshotsKey: Boolean(process.env.MICROLINK_API_KEY) } : {}),
  });
}

export async function POST(request) {
  if (!hasPassword()) {
    if (process.env.VERCEL_ENV) return fail('Set LIBRARY_PASSWORD in Vercel → Settings → Environment Variables, then redeploy.', 500);
    return json({ ok: true });
  }
  const { password } = await readJson(request);
  if (!checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 600));
    return fail('Wrong password', 401);
  }
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request) });
}

export async function DELETE(request) {
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request, true) });
}
