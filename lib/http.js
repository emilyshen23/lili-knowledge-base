// Small helpers shared by every API route.

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });
}

export const fail = (message, status = 400) => json({ error: message }, status);

export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

export async function readJson(request) {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
}

export const param = (request, key) => new URL(request.url).searchParams.get(key);

import { timingSafeEqual } from 'node:crypto';

// View-only sharing: anyone can read, but changes need the owner's edit key (the EDIT_KEY
// environment variable), sent by the owner's browser in an x-edit-key header. With no
// EDIT_KEY set (e.g. running locally) everything stays editable.
export function isEditor(request) {
  const key = process.env.EDIT_KEY;
  if (!key) return true;
  const got = (request && request.headers && request.headers.get('x-edit-key')) || '';
  const a = Buffer.from(got), b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Wraps a handler and turns thrown errors into JSON. Reading is open; writing needs the edit key.
export function route(handler) {
  return async (request) => {
    try {
      if (request.method !== 'GET' && request.method !== 'HEAD' && !isEditor(request)) return fail('This library is view only', 403);
      return await handler(request);
    } catch (e) {
      console.error(e);
      return fail(e && e.expose ? e.message : 'Something went wrong on the server', (e && e.status) || 500);
    }
  };
}
