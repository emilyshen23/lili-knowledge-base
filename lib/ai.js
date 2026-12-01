// Auto-filing with Claude. Needs ANTHROPIC_API_KEY (console.anthropic.com → API keys).
// ANTHROPIC_MODEL is optional; a small fast model is plenty for filing.
import { TYPES, DISC, PLAT, slug, folderChain } from './model.js';

export const hasAI = () => Boolean(process.env.ANTHROPIC_API_KEY);
const MODEL = () => process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

export function buildPrompt(item, page, items, folders, imageCount) {
  if (item.shot) return shotPrompt(item, items);
  const tagCounts = {};
  for (const i of items) for (const t of i.tags || []) tagCounts[t] = (tagCounts[t] || 0) + 1;
  const tags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 60).map((x) => x[0]).join(', ') || 'none yet';
  const patterns = [...new Set(items.map((i) => i.pattern).filter(Boolean))].slice(0, 50).join(', ') || 'none yet';
  const folderList = folders.map((f) => `- ${f.id}: ${folderChain(folders, f.id).map((x) => x.name).join(' / ')}`).join('\n') || '(no folders yet)';
  const pageInfo = page && page.ok
    ? `Page title: ${page.title || '-'}\nPage description: ${page.description || '-'}\nSite: ${page.siteName || '-'}\nPage text (excerpt): ${page.text || '-'}`
    : 'The page could not be read.';

  return `You file items into Emily's personal design library. Emily is a product and motion designer; she saves things mostly to reference later: UI patterns, motion, visual style, tools, designers' portfolios, and her own workflow docs.

Reply with only one JSON object, no other text:
{"type":"","title":"","summary":"","tags":[],"disciplines":[],"platforms":[],"pattern":"","folder":""}

- type: one of ${TYPES.join(', ')}. reference = a visual, motion or UI example to look at (including a case study); resource = a tool, site, library, article, talk or repo; person = a designer or creator, or their portfolio site; idea = her own thought; workflow = a process doc, checklist or how-to.${item.typeLocked ? ` Emily chose "${item.type}"; keep it.` : ''}
- title: specific, at most 8 words, sentence case. A person's name for a portfolio. A product's own name for a tool.
- summary: 1–2 plain sentences on what it is and what it's useful to reference for. Only claim what the page, note or images show.
- tags: 3–6 lowercase kebab-case tags. Reuse existing tags when they fit: ${tags}
- disciplines: any of ${DISC.join(', ')}.
- platforms: any of ${PLAT.join(', ')}; empty if it isn't about a UI.
- pattern: the UI pattern this is an example of, in sentence case (e.g. "Success screens", "Onboarding", "Empty states", "Paywalls", "Loading states", "Navigation", "Micro-interactions", "Case studies"), or "" if none. Reuse an existing one when it fits: ${patterns}
- folder: the id of Emily's folder this clearly belongs in, or "" if none clearly fits. Her folders:
${folderList}

Item:
URL: ${item.url || 'none'}
Images attached: ${imageCount}
${item.url ? pageInfo : ''}
Emily's note or content:
${String(item.body || 'none').slice(0, 8000)}`;
}

// Screenshots get tagged for search rather than filed: what's in it, its style, colours and any text.
function shotPrompt(item, items) {
  const tagCounts = {};
  for (const i of items) for (const t of i.tags || []) tagCounts[t] = (tagCounts[t] || 0) + 1;
  const tags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 80).map((x) => x[0]).join(', ') || 'none yet';
  const patterns = [...new Set(items.map((i) => i.pattern).filter(Boolean))].slice(0, 50).join(', ') || 'none yet';
  return `Emily is a product and motion designer. She saved this screenshot as a visual design reference and will find it later only by searching words, so describe it in the words she'd search for.

Reply with only one JSON object, no other text:
{"title":"","summary":"","tags":[],"disciplines":[],"platforms":[],"pattern":"","alt":""}

- title: what it shows, at most 8 words, sentence case; include the app or brand if you can tell (e.g. "Duolingo streak success screen").
- summary: 1–2 sentences on what's visually notable: layout, style, colour, type, motion cues.
- tags: 6–10 lowercase kebab-case tags covering: the UI pattern or component (e.g. paywall, onboarding, modal, card, tab-bar), the visual style (e.g. minimal, glassmorphism, brutalist, playful, 3d, gradient), dominant colours (e.g. lime, black, pastel), type (e.g. serif, mono, big-type), the medium (e.g. mobile-app, website, poster, illustration), and the brand if known. Reuse existing tags when they fit: ${tags}
- disciplines: any of ${DISC.join(', ')}.
- platforms: any of ${PLAT.join(', ')}; empty if it isn't a UI.
- pattern: the UI pattern it's an example of, in sentence case, or "". Reuse an existing one when it fits: ${patterns}
- alt: the legible text in the image (app name, headings, button labels), up to 300 characters, or "".

Emily's note: ${String(item.body || 'none').slice(0, 2000)}`;
}

// images: [{type:'url', url}] or [{type:'base64', media_type, data}]
export async function askClaude(prompt, images = []) {
  const content = [
    ...images.map((source) => ({ type: 'image', source })),
    { type: 'text', text: prompt },
  ];
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ model: MODEL(), max_tokens: 700, messages: [{ role: 'user', content }] }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`Claude API ${res.status}: ${detail.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('Claude did not return JSON');
  return JSON.parse(text.slice(start, end + 1));
}

// Keeps only valid fields from Claude's answer.
export function fromClaude(r, item, items, folders) {
  const o = {};
  if (!r || typeof r !== 'object' || Array.isArray(r)) return o;
  if (!item.typeLocked && TYPES.includes(r.type)) o.type = r.type;
  if (!item.titleLocked && typeof r.title === 'string' && r.title.trim()) o.title = r.title.trim().slice(0, 120);
  if (typeof r.summary === 'string') o.summary = r.summary.trim().slice(0, 600);
  const arr = (v) => (Array.isArray(v) ? [...new Set(v.map((x) => String(x).toLowerCase().trim()).filter(Boolean))] : []);
  o.tags = arr(r.tags).map(slug).filter((t) => t && t.length < 32).slice(0, item.shot ? 10 : 6);
  if (item.shot && typeof r.alt === 'string') o.alt = r.alt.trim().slice(0, 1500);
  o.disciplines = arr(r.disciplines).filter((x) => DISC.includes(x));
  o.platforms = arr(r.platforms).filter((x) => PLAT.includes(x));
  let p = typeof r.pattern === 'string' ? r.pattern.trim().slice(0, 40) : '';
  if (p) {
    p = p[0].toUpperCase() + p.slice(1);
    const existing = items.find((i) => i.pattern && i.pattern.toLowerCase() === p.toLowerCase());
    if (existing) p = existing.pattern;
  }
  o.pattern = p;
  if (!item.shot && !item.folderLocked && !item.folder && typeof r.folder === 'string' && folders.some((f) => f.id === r.folder)) o.folder = r.folder;
  return o;
}
