// What an item and a folder may contain. Everything the browser sends goes through here.
export const TYPES = ['reference', 'resource', 'person', 'idea', 'workflow'];
export const DISC = ['visual', 'motion', 'interaction', 'typography', 'illustration', '3d', 'branding', 'ux-writing'];
export const PLAT = ['mobile', 'web', 'desktop', 'watch', 'vr'];
export const STATUS = ['vetted', 'review'];

export const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const domain = (u) => {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; }
};

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);
const strs = (v, allowed, max = 12) =>
  Array.isArray(v) ? [...new Set(v.map((x) => String(x).toLowerCase().trim()).filter((x) => x && (!allowed || allowed.includes(x))))].slice(0, max) : undefined;
const bool = (v) => (typeof v === 'boolean' ? v : undefined);

function media(v) {
  if (!Array.isArray(v)) return undefined;
  return v
    .filter((m) => m && typeof m.url === 'string' && /^(https:\/\/|\/)/.test(m.url))
    .slice(0, 12)
    .map((m) => ({
      url: m.url.slice(0, 1000),
      kind: m.kind === 'video' ? 'video' : 'image',
      ...(typeof m.poster === 'string' && /^(https:\/\/|\/)/.test(m.poster) ? { poster: m.poster.slice(0, 1000) } : {}),
      ...(['upload', 'og', 'screenshot'].includes(m.source) ? { source: m.source } : {}),
    }));
}

// Turns an untrusted patch into a clean one; unknown keys are dropped.
export function cleanItemPatch(p = {}) {
  const out = {
    type: TYPES.includes(p.type) ? p.type : undefined,
    title: str(p.title, 160),
    summary: str(p.summary, 1200),
    body: str(p.body, 100000),
    url: typeof p.url === 'string' ? (/^https?:\/\//i.test(p.url.trim()) || p.url.trim() === '' ? p.url.trim().slice(0, 2000) : undefined) : undefined,
    tags: Array.isArray(p.tags) ? strs(p.tags.map(slug), null, 12) : undefined,
    disciplines: strs(p.disciplines, DISC),
    platforms: strs(p.platforms, PLAT),
    pattern: str(p.pattern, 60),
    folder: str(p.folder, 80),
    also: Array.isArray(p.also) ? [...new Set(p.also.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 80)))].slice(0, 20) : undefined,
    // Library tabs it shows in (any number, or none). Unset = just its type's tab
    tabs: Array.isArray(p.tabs) ? [...new Set(p.tabs.filter((t) => TYPES.includes(t)))] : undefined,
    status: STATUS.includes(p.status) ? p.status : undefined,
    star: bool(p.star),
    todo: bool(p.todo),
    shot: bool(p.shot),
    alt: str(p.alt, 1500),
    typeLocked: bool(p.typeLocked),
    folderLocked: bool(p.folderLocked),
    titleLocked: bool(p.titleLocked),
    state: p.state === 'filing' || p.state === '' ? p.state : undefined,
    preview: ['', 'pending', 'done', 'none'].includes(p.preview) ? p.preview : undefined,
    media: media(p.media),
  };
  if (out.url !== undefined) out.source = domain(out.url);
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

export function newItem(p = {}) {
  const c = cleanItemPatch(p);
  const url = c.url || '';
  return {
    type: c.type || 'resource',
    title: c.title || (url ? domain(url) : (c.body || '').split('\n')[0].slice(0, 70) || 'Untitled'),
    summary: c.summary || '',
    body: c.body || '',
    url,
    source: domain(url),
    tags: c.tags || [],
    disciplines: c.disciplines || [],
    platforms: c.platforms || [],
    pattern: c.pattern || '',
    folder: c.folder || '',
    also: c.also || [],
    status: c.status || 'review',
    star: c.star || false,
    todo: c.todo || false,
    shot: c.shot || false,
    alt: c.alt || '',
    typeLocked: c.typeLocked || false,
    folderLocked: c.folderLocked || false,
    titleLocked: c.titleLocked || false,
    state: c.state || '',
    preview: c.preview || '',
    media: c.media || [],
    createdAt: Number.isFinite(p.createdAt) ? p.createdAt : Date.now(),
  };
}

export function cleanFolderPatch(p = {}) {
  const out = {
    name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 60) : undefined,
    parent: typeof p.parent === 'string' ? p.parent.slice(0, 80) : undefined,
    order: Number.isFinite(p.order) ? p.order : undefined,
    // A folder made inside a library tab (e.g. Notes) belongs to that tab
    tab: typeof p.tab === 'string' && (p.tab === '' || TYPES.includes(p.tab)) ? p.tab : undefined,
  };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

// "design-resources/motion" style path for a folder id.
export function folderChain(folders, id) {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain = [];
  let f = byId.get(id);
  let guard = 0;
  while (f && guard++ < 12) {
    chain.unshift(f);
    f = byId.get(f.parent);
  }
  return chain;
}
