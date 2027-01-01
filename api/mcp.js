// The connection Claude uses: a small read-only MCP server (Streamable HTTP, no sessions).
// In Claude: Connectors → Add custom connector → https://<your site>/api/mcp, "No sign-in".
// It only reads what was sent from Inspo. Nothing here can change the library.
import { json } from '../lib/http.js';
import { store } from '../lib/db.js';
import { readPicks, shareable, letter } from '../lib/picks.js';
import { readLocalFile } from '../lib/blob.js';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const READ = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const TOOLS = [
  {
    name: 'get_latest_inspo',
    title: 'Get latest inspo',
    description: 'The visual design references most recently sent from Emily’s resource hub, with the note on how to use them and one picture showing all of them, lettered A, B, C. The note may use those letters. Use it when asked for "my latest inspo", "my references", "my picks" or "what I just sent from my resource hub". For an earlier set, pass `back` (1 = the one before the latest).',
    inputSchema: { type: 'object', properties: { back: { type: 'integer', minimum: 0, maximum: 19, description: 'How many sets to go back. 0 is the latest.' } }, additionalProperties: false },
    annotations: { title: 'Get latest inspo', ...READ },
  },
  {
    name: 'list_recent_inspo',
    title: 'List recent inspo',
    description: 'Lists the last sets of references sent from Emily’s resource hub: when, the note, and the names in each. Use it to find an earlier set, then get it with get_latest_inspo and its `back` number.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'List recent inspo', ...READ },
  },
];

const text = (t) => ({ type: 'text', text: t });
async function picture(url) {
  try {
    const local = readLocalFile(url);
    if (local) return local.toString('base64');
    if (!/^https:\/\/[\w.-]+\.blob\.vercel-storage\.com\//.test(url)) return null;
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()).toString('base64') : null;
  } catch { return null; }
}
async function load() {
  const db = await store();
  const [picks, items, folders] = await Promise.all([readPicks(db), db.list('items'), db.list('folders')]);
  const ok = new Map(items.filter((i) => shareable(i, folders)).map((i) => [i.id, i]));
  return picks.map((p) => ({ ...p, items: p.ids.map((id) => ok.get(id)) }));
}
async function call(name, args) {
  const picks = await load();
  if (!picks.length) return { content: [text('Nothing has been sent from Inspo yet. Heart some references there and press Send to agent first.')] };
  if (name === 'list_recent_inspo') {
    return { content: [text(picks.map((p, n) => `back ${n} · ${new Date(p.at).toISOString()} · ${p.items.filter(Boolean).map((i) => i.title || 'Untitled').join(', ')}${p.note ? `\n  Note: ${p.note}` : ''}`).join('\n'))] };
  }
  const back = Number.isInteger(args.back) ? args.back : 0, p = picks[back];
  if (!p) return { content: [text(`There are only ${picks.length} saved sets.`)], isError: true };
  const mark = (n) => (p.letters ? letter(n) : n + 1);
  const list = p.items.map((i, n) => {
    if (!i) return `${mark(n)}. No longer in the library`;
    const m = (i.media || [])[0], still = m && (m.kind === 'video' ? m.poster : m.url), why = (i.summary || '').trim();
    return [`${mark(n)}. ${i.title || 'Untitled'}`, still && `   Image: ${still}`, m && m.kind === 'video' && `   Video: ${m.url}`, i.url && `   Link: ${i.url}`, why && why.length < 400 && `   Why it was saved: ${why}`].filter(Boolean).join('\n');
  });
  const pic = p.sheet ? await picture(p.sheet) : null;
  return {
    content: [
      text(`Sent ${new Date(p.at).toISOString()}\n\nHow to use them: ${p.note || '(no note was left; ask if it is unclear)'}\n\n${list.join('\n\n')}${pic ? '\n\nThe picture shows them with the same ' + (p.letters ? 'letters.' : 'numbers.') : ''}`),
      ...(pic ? [{ type: 'image', data: pic, mimeType: 'image/jpeg' }] : []),
    ],
  };
}

const reply = (id, result) => json({ jsonrpc: '2.0', id, result });
const error = (id, code, message, status = 200) => json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, status);

export async function POST(request) {
  // Claude calls from its own servers, with no Origin. Other websites have no reason to call this.
  const from = request.headers.get('origin');
  if (from && !['https://claude.ai', 'https://claude.com', new URL(request.url).origin].includes(from)) return error(null, -32600, 'Not allowed from this website', 403);
  let m;
  try { m = await request.json(); } catch { return error(null, -32700, 'Not valid JSON', 400); }
  if (!m || Array.isArray(m) || typeof m.method !== 'string') return error(null, -32600, 'Send one JSON-RPC request at a time', 400);
  if (m.id === undefined || m.id === null) return new Response(null, { status: 202 });
  const p = m.params || {}, asked = request.headers.get('mcp-protocol-version');
  // Newer clients try their own version first; a plain 400 tells them to start with `initialize`
  if (asked && !VERSIONS.includes(asked) && m.method !== 'initialize') return error(m.id, -32600, `Unsupported protocol version. Supported: ${VERSIONS.join(', ')}`, 400);
  try {
    if (m.method === 'initialize') {
      return reply(m.id, {
        protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'emily-resource-hub', title: 'Emily’s resource hub', version: '1.0.0' },
        instructions: 'Visual design references Emily picked, with notes on how to use them. Follow the note, and look at the picture before designing.',
      });
    }
    if (m.method === 'ping') return reply(m.id, {});
    if (m.method === 'tools/list') return reply(m.id, { tools: TOOLS });
    if (m.method === 'tools/call') {
      if (!TOOLS.some((t) => t.name === p.name)) return error(m.id, -32602, 'Unknown tool');
      return reply(m.id, await call(p.name, p.arguments || {}));
    }
    return error(m.id, -32601, 'Method not found');
  } catch (e) {
    console.error(e);
    return error(m.id, -32603, 'Something went wrong on the server');
  }
}
