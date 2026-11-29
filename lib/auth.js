// Single-user password login. Set LIBRARY_PASSWORD in Vercel → Settings → Environment Variables.
// The cookie holds an HMAC of the password, so changing the password signs every device out.
import { createHmac, timingSafeEqual } from 'node:crypto';

const password = () => process.env.LIBRARY_PASSWORD || '';
const deployed = () => ['production', 'preview'].includes(process.env.VERCEL_ENV || '');

export const hasPassword = () => Boolean(password());

const token = () => createHmac('sha256', password()).update('emily-library-v1').digest('hex');

function same(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function authed(request) {
  // No password set: allowed only when running locally (vercel dev / tests), never on a deployment.
  if (!hasPassword()) return !deployed();
  const cookie = request.headers.get('cookie') || '';
  const m = cookie.match(/(?:^|;\s*)lib=([a-f0-9]{64})/);
  return Boolean(m && same(m[1], token()));
}

export const checkPassword = (pw) => hasPassword() && same(pw || '', password());

export function sessionCookie(request, clear = false) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return clear
    ? `lib=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
    : `lib=${token()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}
