// Small helpers shared by every API route.
import { authed } from './auth.js';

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

// Wraps a handler: checks the login cookie and turns thrown errors into JSON.
export function route(handler, { open = false } = {}) {
  return async (request) => {
    if (!open && !authed(request)) return fail('Not signed in', 401);
    try {
      return await handler(request);
    } catch (e) {
      console.error(e);
      return fail(e && e.expose ? e.message : 'Something went wrong on the server', (e && e.status) || 500);
    }
  };
}
