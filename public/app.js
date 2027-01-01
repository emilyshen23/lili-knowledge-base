// Emily's library — front end. Talks to the /api routes; all data lives in Postgres + Vercel Blob.
import { initInspo, openInspo, closeInspo } from './inspo.js';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const P = {
  plus: 'M12 5v14M5 12h14', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', inbox: 'M4 13h4l2 3h4l2-3h4M6 5h12l2 8v6H4v-6z',
  img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', book: 'M5 4h10a4 4 0 014 4v12H9a4 4 0 01-4-4zM9 4v16', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20a8 8 0 0116 0',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0012 3z', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  folder: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z', stack: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', chat: 'M4 5h16v11H8l-4 4z',
  pulse: 'M3 12h4l2-6 4 12 2-6h6', pages: 'M5 3h10l4 4v14H5zM15 3v4h4', check: 'M5 12l5 5 9-10', refresh: 'M20 11a8 8 0 10-2.3 5.7M20 4v7h-7',
  hr: 'M4 12h16', indent: 'M4 6h16M11 10h9M11 14h9M4 18h16M4 9l3 3-3 3', outdent: 'M4 6h16M11 10h9M11 14h9M4 18h16M7 9l-3 3 3 3', fold: 'M7 4l5 5 5-5M7 20l5-5 5 5', unfold: 'M7 9l5-5 5 5M7 15l5 5 5-5', x: 'M6 6l12 12M18 6L6 18', todo: 'M5 5h14v14H5zM8.5 12l2.5 2.5 5-5', expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', collapse: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z', box: 'M5 5h14v14H5z', chev: 'M9 6l6 6-6 6', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', shots: 'M4 5h16v14H4zM8 15l3-3 2 2 3-3 4 4M9 9.5h.01',
};
const I = (n, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}"><path d="${P[n]}"/></svg>`;
const TYPES = { reference: 'References', resource: 'Resources', person: 'People', idea: 'Ideas', workflow: 'Notes' };
const TYPE1 = { reference: 'Reference', resource: 'Resource', person: 'Person / portfolio', idea: 'Idea', workflow: 'Note' };
const TICON = { reference: 'img', resource: 'book', person: 'user', idea: 'bulb', workflow: 'list' };
const TSUB = { reference: 'Visual, motion and UI examples to look at', resource: 'Tools, sites, articles and talks', person: 'Designers and their portfolios', idea: 'Your own thoughts and sparks', workflow: 'Process docs and checklists you reuse' };
const DISC = ['visual', 'motion', 'interaction', 'typography', 'illustration', '3d', 'branding', 'ux-writing'];
const PLAT = ['mobile', 'web', 'desktop', 'watch', 'vr'];
const LBL = (v) => ({ '3d': '3D', 'ux-writing': 'UX writing', vr: 'VR' }[v] || v[0].toUpperCase() + v.slice(1));
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const isHttps = (u) => /^https:\/\//i.test(u || '');
const safeSrc = (u) => (typeof u === 'string' && /^(https:\/\/|\/)/.test(u) ? esc(u) : '');

let items = [], folders = [], loaded = false, cfg = { ai: false };
const st = { view: 'home', star: false, todo: false, folder: null, pat: null, disc: null, plat: null, tag: null, status: 'any', q: '', sort: 'new' };
let collapsed = new Set();
try { collapsed = new Set(JSON.parse(localStorage.getItem('folders-collapsed') || '[]')); } catch {}
let sel = new Set(), openId = null, editFolder = null, newFolderParent = null, dragIds = null, staged = [], editingBody = false;

const byId = (id) => items.find((i) => i.id === id);
// An item lives in its main folder plus any extra folders it was added to
const inFolders = (it) => [...new Set([it.folder, ...(it.also || [])].filter(Boolean))];
const inAny = (it, set) => inFolders(it).some((id) => set.has(id));
const tabOf = (f) => { const c = f ? fchain(f.id) : []; return (c[0] && c[0].tab) || ''; };
const fById = (id) => (id ? folders.find((f) => f.id === id) : null);
const kids = (p) => folders.filter((f) => (f.parent || '') === (p || '')).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.name).localeCompare(String(b.name)));
function desc(id) { const out = new Set([id]); let grew = true; while (grew) { grew = false; for (const f of folders) if (f.parent && out.has(f.parent) && !out.has(f.id)) { out.add(f.id); grew = true; } } return out; }
function fchain(id) { const c = []; let f = fById(id), g = 0; while (f && g++ < 12) { c.unshift(f); f = fById(f.parent); } return c; }
function pathOf(it) {
  if (fById(it.folder)) return fchain(it.folder).map((f) => slug(f.name)).join('/');
  const p = [(TYPES[it.type] || 'Resources').toLowerCase()];
  if (it.platforms && it.platforms[0]) p.push(it.platforms[0]);
  if (it.pattern) p.push(slug(it.pattern)); else if (it.disciplines && it.disciplines[0]) p.push(it.disciplines[0]);
  return p.join('/');
}
function folderOpts(selected, lead) {
  let h = lead;
  const walk = (p, d) => { if (d > 8) return; for (const f of kids(p)) { h += `<option value="${esc(f.id)}" ${f.id === selected ? 'selected' : ''}>${' '.repeat(d)}${esc(f.name)}</option>`; walk(f.id, d + 1); } };
  walk('', 0);
  return h;
}

let tt;
function toast(m, o = {}) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(m)}</span>${o.action ? `<button type="button" class="toast-act">${esc(o.action)}</button>` : ''}`;
  t.classList.toggle('has-act', !!o.action);
  t.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('on'), o.ms || (o.action ? 6000 : 2800));
  if (o.action) t.querySelector('.toast-act').onclick = () => { clearTimeout(tt); t.classList.remove('on'); o.onAction(); };
}
// "2 days ago", with the full date on hover
function ago(ts) {
  const d = new Date(ts || Date.now()), days = Math.floor((Date.now() - d) / 864e5);
  const full = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const rel = days < 1 ? 'today' : days < 2 ? 'yesterday' : days < 7 ? `${days} days ago` : days < 35 ? `${Math.round(days / 7)} week${days < 11 ? '' : 's'} ago` : full;
  return `<time datetime="${d.toISOString()}" title="${full}">${rel}</time>`;
}

/* ---------- server ---------- */
// Owner editing: open the site once with ?key=YOUR_KEY and this browser remembers it.
// Everyone else sees the library view only.
const EDIT_KEY_STORE = 'library.editKey';
(() => {
  const u = new URL(location.href), k = u.searchParams.get('key');
  if (k === null) return;
  try { if (k) localStorage.setItem(EDIT_KEY_STORE, k); else localStorage.removeItem(EDIT_KEY_STORE); } catch {}
  u.searchParams.delete('key');
  history.replaceState(null, '', u.pathname + u.search + u.hash);
})();
const editKey = () => { try { return localStorage.getItem(EDIT_KEY_STORE) || ''; } catch { return ''; } };
const canEdit = () => cfg.canEdit !== false;
/* Owner / guest screen. The owner types the password once per device and the browser
   remembers it (it's the edit key the server checks). Guests get view only. */
const ROLE_STORE = 'library.role';
const role = () => { try { return localStorage.getItem(ROLE_STORE) || ''; } catch { return ''; } };
const setRole = (r) => { try { if (r) localStorage.setItem(ROLE_STORE, r); else localStorage.removeItem(ROLE_STORE); } catch {} };
function applyAccess() {
  document.body.classList.toggle('readonly', !canEdit());
  const badge = $('#voBadge');
  if (!canEdit() && !badge) $('#title').insertAdjacentHTML('afterend', '<button type="button" class="vo-badge" id="voBadge" data-switch title="You can browse and open links. Owner? Click to log in.">View only</button>');
  if (canEdit() && badge) badge.remove();
  renderAll();
}
function showGate(msg = '') {
  $('#gate').hidden = false;
  $('#gateErr').textContent = msg;
  $('#gatePw').value = '';
  setTimeout(() => $('#gatePw').focus(), 50);
}
const hideGate = () => fadeOut($('#gate'), () => { $('#gate').hidden = true; });
async function ownerLogin(pw) {
  if (!pw) { $('#gateErr').textContent = 'Type the password'; return; }
  $('#gateGo').disabled = true; $('#gateGo').textContent = 'Checking…';
  try { localStorage.setItem(EDIT_KEY_STORE, pw); } catch {}
  let s = null;
  try { s = await api('/api/session'); } catch {}
  $('#gateGo').disabled = false; $('#gateGo').textContent = 'Unlock';
  if (s && s.canEdit) { cfg = s; setRole('owner'); hideGate(); applyAccess(); queueBackgroundWork(); toast('Welcome back. This device will remember you'); return; }
  try { localStorage.removeItem(EDIT_KEY_STORE); } catch {}
  $('#gateErr').textContent = 'That password isn’t right';
  $('#gatePw').select();
}
function guestMode() { try { localStorage.removeItem(EDIT_KEY_STORE); } catch {} setRole('guest'); cfg = { ...cfg, canEdit: false }; hideGate(); applyAccess(); }
function logOut() { try { localStorage.removeItem(EDIT_KEY_STORE); } catch {} setRole(''); cfg = { ...cfg, canEdit: false }; applyAccess(); showGate(); }
const viewOnly = () => { toast('This library is view only'); };
async function api(path, opt = {}) {
  const init = { method: opt.method || 'GET', credentials: 'same-origin', headers: {} };
  const k = editKey();
  if (opt.raw) { init.body = opt.raw; init.headers = opt.headers || {}; }
  else if (opt.body !== undefined) { init.body = JSON.stringify(opt.body); init.headers['content-type'] = 'application/json'; }
  if (k) init.headers['x-edit-key'] = k;
  let res;
  try { res = await fetch(path, init); } catch { throw { code: 'network', message: 'You seem to be offline' }; }
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw { code: res.status, message: (data && data.error) || 'Something went wrong' };
  return data;
}
function setItem(it) { const i = items.findIndex((x) => x.id === it.id); if (i >= 0) items[i] = it; else items.unshift(it); }
const wq = {};
function save(id, patch) {
  if (!canEdit()) { viewOnly(); return Promise.resolve(); }
  const it = byId(id);
  if (it) setItem({ ...it, ...patch });
  renderAll();
  wq[id] = (wq[id] || Promise.resolve())
    .then(() => api(`/api/item?id=${enc(id)}`, { method: 'PATCH', body: patch }))
    .then((r) => { if (r && r.item) { setItem(r.item); renderAll(); } })
    .catch((e) => { toast(e.message || 'Couldn’t save that change'); });
  return wq[id];
}

/* ---------- background jobs: previews + Claude filing, one at a time ---------- */
const jobs = [];
let running = false, previewPaused = false;
function enqueue(kind, id, mode) {
  if (!canEdit()) return;
  if (kind === 'preview' && previewPaused && !mode) return;
  if (jobs.some((j) => j.kind === kind && j.id === id)) return;
  jobs.push({ kind, id, mode });
  renderJobs();
  run();
}
function renderJobs() {
  const p = jobs.filter((j) => j.kind === 'preview').length, f = jobs.filter((j) => j.kind === 'enrich').length;
  const busy = running || jobs.length;
  $('#jobs').classList.toggle('on', !!busy);
  $('#jobsT').textContent = [f || (running && !p) ? 'Claude is filing' : '', p ? `fetching previews · ${p} left` : ''].filter(Boolean).join(' · ') || 'Working…';
}
async function run() {
  if (running) return;
  running = true;
  while (jobs.length) {
    const j = jobs.shift();
    renderJobs();
    try {
      if (j.kind === 'preview') {
        const r = await api(`/api/preview?id=${enc(j.id)}${j.mode ? '&mode=' + j.mode : ''}`, { method: 'POST' });
        setItem(r.item);
        if (r.rateLimited) {
          previewPaused = true;
          for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].kind === 'preview' && !jobs[i].mode) jobs.splice(i, 1);
          toast('Hit today’s free screenshot limit. The rest load on a later visit');
        } else if (j.mode && !(r.item.media || []).length) toast('Couldn’t get a preview for that page');
      } else {
        const r = await api(`/api/enrich?id=${enc(j.id)}`, { method: 'POST' });
        setItem(r.item);
        if (r.ai === false) cfg.ai = false;
        if (r.error) toast(r.error);
      }
    } catch (e) {
      const it = byId(j.id);
      if (j.kind === 'enrich' && it && it.state === 'filing') setItem({ ...it, state: '' });
      if (e.code !== 404) toast(e.message || 'A background task failed');
    }
    renderAll();
  }
  running = false;
  renderJobs();
}
function queueBackgroundWork() {
  for (const it of items) if (it.state === 'filing') enqueue('enrich', it.id);
  // Starred and vetted first so the cards you care about get images soonest.
  const need = items.filter((it) => it.url && it.preview === 'pending' && !(it.media || []).length);
  need.sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0));
  for (const it of need) enqueue('preview', it.id);
}

/* ---------- filtering ---------- */
function hay(it) { return [it.title, it.summary, it.body, it.alt, it.url, it.pattern, (it.tags || []).join(' '), fchain(it.folder).map((f) => f.name).join(' ')].join(' ').toLowerCase(); }
function visible(ignoreTag) {
  const fset = st.folder ? desc(st.folder) : null, words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const r = items.filter((it) =>
    (st.view === 'all' || st.view === 'home' || (st.view === 'shots' ? it.shot : inTab(it, st.view))) && (!st.star || it.star) && (!st.todo || it.todo) && (!fset || inAny(it, fset)) && (!st.pat || it.pattern === st.pat) &&
    (!st.disc || (it.disciplines || []).includes(st.disc)) && (!st.plat || (it.platforms || []).includes(st.plat)) &&
    (ignoreTag || !st.tag || (it.tags || []).includes(st.tag)) && (st.status === 'any' || (it.status || 'review') === st.status) &&
    (!words.length || words.every((w) => hay(it).includes(w))));
  r.sort(st.sort === 'old' ? (a, b) => (a.createdAt || 0) - (b.createdAt || 0) : st.sort === 'az' ? (a, b) => String(a.title || '').localeCompare(String(b.title || '')) : (a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return r;
}
const plainView = () => !st.folder && !st.pat && !st.star && !st.todo;

/* ---------- sidebar ---------- */
const navBtn = (attrs, icon, name, count, on, iconCls = '') => `<button class="nav ${on ? 'on' : ''}" ${attrs}>${I(icon, iconCls)}<span class="nm">${esc(name)}</span>${count != null ? `<span class="ct">${count}</span>` : ''}</button>`;
function tree(p, d, tab = '') {
  if (d > 8) return '';
  return kids(p).filter((f) => p !== '' || (f.tab || '') === tab).map((f) => {
    const ds = desc(f.id), n = items.filter((i) => inAny(i, ds)).length;
    const hasKids = kids(f.id).length > 0, open = !collapsed.has(f.id);
    const twist = hasKids ? `<button class="twist ${open ? 'open' : ''}" data-twist="${esc(f.id)}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(f.name)}">${I('chev')}</button>` : '';
    const row = editFolder === f.id
      ? `<div class="fold" style="--d:${d}"><input class="finput" id="renF" data-id="${esc(f.id)}" value="${esc(f.name)}" aria-label="Folder name"></div>`
      : `<div class="fold" style="--d:${d}" data-drop="${esc(f.id)}" data-fid="${esc(f.id)}" draggable="${canEdit()}">${twist}${navBtn(`data-folder="${esc(f.id)}"`, 'folder', f.name, n, st.folder === f.id)}<button class="fmenu" data-fmenu="${esc(f.id)}" aria-label="Options for ${esc(f.name)}">···</button></div>`;
    const add = newFolderParent === f.id ? `<div class="fold" style="--d:${d + 1}"><input class="finput" id="newF" placeholder="Subfolder name" aria-label="New subfolder name"></div>` : '';
    return row + (open ? tree(f.id, d + 1) : '') + (open ? add : '');
  }).join('');
}
// Everything that can fold: library tabs with folders, and folders with subfolders
const foldKeys = () => [...Object.keys(TYPES).filter((t) => kids('').some((f) => f.tab === t)).map((t) => 'tab:' + t), ...folders.filter((f) => kids(f.id).length).map((f) => f.id)];
const everythingCollapsed = () => { const k = foldKeys(); return k.length > 0 && k.every((x) => collapsed.has(x)); };
function toggleCollapseAll() {
  const shut = !everythingCollapsed();
  for (const k of foldKeys()) shut ? collapsed.add(k) : collapsed.delete(k);
  try { localStorage.setItem('folders-collapsed', JSON.stringify([...collapsed])); } catch {}
  renderSide();
  toast(shut ? 'Collapsed everything' : 'Expanded everything');
}
function renderSide() {
  const a = document.activeElement;
  if (a && (a.id === 'newF' || a.id === 'renF')) return;
  const c = (t) => items.filter((i) => inTab(i, t)).length;
  const rev = items.filter((i) => (i.status || 'review') === 'review').length, starred = items.filter((i) => i.star).length;
  let h = `<div class="brand"><div class="logo">E</div><div class="mode" role="group" aria-label="View"><button type="button" aria-pressed="true">Library</button><button type="button" data-act="inspo" aria-pressed="false" title="Inspo (H)">Inspo</button></div></div>`;
  h += `<button class="nav" data-act="add">${I('plus')}<span class="nm">Quick add</span><span class="kbd">⌘K</span></button>`;
  h += navBtn('data-goto="home"', 'home', 'Home', null, plainView() && st.view === 'home');
  // These three are drop targets too: drag cards onto them to star or mark them
  h += `<div class="dropzone" data-drop="__todo">${navBtn('data-todo="1"', 'todo', 'To Do', items.filter((i) => i.todo).length, st.todo && !st.folder && !st.pat, 'todoI')}</div>`;
  h += `<div class="dropzone" data-drop="__star">${navBtn('data-star="1"', 'star', 'Review / Try out', starred, st.star && !st.folder && !st.pat, 'starI')}</div>`;
  h += navBtn('data-goto="all"', 'grid', 'All items', items.length, plainView() && st.view === 'all' && st.status === 'any');
  const allShut = everythingCollapsed();
  h += `<div class="grp">Library<button data-act="collapseall" aria-label="${allShut ? 'Expand' : 'Collapse'} all" title="${allShut ? 'Expand' : 'Collapse'} all  [">${I(allShut ? 'unfold' : 'fold')}</button></div>`;
  for (const t in TYPES) {
    // Library tabs fold open and shut like folders (chevron on the right)
    const tk = 'tab:' + t, hasF = kids('').some((f) => f.tab === t), open = !collapsed.has(tk) || newFolderParent === tk;
    const tw = hasF ? `<button class="twist tab-twist ${open ? 'open' : ''}" data-twist="${tk}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(TYPES[t])}" title="${open ? 'Collapse' : 'Expand'}">${I('chev')}</button>` : '';
    h += `<div class="tabrow" data-drop="__tab:${t}">${navBtn(`data-view="${t}"`, TICON[t], TYPES[t], c(t), plainView() && st.view === t)}${tw}</div>`;
    if (open) h += tree('', 1, t);
    if (newFolderParent === 'tab:' + t) h += `<div class="fold" style="--d:1"><input class="finput" id="newF" placeholder="Folder name" aria-label="New folder name"></div>`;
  }
  h += `<div class="grp">Folders<button data-act="newfolder" aria-label="New folder" title="New folder">${I('plus')}</button></div>`;
  h += tree('', 0);
  if (newFolderParent === '') h += `<div class="fold"><input class="finput" id="newF" placeholder="Folder name" aria-label="New folder name"></div>`;
  if (newFolderParent !== '') h += `<button class="nav addf" data-act="newfolder">${I('plus')}<span class="nm">New folder</span></button>`;
  const pats = {};
  items.forEach((i) => { if (i.pattern) pats[i.pattern] = (pats[i.pattern] || 0) + 1; });
  const pl = Object.entries(pats).sort((x, y) => y[1] - x[1]);
  if (pl.length) h += `<div class="grp">Collections</div>` + pl.slice(0, 30).map(([p, n]) => navBtn(`data-pat="${esc(p)}"`, 'stack', p, n, st.pat === p)).join('');
  h += `<div class="grp">Wiki</div>` + [['chat', 'Ask'], ['pulse', 'Health'], ['pages', 'All pages']].map(([i, n]) => `<button class="nav" disabled>${I(i)}<span class="nm">${n}</span><span class="soon">Soon</span></button>`).join('');
  if (cfg.locked) h += canEdit()
    ? `<div class="who"><span>Owner</span><button type="button" data-logout>Log out</button></div>`
    : `<div class="who"><span>Guest · view only</span><button type="button" data-switch>Owner log in</button></div>`;
  $('#side').innerHTML = h;
  const inp = $('#newF') || $('#renF');
  if (inp) { inp.focus(); if (inp.id === 'renF') inp.select(); }
}

/* ---------- header, facets, grid ---------- */
function renderHead() {
  const f = fById(st.folder), home = st.view === 'home' && plainView();
  document.body.classList.toggle('is-home', home && !st.q);
  if (home) {
    $('#title').textContent = st.q ? 'Search' : 'Home';
    $('#sub').textContent = st.q ? 'Across your whole library' : 'Pick a folder to dig into';
    $('#count').textContent = st.q && loaded ? visible().length : '';
    return;
  }
  if (st.view === 'shots' && plainView()) {
    $('#title').textContent = 'Screenshots';
    $('#sub').textContent = 'Visual references, tagged so you can search them';
    $('#count').textContent = loaded ? visible().length : '';
    document.querySelectorAll('#stSeg button').forEach((b) => b.classList.toggle('on', b.dataset.s === st.status));
    return;
  }
  $('#titleMenu').hidden = !(f && canEdit());
  $('#title').classList.toggle('editable', !!(f && canEdit()));
  $('#title').title = f && canEdit() ? 'Click to rename' : '';
  $('#title').textContent = f ? f.name : st.pat ? st.pat : st.todo ? 'To Do' : st.star ? 'Review / Try out' : st.view === 'all' ? (st.status === 'review' ? 'To review' : st.status === 'vetted' ? 'Vetted' : 'All items') : TYPES[st.view];
  $('#sub').textContent = f ? fchain(f.id).map((x) => x.name).join(' / ') : st.pat ? 'Collection, sorted by Claude' : st.todo ? 'Things to do' : st.star ? 'Things to review or try out' : st.view !== 'all' ? TSUB[st.view] : st.status === 'review' ? 'Saved for later, not looked through yet' : st.status === 'vetted' ? 'Looked through and worth referencing' : 'Everything in your library';
  $('#count').textContent = loaded ? visible().length : '';
  document.querySelectorAll('#stSeg button').forEach((b) => b.classList.toggle('on', b.dataset.s === st.status));
  $('#tagBtn').classList.toggle('primary', !!st.tag);
}
function renderFacets() {
  let h = `<button class="chip ${!st.disc && !st.plat ? 'on' : ''}" data-fx="clear">Everything</button>`;
  h += DISC.map((d) => `<button class="chip ${st.disc === d ? 'on' : ''}" data-disc="${d}">${LBL(d)}</button>`).join('');
  h += `<span class="div"></span>` + PLAT.map((p) => `<button class="chip ${st.plat === p ? 'on' : ''}" data-plat="${p}">${LBL(p)}</button>`).join('');
  if (st.tag) h += `<span class="div"></span><button class="chip on" data-fx="untag">#${esc(st.tag)} ×</button>`;
  $('#facets').innerHTML = h;
}
function mediaHtml(it) {
  const m = it.media || [], f = m[0];
  let h;
  if (f && safeSrc(f.url)) h = f.kind === 'video'
    ? `<video src="${safeSrc(f.url)}" ${safeSrc(f.poster) ? `poster="${safeSrc(f.poster)}"` : ''} muted loop playsinline preload="metadata"></video>`
    : `<img src="${safeSrc(f.url)}" alt="" loading="lazy">`;
  else if (it.body && (it.type === 'workflow' || it.body.length > 160)) h = `<div class="doc">${md(it.body.slice(0, 600))}</div>`;
  else return '';
  return `<div class="media">${h}${m.length > 1 ? `<span class="n">+${m.length - 1}</span>` : ''}</div>`;
}
// People cards show the start of your notes about them (when there's more than the summary)
function notePeek(it) {
  if (!isPerson(it) || !it.body || !(it.media || []).length) return '';
  const t = stripSpacing(it.body).replace(/!\[[^\]]*\]\([^)]*\)(\{[^}]*\})?/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\{\/?\w+\}|\*\*|`|^\s*(#{1,3}|[-*]|\d+[.)])\s+/gm, '').split('\n').map((l) => l.trim()).filter((l) => l && l !== (it.summary || '').trim()).join(' · ');
  if (!t) return '';
  return `<p class="peek">${I('list')}<span>${esc(t.slice(0, 220))}</span></p>`;
}
function card(it) {
  const v = it.status === 'vetted', wait = it.state === 'filing', tags = it.tags || [];
  return `<article class="card ${sel.has(it.id) ? 'picked' : ''}" data-id="${esc(it.id)}" draggable="${canEdit()}" tabindex="0" aria-label="${esc(it.title || 'Untitled')}">
  <div class="path">${it.todo ? '<span class="td" title="To Do">☐</span>' : ''}${it.star ? '<span class="st" title="Review / Try out">★</span>' : ''}<span title="${esc(pathOf(it))}">${esc(pathOf(it).split('/').slice(-2).join('/'))}</span></div>
  <div class="acts">
    <button data-a="move" class="act-word" title="Move to another folder">${I('folder')}Move</button>
    <button data-a="pick" title="Select" aria-label="Select">${I('box')}</button>
    <button data-a="todo" class="${it.todo ? 'on' : ''}" title="${it.todo ? 'Remove from To Do' : 'Add to To Do'}" aria-label="${it.todo ? 'Remove from To Do' : 'Add to To Do'}">${I('todo')}</button>
    <button data-a="star" class="${it.star ? 'on' : ''}" title="${it.star ? 'Remove from Review / Try out' : 'Review / Try out'}" aria-label="${it.star ? 'Remove from Review / Try out' : 'Add to Review / Try out'}">${I('star')}</button>
    ${isHttps(it.url) ? `<button data-a="copy" title="Copy link" aria-label="Copy link">${I('link')}</button>` : ''}
    <button data-a="refile" title="Re-file with Claude" aria-label="Re-file with Claude">${I('refresh')}</button>
    <button data-a="del" title="Delete" aria-label="Delete">${I('trash')}</button>
  </div>
  <h3>${esc(it.title || 'Untitled')}</h3>
  ${mediaHtml(it)}
  ${wait ? '<p class="sum wait">Claude is filing this…</p>' : it.summary ? `<p class="sum">${esc(it.summary)}</p>` : ''}
  ${notePeek(it)}
  ${tags.length || it.source ? `<div class="foot">${tags.slice(0, 2).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${tags.length > 2 ? `<span>+${tags.length - 2}</span>` : ''}<span class="dom">${esc(it.source || '')}</span></div>` : ''}
</article>`;
}
function renderGrid() {
  const g = $('#grid');
  const homeView = st.view === 'home' && plainView() && !st.q, shotsView = st.view === 'shots' && plainView();
  g.classList.toggle('home', homeView);
  g.classList.toggle('shots', shotsView);
  if (loaded && homeView) { g.innerHTML = renderHome(); return; }
  if (loaded && shotsView) { g.innerHTML = renderShots(); return; }
  const portfolioView = st.view === 'person' || fchain(st.folder).some((f) => /portfolio/i.test(f.name));
  g.classList.toggle('wide', portfolioView);
  if (!loaded) { g.innerHTML = '<div class="sk"></div>'.repeat(8); return; }
  const list = visible(), strip = folderStrip();
  if (!list.length) {
    const filtered = st.q || st.tag || st.disc || st.plat || st.status !== 'any';
    g.innerHTML = strip + (strip && !filtered ? '' : `<div class="empty"><b>None</b>${filtered ? '<span>Nothing matches these filters.</span>' : items.length ? '' : '<span>Press ⌘K, or paste a screenshot or link anywhere.</span>'}</div>`);
    return;
  }
  g.innerHTML = strip + list.map(card).join('');
}
function thumbOf(it) {
  const m = (it.media || [])[0];
  if (!m) return '';
  return safeSrc(m.kind === 'video' ? m.poster : m.url);
}
// Home folders, after the deck site: a back panel with a tab, two previews
// tucked in like papers, and a frosted front pocket that tips open on hover
function folderArt(list) {
  const imgs = list.map(thumbOf).filter(Boolean).slice(0, 2);
  const papers = imgs.length
    ? imgs.map((u, i) => `<div class="folder-paper" data-i="${i}"><img src="${u}" alt="" loading="lazy"></div>`).reverse().join('')
    : '<div class="folder-paper folder-blank" data-i="1"></div><div class="folder-paper folder-blank" data-i="0"></div>';
  return `<div class="folder" aria-hidden="true"><div class="folder-back"></div><div class="folder-papers">${papers}</div><div class="folder-front"></div></div>`;
}
const newestFirst = (a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0);
function folderCard(f) {
  {
    const ds = desc(f.id), inside = items.filter((i) => inAny(i, ds)).sort(newestFirst);
    const subs = kids(f.id).map((k) => { const n = items.filter((i) => inAny(i, desc(k.id))).length; return `<button data-open-folder="${esc(k.id)}">${esc(k.name)}<span>${n}</span></button>`; }).join('');
    const hasPics = inside.some(thumbOf);
    const list = hasPics ? '' : inside.length ? `<ul class="flist">${inside.slice(0, 3).map((i) => `<li>${esc(i.title || 'Untitled')}</li>`).join('')}</ul>` : '<p class="hint">None</p>';
    const menu = canEdit() ? `<button type="button" class="fcard-menu" data-cardmenu="${esc(f.id)}" title="Rename, move or delete" aria-label="Options for ${esc(f.name)}">···</button>` : '';
    return `<article class="fcard" data-open-folder="${esc(f.id)}" tabindex="0">${folderArt(inside)}<div class="fbody"><div class="frow"><h3>${esc(f.name)}</h3><span class="ct">${inside.length}</span></div>${list}${subs ? `<div class="fsubs">${subs}</div>` : ''}</div>${menu}</article>`;
  }
}
// "+ New folder" card: same shape as a folder; click to name it
const newFolderCard = () => canEdit() ? `<article class="fcard fnew" data-newfolder tabindex="0">${folderArt([])}<div class="fbody"><div class="frow"><h3>${I('plus')} New folder</h3></div><p class="hint">Click to name it</p></div></article>` : '';
/* Home shows what you pin: folders, library tabs, To Do, Review / Try out. Until you choose,
   it shows your top folders. × on a card unpins it; "+ Add to Home" picks what to show. */
let homePins = null;
const defaultPins = () => kids('').filter((f) => !f.tab).map((f) => 'f:' + f.id);
const currentPins = () => (Array.isArray(homePins) ? homePins : defaultPins()).filter((k) => !k.startsWith('f:') || fById(k.slice(2)));
async function setPins(next) {
  homePins = next;
  renderGrid();
  try { homePins = (await api('/api/settings', { method: 'PATCH', body: { home: next } })).settings.home; } catch (e) { toast(e.message || 'Couldn’t save Home'); }
}
function pinCard(k) {
  const x = canEdit() ? `<button type="button" class="fpin-x" data-unpin="${esc(k)}" title="Remove from Home" aria-label="Remove from Home">${I('x')}</button>` : '';
  if (k.startsWith('f:')) { const f = fById(k.slice(2)); return f ? folderCard(f).replace('<article class="fcard"', `<article class="fcard pinned"`).replace('</article>', `${x}</article>`) : ''; }
  let title, list, attr, subs = '';
  if (k.startsWith('t:')) {
    const t = k.slice(2);
    title = TYPES[t]; list = items.filter((i) => inTab(i, t)); attr = `data-open-view="${t}"`;
    subs = kids('').filter((f) => f.tab === t).map((f) => `<button data-open-folder="${esc(f.id)}">${esc(f.name)}<span>${items.filter((i) => inAny(i, desc(f.id))).length}</span></button>`).join('');
  } else if (k === 'todo') { title = 'To Do'; list = items.filter((i) => i.todo); attr = 'data-open-todo="1"'; }
  else if (k === 'star') { title = 'Review / Try out'; list = items.filter((i) => i.star); attr = 'data-open-star="1"'; }
  else return '';
  list = list.sort(newestFirst);
  const hasPics = list.some(thumbOf);
  const body = hasPics ? '' : list.length ? `<ul class="flist">${list.slice(0, 3).map((i) => `<li>${esc(i.title || 'Untitled')}</li>`).join('')}</ul>` : '<p class="hint">None</p>';
  return `<article class="fcard pinned" ${attr} tabindex="0">${folderArt(list)}<div class="fbody"><div class="frow"><h3>${esc(title)}</h3><span class="ct">${list.length}</span></div>${body}${subs ? `<div class="fsubs">${subs}</div>` : ''}</div>${x}</article>`;
}
const addHomeCard = () => canEdit() ? `<article class="fcard fnew" data-addhome tabindex="0">${folderArt([])}<div class="fbody"><div class="frow"><h3>${I('plus')} Add to Home</h3></div><p class="hint">Pin folders or library tabs here</p></div></article>` : '';
// Library tabs an item shows in: any number, or none. Older items: just their type's tab
const tabsOf = (it) => (Array.isArray(it.tabs) ? it.tabs : it.type ? [it.type] : []);
const inTab = (it, t) => tabsOf(it).includes(t);
const isPerson = (it) => it.type === 'person' || inTab(it, 'person');
function renderHome() {
  return `<div class="fcards">${currentPins().map(pinCard).join('')}${addHomeCard()}</div>`;
}
// Checklist of everything that can sit on Home
function openHomeMenu(anchor) {
  closeMoveMenu();
  const m = document.createElement('div');
  m.className = 'move-menu';
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-label', 'What’s on Home');
  const rows = [];
  const walk = (p, d) => { if (d > 8) return; for (const f of kids(p)) { rows.push({ f, d }); walk(f.id, d + 1); } };
  walk('', 0);
  const box = (on) => `<span class="cb ${on ? 'on' : 'off'}" aria-hidden="true">${on ? '✓' : ''}</span>`;
  function draw() {
    const pins = new Set(currentPins()), q = (m.querySelector('.move-q') || {}).value || '';
    const row = (k, label, icon, d = 0, path = label) => `<div class="move-row" data-path="${esc(path.toLowerCase())}" style="--d:${d}"><button type="button" class="move-i" role="checkbox" aria-checked="${pins.has(k)}" data-pin="${esc(k)}">${box(pins.has(k))}${I(icon)}<span>${esc(label)}</span></button></div>`;
    m.innerHTML = `<div class="move-top"><div class="move-h">On Home</div><button type="button" class="btn primary move-done" data-mdone>Done</button></div><input class="field move-q" placeholder="Search" aria-label="Search" value="${esc(q)}"><div class="move-list"><div class="move-sec">Library</div>${Object.keys(TYPES).map((t) => row('t:' + t, TYPES[t], TICON[t])).join('')}${row('todo', 'To Do', 'todo')}${row('star', 'Review / Try out', 'star')}<div class="move-sec">Folders</div>${rows.map(({ f, d }) => row('f:' + f.id, f.name, 'folder', d, fchain(f.id).map((x) => x.name).join(' / '))).join('')}</div>`;
    const t = q.trim().toLowerCase();
    m.querySelectorAll('.move-row[data-path]').forEach((b) => { b.hidden = t && !b.dataset.path.includes(t); });
  }
  draw();
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(), w = Math.min(300, innerWidth - 16);
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  const h = Math.min(m.offsetHeight, innerHeight - 16);
  m.style.top = (r.top + 12 + h > innerHeight ? Math.max(8, innerHeight - h - 8) : r.top + 12) + 'px';
  const done = () => closeMoveMenu();
  m._done = done;
  m.addEventListener('input', (e) => { if (e.target.classList.contains('move-q')) { const t = e.target.value.trim().toLowerCase(); m.querySelectorAll('.move-row[data-path]').forEach((b) => { b.hidden = t && !b.dataset.path.includes(t); }); } });
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && e.target.classList.contains('move-q'))) { e.preventDefault(); e.stopPropagation(); done(); } });
  m.addEventListener('click', (e) => {
    if (e.target.closest('[data-mdone]')) return done();
    const b = e.target.closest('[data-pin]');
    if (!b) return;
    const k = b.dataset.pin, cur = currentPins();
    setPins(cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]);
    const keep = m.querySelector('.move-list').scrollTop; draw(); m.querySelector('.move-list').scrollTop = keep;
  });
  setTimeout(() => m.querySelector('.move-q').focus({ preventScroll: true }), 0);
}
// Folders shown at the top of a folder (its subfolders) or a library tab (its folders)
function folderStrip() {
  if (st.q || st.star || st.todo || st.pat) return '';
  const subs = st.folder ? kids(st.folder) : TYPES[st.view] ? kids('').filter((f) => f.tab === st.view) : null;
  if (!subs || !subs.length) return '';
  return `<div class="fstrip"><div class="fcards">${subs.map(folderCard).join('')}</div></div>`;
}
function topTags(list, n) {
  const c = {};
  list.forEach((i) => (i.tags || []).forEach((t) => (c[t] = (c[t] || 0) + 1)));
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]);
}
function shotTile(it) {
  const m = (it.media || [])[0], src = m && safeSrc(m.url);
  if (!src) return '';
  const tags = it.tags || [];
  return `<figure class="shot ${sel.has(it.id) ? 'picked' : ''}" data-id="${esc(it.id)}" draggable="true" tabindex="0">
  ${m.kind === 'video' ? `<video src="${src}" ${safeSrc(m.poster) ? `poster="${safeSrc(m.poster)}"` : ''} muted loop playsinline preload="metadata"></video>` : `<img src="${src}" alt="${esc(it.title || '')}" loading="lazy">`}
  ${it.state === 'filing' ? '<span class="tagging">Tagging…</span>' : ''}
  ${it.star ? '<span class="shot-star">★</span>' : ''}
  <div class="acts">
    <button data-a="pick" title="Select" aria-label="Select">${I('box')}</button>
    <button data-a="star" class="${it.star ? 'on' : ''}" title="Review / Try out" aria-label="Review / Try out">${I('star')}</button>
    <button data-a="del" title="Delete" aria-label="Delete">${I('trash')}</button>
  </div>
  ${it.title || tags.length ? `<figcaption>${it.title ? `<b>${esc(it.title)}</b>` : ''}${tags.length ? `<span>${tags.slice(0, 5).map(esc).join(' · ')}</span>` : ''}</figcaption>` : ''}
</figure>`;
}
function renderShots() {
  const list = visible();
  const bar = `<div class="shotbar" id="shotbar">${I('shots')}<span>Paste (⌘V) or drop screenshots anywhere on this page. Each one is saved${cfg.ai ? ' and tagged by Claude' : ''}. <label>Browse<input type="file" id="shotFiles" multiple accept="image/*,video/*" hidden></label></span>${cfg.ai ? '' : '<span class="hint">Add an Anthropic key to auto-tag them for search.</span>'}</div>`;
  const filtered = st.q || st.tag || st.disc || st.plat || st.status !== 'any';
  return bar + (list.length ? `<div class="masonry">${list.map(shotTile).join('')}</div>` : `<div class="empty"><b>None</b>${filtered ? '<span>Nothing matches these filters.</span>' : ''}</div>`);
}
async function saveShots(files) {
  if (!canEdit()) return viewOnly();
  const list = files.filter((f) => /^(image|video)\//.test(f.type));
  if (!list.length) return;
  if (st.view !== 'shots') go({ view: 'shots' });
  toast(list.length > 1 ? `Saving ${list.length} screenshots…` : 'Saving screenshot…');
  let n = 0;
  for (const f of list) {
    try { await createItem({ url: '', files: [f], body: '' }, { type: 'reference', folder: '', vetted: true, star: false, shot: true }); n++; }
    catch (e) { toast(e.message || 'Couldn’t save a screenshot'); }
  }
  if (n) toast(n > 1 ? `Saved ${n} screenshots` : 'Saved');
}
function renderBulk() {
  document.body.classList.toggle('selecting', sel.size > 0);
  $('#bulk').classList.toggle('on', sel.size > 0);
  $('#bulkN').textContent = `${sel.size} selected`;
}
function busyInDrawer() { const a = document.activeElement; return a && $('#drawer').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); }
function renderAll() { renderSide(); renderHead(); renderFacets(); renderGrid(); renderBulk(); if (openId && !busyInDrawer() && !editingBody) renderDetail(); }
function setHash() {
  const h = st.todo ? 'to-do' : st.star ? 'try-soon' : st.status === 'review' && st.view === 'all' ? 'to-review' : st.view === 'home' ? '' : st.view === 'shots' ? 'screenshots' : st.view;
  try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch {}
}
function readHash() {
  const h = location.hash.slice(1);
  Object.assign(st, { view: 'home', star: false, todo: false, status: 'any', folder: null, pat: null });
  if (h === 'to-review') { st.view = 'all'; st.status = 'review'; } else if (h === 'try-soon') { st.view = 'all'; st.star = true; } else if (h === 'to-do') { st.view = 'all'; st.todo = true; } else if (h === 'screenshots') st.view = 'shots'; else if (h === 'all' || TYPES[h]) st.view = h;
}

/* ---------- uploads ---------- */
const MAX = 4_400_000;
async function shrinkImage(file) {
  if (file.type === 'image/gif' || file.size <= 3_500_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.9, 0.78, 0.65]) {
      const b = await new Promise((r) => c.toBlob(r, 'image/webp', q));
      if (b && b.size <= MAX) return b;
    }
  } catch {}
  return file;
}
function frameOf(file) {
  return new Promise((res) => {
    const v = document.createElement('video'), url = URL.createObjectURL(file);
    let done = false;
    const fin = (b) => { if (done) return; done = true; URL.revokeObjectURL(url); res(b); };
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    v.onloadeddata = () => { try { v.currentTime = Math.min(1, (v.duration || 3) / 3); } catch { fin(null); } };
    v.onseeked = () => {
      try {
        const s = Math.min(1, 1280 / (v.videoWidth || 1280)), c = document.createElement('canvas');
        c.width = Math.round((v.videoWidth || 1280) * s); c.height = Math.round((v.videoHeight || 720) * s);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => fin(b), 'image/jpeg', 0.85);
      } catch { fin(null); }
    };
    v.onerror = () => fin(null);
    setTimeout(() => fin(null), 8000);
  });
}
async function upload(blob, name) {
  if (blob.size > MAX) throw { message: `${name} is over 4.4 MB. Trim it or export a smaller file` };
  const r = await api('/api/upload', { method: 'POST', raw: blob, headers: { 'content-type': blob.type || 'application/octet-stream', 'x-filename': enc(name) } });
  return r.url;
}
async function uploadFiles(files) {
  const media = [];
  for (const f of files) {
    try {
      if (f.type.startsWith('video/')) {
        const frame = await frameOf(f);
        const url = await upload(f, f.name || 'recording');
        const poster = frame ? await upload(frame, (f.name || 'recording') + '-poster').catch(() => '') : '';
        media.push({ url, kind: 'video', ...(poster ? { poster } : {}), source: 'upload' });
      } else {
        const img = await shrinkImage(f);
        media.push({ url: await upload(img, f.name || 'image'), kind: 'image', source: 'upload' });
      }
    } catch (e) {
      toast(e.message || `Couldn’t upload ${f.name || 'a file'}`);
    }
  }
  return media;
}

/* ---------- create / delete / move ---------- */
async function createItem(g, opts) {
  const media = g.files.length ? await uploadFiles(g.files) : [];
  const type = opts.type !== 'auto' ? opts.type : media.length ? 'reference' : g.url ? 'resource' : g.body.length > 400 ? 'workflow' : 'idea';
  const r = await api('/api/items', { method: 'POST', body: {
    url: g.url, body: g.body, type, typeLocked: opts.type !== 'auto',
    ...(opts.title ? { title: opts.title, titleLocked: true } : {}),
    folder: opts.folder === 'auto' ? '' : opts.folder, folderLocked: opts.folder !== 'auto',
    status: opts.vetted ? 'vetted' : 'review', star: opts.star, todo: !!opts.todo, shot: !!opts.shot, media,
  } });
  setItem(r.item);
  renderAll();
  if (r.item.preview === 'pending') enqueue('preview', r.item.id);
  if (r.item.state === 'filing') enqueue('enrich', r.item.id);
  return r.item;
}
// A small "are you sure" dialog; resolves true when confirmed
function ask(title, body, ok = 'Delete') {
  return new Promise((resolve) => {
    const box = $('#askBox');
    $('#askH').textContent = title; $('#askP').textContent = body;
    box.querySelector('[data-ask="yes"]').textContent = ok;
    box.hidden = false;
    setTimeout(() => box.querySelector('[data-ask="no"]').focus(), 0);
    const done = (v) => { box.onclick = null; document.removeEventListener('keydown', key, true); fadeOut(box, () => { box.hidden = true; }); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); } };
    document.addEventListener('keydown', key, true);
    box.onclick = (e) => { const b = e.target.closest('[data-ask]'); if (b) done(b.dataset.ask === 'yes'); else if (e.target === box) done(false); };
  });
}
const askDelete = (list) => ask(list.length > 1 ? `Delete ${list.length} items?` : 'Delete this item?', list.length > 1 ? 'They’ll be removed from your library. You can undo for a few seconds.' : `“${(list[0] && list[0].title) || 'Untitled'}” will be removed from your library. You can undo for a few seconds.`);
// Deleting hides items straight away and gives you 6 seconds to Undo before it's for good
let pendingDel = null;
function commitDeletes() {
  if (!pendingDel) return;
  const p = pendingDel;
  pendingDel = null;
  clearTimeout(p.timer);
  for (const it of p.items) api(`/api/item?id=${enc(it.id)}`, { method: 'DELETE' }).catch((e) => { items.push(it); renderAll(); toast(e.message || 'Couldn’t delete that'); });
}
function deleteItems(ids) {
  if (!canEdit()) return viewOnly();
  commitDeletes();
  const gone = items.filter((i) => ids.includes(i.id));
  if (!gone.length) return;
  if (ids.includes(openId)) closeDetail();
  items = items.filter((i) => !ids.includes(i.id));
  ids.forEach((id) => sel.delete(id));
  renderAll();
  pendingDel = { items: gone, timer: setTimeout(commitDeletes, 6000) };
  toast(gone.length > 1 ? `Deleted ${gone.length} items` : 'Deleted', {
    action: 'Undo',
    onAction: () => { if (!pendingDel) return; clearTimeout(pendingDel.timer); items.push(...pendingDel.items); pendingDel = null; renderAll(); toast('Restored'); },
  });
}
// Leaving the page finishes any delete that's still waiting on Undo
addEventListener('pagehide', () => {
  if (!pendingDel) return;
  for (const it of pendingDel.items) fetch(`/api/item?id=${enc(it.id)}`, { method: 'DELETE', credentials: 'same-origin', keepalive: true, headers: editKey() ? { 'x-edit-key': editKey() } : {} });
  pendingDel = null;
});
function moveItems(ids, folder) {
  for (const id of ids) save(id, { folder, also: [], folderLocked: true });
  const f = fById(folder);
  toast(`Moved ${ids.length > 1 ? ids.length + ' items ' : ''}to ${f ? f.name : 'no folder'}`);
}

// Add to another folder without leaving the current one(s)
function addToFolder(ids, fid) {
  for (const id of ids) {
    const it = byId(id);
    if (!it || inFolders(it).includes(fid)) continue;
    if (!it.folder) save(id, { folder: fid, folderLocked: true });
    else save(id, { also: [...(it.also || []), fid], folderLocked: true });
  }
  const f = fById(fid);
  toast(`Also added to ${f ? f.name : 'folder'}`);
}
function removeFromFolder(id, fid) {
  const it = byId(id);
  if (!it) return;
  const also = (it.also || []).filter((x) => x !== fid);
  if (it.folder === fid) save(id, { folder: also[0] || '', also: also.slice(1), folderLocked: true });
  else save(id, { also });
  const f = fById(fid);
  toast(`Removed from ${f ? f.name : 'folder'}`);
}
// Dropped or pasted images save straight away as "Untitled" items, wherever you are: the folder
// you're in (or dropped on), the type tab you're on, and To Do / Review if that's the tab.
async function saveDropped(files, target = {}) {
  if (!canEdit()) return viewOnly();
  const media = files.filter((f) => /^(image|video)\//.test(f.type));
  if (!media.length) return toast('Only images and videos can be dropped in');
  const folder = target.folder !== undefined ? target.folder : st.folder || '';
  const type = TYPES[st.view] ? st.view : 'reference';
  toast(media.length > 1 ? `Saving ${media.length} images…` : 'Saving image…');
  let n = 0;
  for (const f of media) {
    try { await createItem({ url: '', files: [f], body: '' }, { type, folder, vetted: false, star: target.star ?? st.star, todo: target.todo ?? st.todo, title: '' }); n++; }
    catch (e) { toast(e.message || 'Couldn’t save that image'); }
  }
  const fname = fById(folder) ? fById(folder).name : target.todo ? 'To Do' : target.star ? 'Review / Try out' : '';
  if (n) toast(`Saved ${n > 1 ? n + ' images' : 'as Untitled'}${fname ? ' in ' + fname : ''}. Rename it any time`);
}
/* One "Move to" menu for cards, the item panel and selections: every folder (indented
   under its parent), a quick search, and one click to move. */
function openMoveMenu(anchor, ids, after) {
  closeMoveMenu();
  // Folder rows, nested: a library tab's folders sit under that tab, the rest under Folders
  const frows = (list, d, pre) => list.flatMap((f) => d > 9 ? [] : [{ id: f.id, name: f.name, d, path: (pre + ' / ' + fchain(f.id).map((x) => x.name).join(' / ')).toLowerCase() }, ...frows(kids(f.id), d + 1, pre)]);
  const tabRows = (t) => frows(kids('').filter((f) => f.tab === t), 1, TYPES[t]);
  const rows = frows(kids('').filter((f) => !f.tab), 0, 'folders');
  const m = document.createElement('div');
  m.className = 'move-menu';
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-label', 'Where this lives');
  let changed = false;
  // Checked = it's in there. Several items: a dash means some of them are.
  const state = (test) => { const its = ids.map(byId).filter(Boolean), n = its.filter(test).length; return n === 0 ? 'off' : n === its.length ? 'on' : 'some'; };
  const box = (st) => `<span class="cb ${st}" aria-hidden="true">${st === 'on' ? '✓' : st === 'some' ? '–' : ''}</span>`;
  function draw() {
    const its = ids.map(byId).filter(Boolean), q = (m.querySelector('.move-q') || {}).value || '';
    const foldRow = (r) => { const st = state((x) => inFolders(x).includes(r.id)); return `<div class="move-row" data-path="${esc(r.path)}" style="--d:${r.d}"><button type="button" class="move-i" role="checkbox" aria-checked="${st === 'on' ? 'true' : st === 'some' ? 'mixed' : 'false'}" data-mfold="${esc(r.id)}">${box(st)}${I('folder')}<span>${esc(r.name)}</span></button></div>`; };
    const types = Object.keys(TYPES).map((t) => { const st = state((x) => inTab(x, t)); return `<div class="move-row" data-path="${esc(TYPES[t].toLowerCase())}"><button type="button" class="move-i" role="checkbox" aria-checked="${st === 'on' ? 'true' : st === 'some' ? 'mixed' : 'false'}" data-mtype="${t}">${box(st)}${I(TICON[t])}<span>${esc(TYPES[t])}</span></button></div>${tabRows(t).map(foldRow).join('')}`; }).join('');
    const flags = [['todo', 'To Do', 'todo'], ['star', 'Review / Try out', 'star']].map(([k, l, ic]) => { const st = state((x) => x[k]); return `<div class="move-row" data-path="${esc(l.toLowerCase())}"><button type="button" class="move-i" role="checkbox" aria-checked="${st === 'on' ? 'true' : st === 'some' ? 'mixed' : 'false'}" data-mflag="${k}">${box(st)}${I(ic)}<span>${l}</span></button></div>`; }).join('');
    const fold = rows.map(foldRow).join('');
    m.innerHTML = `<div class="move-top"><div class="move-h">${ids.length > 1 ? ids.length + ' items' : 'This item'} lives in</div><button type="button" class="btn primary move-done" data-mdone>Done</button></div><input class="field move-q" placeholder="Search tabs and folders" aria-label="Search tabs and folders" value="${esc(q)}"><div class="move-list"><div class="move-sec">Library</div>${types}${flags}<div class="move-sec">Folders</div>${fold || '<p class="move-tip">No folders yet.</p>'}</div>`;
    filter();
  }
  function filter() {
    const q = m.querySelector('.move-q'), t = q.value.trim().toLowerCase();
    m.querySelectorAll('.move-row[data-path]').forEach((b) => { b.hidden = t && !b.dataset.path.includes(t); });
  }
  draw();
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(), w = Math.min(300, innerWidth - 16);
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  const h = Math.min(m.offsetHeight, innerHeight - 16);
  m.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - 6 - h) : r.bottom + 6) + 'px';
  const done = () => { closeMoveMenu(); if (changed) { toast(ids.length > 1 ? `Updated ${ids.length} items` : 'Updated where it lives'); if (after) after(); } };
  m.addEventListener('input', (e) => { if (e.target.classList.contains('move-q')) filter(); });
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && e.target.classList.contains('move-q'))) { e.preventDefault(); e.stopPropagation(); done(); } });
  m.addEventListener('click', (e) => {
    if (e.target.closest('[data-mdone]')) return done();
    const t = e.target.closest('[data-mtype]'), f = e.target.closest('[data-mflag]'), fo = e.target.closest('[data-mfold]');
    if (!t && !f && !fo) return;
    const its = ids.map(byId).filter(Boolean);
    if (t) {
      const k = t.dataset.mtype, add = state((x) => inTab(x, k)) !== 'on';
      for (const x of its) {
        const cur = tabsOf(x), next = add ? (cur.includes(k) ? cur : [...cur, k]) : cur.filter((y) => y !== k);
        // Its kind (icon, layout) follows a tab it's in; with no tabs it keeps its kind
        save(x.id, { tabs: next, typeLocked: true, ...(next.length && !next.includes(x.type) ? { type: next[0] } : {}) });
      }
    }
    if (f) { const k = f.dataset.mflag, on = state((x) => x[k]) !== 'on'; its.forEach((x) => save(x.id, { [k]: on })); }
    if (fo) {
      const id = fo.dataset.mfold, add = state((x) => inFolders(x).includes(id)) !== 'on';
      for (const x of its) {
        const cur = inFolders(x);
        const next = add ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((y) => y !== id);
        save(x.id, { folder: next[0] || '', also: next.slice(1), folderLocked: true });
      }
    }
    changed = true;
    const keep = m.querySelector('.move-list').scrollTop;
    draw();
    m.querySelector('.move-list').scrollTop = keep;
  });
  m._done = done;
  setTimeout(() => m.querySelector('.move-q').focus({ preventScroll: true }), 0);
}
function closeMoveMenu() { document.querySelectorAll('.move-menu').forEach((m) => m.remove()); }
document.addEventListener('mousedown', (e) => { if (!(e.target.closest && e.target.closest('.move-menu, [data-a="move"], [data-d="move"], [data-b="move"], [data-addhome]'))) { const m = document.querySelector('.move-menu'); if (m && m._done) m._done(); else closeMoveMenu(); } }, true);
document.addEventListener('keydown', (e) => { const m = document.querySelector('.move-menu'); if (e.key === 'Escape' && m) { e.stopImmediatePropagation(); if (m._done) m._done(); else closeMoveMenu(); } }, true);

/* ---------- folders ---------- */
async function addFolder(name, parent, tab = '') {
  if (String(parent || '').startsWith('tab:')) { tab = parent.slice(4); parent = ''; }
  try { const r = await api('/api/folders', { method: 'POST', body: { name, parent: parent || '', tab } }); folders.push(r.folder); renderAll(); return r.folder; }
  catch (e) { toast(e.message); }
}
async function renameFolder(id, name) {
  const f = fById(id);
  if (f) f.name = name;
  renderAll();
  try { await api(`/api/folders?id=${enc(id)}`, { method: 'PATCH', body: { name } }); } catch (e) { toast(e.message); }
}
async function deleteFolder(id) {
  const f = fById(id);
  try { await api(`/api/folders?id=${enc(id)}`, { method: 'DELETE' }); } catch (e) { toast(e.message); return; }
  if (st.folder === id) st.folder = null;
  await refresh();
  toast(`Deleted “${f ? f.name : 'folder'}”. Its items moved up a level`);
}
function openPop(html, anchor) {
  const p = $('#pop');
  p.innerHTML = html;
  p.classList.add('open');
  const r = anchor.getBoundingClientRect(), w = Math.max(p.offsetWidth, 180);
  p.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  const top = r.bottom + 6;
  p.style.top = (top + p.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - p.offsetHeight - 6) : top) + 'px';
}
// The ··· menu for a folder. popCtx says where it was opened, so Rename edits the name in place there
let popCtx = { from: 'side' };
function folderPop(f) {
  const id = esc(f.id), sib = kids(f.parent || ''), at = sib.findIndex((x) => x.id === f.id), pinned = currentPins().includes('f:' + f.id);
  return `<button data-fp="rename" data-id="${id}">Rename</button><button data-fp="sub" data-id="${id}">New subfolder</button><button data-fp="pin" data-id="${id}">${pinned ? 'Remove from Home' : 'Pin to Home'}</button>${at > 0 ? `<button data-fp="up" data-id="${id}">Move up</button>` : ''}${at > -1 && at < sib.length - 1 ? `<button data-fp="down" data-id="${id}">Move down</button>` : ''}${f.parent ? `<button data-fp="top" data-id="${id}">Move to top level</button>` : ''}<button data-fp="del" data-id="${id}" class="danger">Delete folder</button>`;
}
// Rename a folder right where its name is shown: a card's title or the page title
function renameInPlace(id, el) {
  const f = fById(id);
  if (!f || !el) return;
  const inp = document.createElement('input');
  inp.className = 'field fren-in'; inp.value = f.name; inp.setAttribute('aria-label', 'Folder name'); inp.maxLength = 60;
  el.replaceWith(inp);
  inp.focus(); inp.select();
  let done = false;
  const finish = (ok) => { if (done) return; done = true; const name = inp.value.trim(); inp.replaceWith(el); if (ok && name && name !== f.name) { renameFolder(id, name); toast('Renamed'); } else renderAll(); };
  inp.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); finish(true); } if (ev.key === 'Escape') { ev.preventDefault(); finish(false); } });
  inp.addEventListener('blur', () => finish(true));
  inp.addEventListener('click', (ev) => ev.stopPropagation());
}
const closePop = () => { $('#pop').classList.remove('open'); $('#pop').innerHTML = ''; };

/* ---------- quick add ---------- */
function renderThumbs() { $('#thumbs').innerHTML = staged.map((s, i) => `<div class="th">${s.file.type.startsWith('video/') ? `<video src="${s.url}" muted></video>` : `<img src="${s.url}" alt="">`}<button data-rm="${i}" aria-label="Remove">×</button></div>`).join(''); }
function addStaged(files) { for (const f of files) if (/^(image|video)\//.test(f.type)) staged.push({ file: f, url: URL.createObjectURL(f) }); renderThumbs(); }
/* Type and folder are one-click chips (no dropdowns). Every folder shows at
   once: each top-level folder starts a group, its sub-folders follow it. */
$('#aTextWrap').innerHTML = rteBar() + rteArea('aText', '', 'Add a note, or paste a whole doc');
rteEmpty($('#aText'));
const ADD_TYPES = [['auto', 'Auto'], ['reference', 'Reference'], ['resource', 'Resource'], ['person', 'Person'], ['idea', 'Idea'], ['workflow', 'Note']];
const addPick = { type: 'auto', folder: '' };
const pickBtn = (attr, val, label, on) => `<button type="button" class="chip pick ${on ? 'on' : ''}" ${attr}="${esc(val)}" role="radio" aria-checked="${on}">${esc(label)}</button>`;
function renderPicks() {
  // Notes (stored as type 'workflow') are long docs: give them a tall editor
  $('#aTextWrap').classList.toggle('tall', addPick.type === 'workflow' || addPick.type === 'person');
  $('#aTypes').innerHTML = ADD_TYPES.map(([v, l]) => pickBtn('data-pick-type', v, l, addPick.type === v)).join('');
  const lead = [...(cfg.ai ? [['auto', 'Auto']] : []), ['', 'None']];
  const all = (p, d = 0) => (d > 8 ? [] : kids(p).flatMap((f) => [f, ...all(f.id, d + 1)]));
  $('#aFolders').innerHTML = `<div class="picks">${lead.map(([v, l]) => pickBtn('data-pick-folder', v, l, addPick.folder === v)).join('')}</div>` +
    kids('').map((top) => `<div class="picks fgroup">${pickBtn('data-pick-folder', top.id, top.name, addPick.folder === top.id)}${all(top.id).map((f) => pickBtn('data-pick-folder', f.id, f.name, addPick.folder === f.id)).join('')}</div>`).join('');
}
// Quick add keeps a draft as you type (title, link, note, type, folder, switches), so
// closing the dialog or reloading the page never loses work. Attached files aren't kept.
const DRAFT_KEY = 'library.quickAddDraft';
const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch { return null; } };
function addHasContent() { return !!($('#aTitle').value.trim() || $('#aLinks').value.trim() || $('#aText').textContent.trim() || $('#aText').querySelector('hr') || staged.length); }
let draftT;
function saveDraft() {
  clearTimeout(draftT);
  draftT = setTimeout(() => {
    if (!$('#scrim').classList.contains('open')) return;
    const has = $('#aTitle').value.trim() || $('#aLinks').value.trim() || $('#aText').textContent.trim();
    try {
      if (!has) { localStorage.removeItem(DRAFT_KEY); $('#aDraftNote').textContent = ''; return; }
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: $('#aTitle').value, links: $('#aLinks').value, html: $('#aText').innerHTML, ls: $('#aText').dataset.ls || '', type: addPick.type, folder: addPick.folder, star: isTog('#aStar'), todo: isTog('#aTodo'), at: Date.now() }));
      $('#aDraftNote').textContent = 'Draft saved';
    } catch {}
  }, 300);
}
function clearDraft() { clearTimeout(draftT); try { localStorage.removeItem(DRAFT_KEY); } catch {} $('#aDraftNote').textContent = ''; }
function resetAdd() {
  $('#aTitle').value = ''; $('#aLinks').value = ''; $('#aText').innerHTML = ''; delete $('#aText').dataset.ls; rteEmpty($('#aText')); $('#aTextWrap').classList.remove('long'); addPick.type = TYPES[st.view] ? st.view : 'auto'; setTog('#aStar', st.star); setTog('#aTodo', st.todo); $('#aLinks').style.height = '';
  staged.forEach((s) => URL.revokeObjectURL(s.url)); staged = [];
  addPick.folder = st.folder || (cfg.ai ? 'auto' : '');
  $('#aDraftNote').textContent = '';
}
function openAdd(o = {}) {
  if (!canEdit()) return viewOnly();
  if (!$('#scrim').classList.contains('open')) {
    resetAdd();
    const d = readDraft();
    if (d) {
      $('#aTitle').value = d.title || ''; $('#aLinks').value = d.links || '';
      // The draft is our own markdown-rendered HTML; run it through the same cleaner as a paste
      $('#aText').innerHTML = d.html ? rteHtml(rteMd(new DOMParser().parseFromString(d.html, 'text/html').body)) : '';
      if (d.ls) $('#aText').dataset.ls = d.ls; else delete $('#aText').dataset.ls;
      rteEmpty($('#aText'));
      if (d.type) addPick.type = d.type;
      if (d.folder !== undefined && (d.folder === '' || d.folder === 'auto' || fById(d.folder))) addPick.folder = d.folder;
      setTog('#aStar', !!d.star); setTog('#aTodo', !!d.todo);
      $('#aDraftNote').innerHTML = 'Draft restored · <button type="button" class="link" id="aDraftClear">Clear</button>';
    }
    $('#aTextWrap').querySelectorAll('.rte-btn.on').forEach((b) => b.classList.remove('on'));
  }
  renderPicks();
  $('#aHint').textContent = cfg.ai ? 'Claude titles, tags and files it for you.' : 'Auto-filing is off until you add an Anthropic key.';
  if (o.links) $('#aLinks').value = ($('#aLinks').value ? $('#aLinks').value + '\n' : '') + o.links;
  if (o.files) addStaged(o.files); else renderThumbs();
  $('#scrim').classList.add('open');
  setTimeout(() => $('#aTitle').focus(), 0);
}
// Fade an overlay out before hiding it, so nothing vanishes instantly
function fadeOut(el, done) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  el.classList.add('closing');
  setTimeout(() => { el.classList.remove('closing'); done(); }, 150);
}
const closeAdd = () => {
  if (!$('#aConfirm').hidden) fadeOut($('#aConfirm'), () => { $('#aConfirm').hidden = true; });
  if ($('#scrim').classList.contains('open')) fadeOut($('#scrim'), () => $('#scrim').classList.remove('open'));
};
// Clicking outside, the X or Esc asks first when there's something unsaved
function requestCloseAdd() {
  if (!$('#aConfirm').hidden) return;
  if (!addHasContent()) { clearDraft(); return closeAdd(); }
  $('#aConfirm').hidden = false;
  setTimeout(() => $('#aConfirm [data-conf="keep"]').focus(), 0);
}
// Vetted / Review / Try out are on-off switches
const setTog = (sel, on) => $(sel).setAttribute('aria-checked', on ? 'true' : 'false');
const isTog = (sel) => $(sel).getAttribute('aria-checked') === 'true';
async function submitAdd() {
  const raw = $('#aLinks').value.trim(), links = raw.split(/\s+/).filter((s) => /^https?:\/\/\S+\.\S+/i.test(s));
  const text = rteMd($('#aText')), files = staged.map((s) => s.file), title = $('#aTitle').value.trim();
  // A typed title names a single item; with several links each keeps its own
  const opts = { type: addPick.type, folder: addPick.folder, vetted: false, star: isTog('#aStar'), todo: isTog('#aTodo'), title: links.length > 1 ? '' : title };
  if (raw && !links.length && !text && !files.length) return toast('That doesn’t look like a link');
  if (rteUploading($('#aText'))) return toast('One moment, an image is still uploading');
  if (!links.length && !files.length && !text && !title) return toast('Add a title, a link, a file or some text');
  clearDraft();
  closeAdd();
  if (links.length && !text && !files.length) return quickSaveWith(links, opts);
  if (!links.length && !text && !title && files.length) { staged = []; return saveShots(files); }
  const groups = [];
  if (links.length <= 1) groups.push({ url: links[0] || '', files, body: text });
  else {
    const shortNote = text.length < 300 ? text : '';
    links.forEach((u) => groups.push({ url: u, files: [], body: shortNote }));
    if (files.length || (text && !shortNote)) groups.push({ url: '', files, body: shortNote ? '' : text });
  }
  staged = [];
  toast(groups.length > 1 ? `Saving ${groups.length} items…` : 'Saving…');
  let n = 0;
  for (const g of groups) {
    try { await createItem(g, opts); n++; } catch (e) { toast(e.message || 'Couldn’t save that item'); }
  }
  if (n) toast(n > 1 ? `Saved ${n} items` : 'Saved');
}

/* ---------- dropping or pasting a link saves it straight away ---------- */
// Same page = same key. Figma links match by file, whatever frame they point at.
function urlKey(u) {
  try {
    const x = new URL(u);
    const fig = /(^|\.)figma\.com$/.test(x.hostname) && x.pathname.match(/^\/(?:proto|design|file|slides|deck|board|make)\/([^/]+)/);
    if (fig) return 'figma:' + fig[1];
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|ref$|fbclid$|gclid$)/.test(k)) x.searchParams.delete(k);
    return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search).toLowerCase();
  } catch { return u; }
}
const findDup = (u) => { const k = urlKey(u); return items.find((i) => i.url && urlKey(i.url) === k); };
const linksIn = (t) => [...new Set(String(t || '').split(/\s+/).filter((s) => /^https?:\/\/\S+\.\S+/i.test(s)))];
// Lands wherever you are: the open folder, Review / Try out, or Vetted
async function quickSave(links) {
  if (!canEdit()) return viewOnly();
  return quickSaveWith(links, { type: 'auto', folder: st.folder || (cfg.ai ? 'auto' : ''), vetted: st.status === 'vetted', star: st.star, todo: st.todo });
}
async function quickSaveWith(links, opts) {
  const fresh = links.filter((u) => !findDup(u));
  if (!fresh.length) { const d = findDup(links[0]); openDetail(d.id); return toast('Already in your library'); }
  toast(fresh.length > 1 ? `Saving ${fresh.length} links…` : 'Saving…');
  let last = null, n = 0;
  for (const u of fresh) {
    try { last = await createItem({ url: u, files: [], body: '' }, n ? { ...opts, title: '' } : opts); n++; } catch (e) { toast(e.message || 'Couldn’t save that link'); }
  }
  if (!n) return;
  const f = fById(last.folder);
  toast(`Saved${n > 1 ? ' ' + n + ' links' : ''}${f ? ' to ' + f.name : ''}${links.length > fresh.length ? ` · ${links.length - fresh.length} already saved` : ''}`);
  if (n === 1) openDetail(last.id);
}

/* ---------- detail drawer ---------- */
// {red}text{/red} → colored text (only the palette colors)
const colorize = (h) => h.replace(/\{(yellow|blue|red|purple|green)\}(.+?)\{\/\1\}/g, '<span class="tc-$1">$2</span>');
// Inline formatting: images, code, bold, links, colors (input is escaped first)
function mdInline(s) {
  return colorize(esc(s).replace(/!\[([^\]]*)\]\(((?:https:\/\/|\/)[^\s)]+)\)(?:\{width=(\d{2,4})\})?/g, (m, alt, url, w) => `<img class="nimg" src="${url}" alt="${alt}"${w ? ` style="width:${w}px"` : ''} draggable="false" loading="lazy">`).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>'));
}
// A note's line spacing is saved as its first line: ::spacing 1.5
function spacingOf(src) { const m = String(src || '').match(/^::spacing (1|1\.15|1\.5|2)\s*(\n|$)/); return m ? m[1] : ''; }
function stripSpacing(src) { return String(src || '').replace(/^::spacing [\d.]+\s*(\n|$)/, ''); }
function md(src) {
  src = stripSpacing(src);
  const inl = mdInline;
  let out = '', code = false, buf = [];
  const stack = []; // open lists, innermost last: { type, level }
  const closeAll = () => { while (stack.length) out += `</li></${stack.pop().type}>`; };
  const item = (type, lvl, html, cls = '') => {
    while (stack.length && stack[stack.length - 1].level > lvl) out += `</li></${stack.pop().type}>`;
    const top = stack[stack.length - 1];
    if (top && top.level === lvl && top.type === type) out += '</li>';
    else {
      if (top && top.level === lvl) { stack.pop(); out += `</li></${top.type}>`; }
      out += `<${type}>`; stack.push({ type, level: lvl });
    }
    out += `<li${cls}>${html}`;
  };
  for (const raw of String(src).split('\n')) {
    if (/^\s*```/.test(raw)) { if (code) { out += `<pre><code>${esc(buf.join('\n'))}</code></pre>`; buf = []; code = false; } else { closeAll(); code = true; } continue; }
    if (code) { buf.push(raw); continue; }
    const lead = raw.match(/^[ \t ]*/)[0], lvl = Math.min(6, (lead.match(/\t/g) || []).length + Math.floor(lead.replace(/\t/g, '').length / 2));
    const line = raw.slice(lead.length);
    let m;
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { closeAll(); out += '<hr>'; }
    else if ((m = line.match(/^(#{1,3})\s+(.*)/))) { closeAll(); out += `<h${m[1].length + 1}>${inl(m[2])}</h${m[1].length + 1}>`; }
    else if ((m = line.match(/^[-*•]\s+\[([ xX])\]\s+(.*)/))) item('ul', lvl, `<input type="checkbox" disabled ${m[1].trim() ? 'checked' : ''}>${inl(m[2])}`, ' class="task"');
    else if ((m = line.match(/^[-*•◦▪]\s+(.*)/))) item('ul', lvl, inl(m[1]));
    else if ((m = line.match(/^\d+[.)]\s+(.*)/))) item('ol', lvl, inl(m[1]));
    else if (!line.trim()) closeAll();
    else { closeAll(); out += `<p${lvl ? ` data-indent="${lvl}"` : ''}>${inl(line)}</p>`; }
  }
  if (code) out += `<pre><code>${esc(buf.join('\n'))}</code></pre>`;
  closeAll();
  return out;
}
/* ---------- note editor: looks formatted as you type, saves as simple markdown ----------
   Headings (three sizes), plain text, bold, bulleted and numbered lists and dividers.
   Markdown shortcuts work too: "# ", "## ", "### ", "- ", "1. " and "--- " at the start of a line. */
function rteBar() {
  const b = (cmd, label, tip) => `<button type="button" class="rte-btn" data-rte="${cmd}" title="${tip}" aria-label="${tip}">${label}</button>`;
  return `<div class="rte-bar" role="toolbar" aria-label="Formatting">${b('h2', 'H1', 'Big heading')}${b('h3', 'H2', 'Heading')}${b('h4', 'H3', 'Small heading')}${b('p', 'Body', 'Body text')}<span class="rte-sep"></span>${b('bold', '<b>B</b>', 'Bold (⌘B)')}${b('color', '<span class="rte-a">A</span>', 'Text color')}${b('spacing', '<span class="rte-ls">↕</span>', 'Line spacing')}${b('ul', I('list'), 'Bulleted list')}${b('ol', '<span class="rte-num">1.</span>', 'Numbered list')}${b('hr', I('hr'), 'Divider')}<span class="rte-sep"></span>${b('outdent', I('outdent'), 'Decrease indent (⇧Tab)')}${b('indent', I('indent'), 'Increase indent (Tab)')}${b('link', I('link'), 'Insert link (⌘K)')}</div>`;
}
function rteArea(id, mdText, placeholder) {
  const ls = spacingOf(mdText);
  return `<div class="rte-area" id="${id}" contenteditable="true" role="textbox" aria-multiline="true" spellcheck="true"${ls ? ` data-ls="${ls}"` : ''} data-placeholder="${esc(placeholder)}">${mdText ? rteHtml(mdText) : ''}</div>`;
}
function rteEmpty(area) { area.classList.toggle('is-empty', !area.textContent.trim() && !area.querySelector('hr,li,img')); }
function rteState(area) {
  const bar = area.parentElement && area.parentElement.querySelector('.rte-bar');
  if (!bar) return;
  const block = String(document.queryCommandValue('formatBlock') || '').toLowerCase();
  const on = { bold: !/^h[2-4]$/.test(block) && document.queryCommandState('bold'), ul: document.queryCommandState('insertUnorderedList'), ol: document.queryCommandState('insertOrderedList'), h2: block === 'h2', h3: block === 'h3', h4: block === 'h4' };
  bar.querySelectorAll('[data-rte]').forEach((b) => b.classList.toggle('on', !!on[b.dataset.rte]));
}
// Text colors, bright enough to stand out on the dark background
const TC = { yellow: '#ffd25e', blue: '#6cb6ff', red: '#ff7b72', purple: '#c792ff', green: '#8fe36a' };
const TC_RGB = Object.fromEntries(Object.entries(TC).map(([k, h]) => [k, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',')]));
function colorName(el) {
  if (!el || el.nodeType !== 1) return '';
  const cls = [...el.classList].find((c) => c.startsWith('tc-'));
  if (cls && TC[cls.slice(3)]) return cls.slice(3);
  const raw = el.style.color || el.getAttribute('color') || '';
  if (!raw) return '';
  if (raw.startsWith('#')) return Object.keys(TC).find((k) => TC[k] === raw.toLowerCase()) || '';
  const m = raw.match(/(\d+),\s*(\d+),\s*(\d+)/);
  return m ? Object.keys(TC_RGB).find((k) => TC_RGB[k] === `${m[1]},${m[2]},${m[3]}`) || '' : '';
}
function rteColorMenu(area, btn) {
  const bar = btn.closest('.rte-bar');
  let menu = bar.querySelector('.rte-colors');
  if (menu) { menu.remove(); return; }
  menu = document.createElement('div');
  menu.className = 'rte-colors';
  menu.innerHTML = `<button type="button" data-tc="" title="Default"><span class="sw sw-default">A</span>Default</button>${Object.keys(TC).map((k) => `<button type="button" data-tc="${k}" title="${k[0].toUpperCase() + k.slice(1)}"><span class="sw" style="color:${TC[k]}">A</span>${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}`;
  bar.appendChild(menu);
  menu.style.left = btn.offsetLeft + 'px';
}
// Link: select text, then the link button (or ⌘K), paste a link, Enter. On an existing link it
// edits or removes it. With nothing selected, the link itself goes in as the text.
function rteLinkMenu(area, btn) {
  const bar = btn.closest('.rte-bar');
  const old = bar.querySelector('.rte-linkbox');
  if (old) { old.remove(); return; }
  const sl = getSelection();
  const range = sl.rangeCount && area.contains(sl.getRangeAt(0).commonAncestorContainer) ? sl.getRangeAt(0).cloneRange() : null;
  const at = range && (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement);
  const link = at && at.closest('a[href]');
  const box = document.createElement('div');
  box.className = 'rte-linkbox';
  box.innerHTML = `<input type="url" class="field" placeholder="Paste a link" value="${esc(link ? link.getAttribute('href') : '')}" aria-label="Link"><button type="button" class="btn primary" data-lk="apply">Apply</button>${link ? '<button type="button" class="btn" data-lk="remove">Remove</button>' : ''}`;
  bar.appendChild(box);
  box.style.left = Math.max(0, Math.min(btn.offsetLeft - 120, bar.clientWidth - 360)) + 'px';
  const input = box.querySelector('input');
  input.focus(); input.select();
  const restore = () => { area.focus(); if (range) { const s = getSelection(); s.removeAllRanges(); s.addRange(range); } };
  const done = () => { box.remove(); area.dataset.dirty = '1'; area.dispatchEvent(new Event('input', { bubbles: true })); rteState(area); };
  const apply = () => {
    let url = input.value.trim();
    if (!url) { box.remove(); restore(); return; }
    if (!/^[a-z]+:\/\//i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
    url = url.replace(/^http:\/\//i, 'https://');
    restore();
    if (link) link.setAttribute('href', url);
    else if (!range || range.collapsed) document.execCommand('insertHTML', false, `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>&nbsp;`);
    else document.execCommand('createLink', false, url);
    area.querySelectorAll('a[href]').forEach((x) => { x.target = '_blank'; x.rel = 'noopener'; });
    done();
  };
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); apply(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); box.remove(); restore(); }
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lk]');
    if (!b) return;
    if (b.dataset.lk === 'apply') apply();
    else { restore(); const r = document.createRange(); r.selectNodeContents(link); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('unlink'); done(); }
  });
}
function rteColor(area, name) {
  area.focus();
  document.execCommand('styleWithCSS', false, true);
  document.execCommand('foreColor', false, name ? TC[name] : '#e4e4e4');
  document.execCommand('styleWithCSS', false, false);
  area.dataset.dirty = '1';
  area.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('mousedown', (e) => {
  const sw = e.target.closest && e.target.closest('.rte-colors [data-tc]');
  if (sw) { e.preventDefault(); const area = sw.closest('.rte').querySelector('.rte-area'); rteColor(area, sw.dataset.tc); sw.closest('.rte-colors').remove(); return; }
  if (!(e.target.closest && e.target.closest('.rte-colors, [data-rte="color"]'))) document.querySelectorAll('.rte-colors').forEach((m) => m.remove());
  if (!(e.target.closest && e.target.closest('.rte-linkbox, [data-rte="link"]'))) document.querySelectorAll('.rte-linkbox').forEach((m) => m.remove());
}, true);
// Heading / Body: swap the line's tag ourselves (the browser's formatBlock is unreliable
// on some structures). Keeps the text, colors, indent and the cursor where it was.
function rteBlockOf(area, n) {
  const el = n && (n.nodeType === 1 ? n : n.parentElement);
  const b = el && el.closest('h2,h3,h4,p,div');
  return b && b !== area && area.contains(b) && !b.classList.contains('rte-area') ? b : null;
}
function rteSetBlock(area, tag) {
  const s = getSelection();
  if (!s.rangeCount) return;
  const r = s.getRangeAt(0), first = rteBlockOf(area, r.startContainer), last = rteBlockOf(area, r.endContainer);
  if (!first) { document.execCommand('formatBlock', false, tag); return; }
  const blocks = [first];
  if (last && last !== first) { let n = first.nextElementSibling; while (n) { if (/^(H2|H3|H4|P|DIV)$/.test(n.tagName)) blocks.push(n); if (n === last || n.contains(last)) break; n = n.nextElementSibling; } }
  const sc = r.startContainer, so = r.startOffset, ec = r.endContainer, eo = r.endOffset, swapped = new Map();
  for (const b of blocks) {
    if (b.tagName.toLowerCase() === tag) continue;
    const nb = document.createElement(tag);
    for (const a of b.attributes) nb.setAttribute(a.name, a.value);
    while (b.firstChild) nb.appendChild(b.firstChild);
    b.replaceWith(nb);
    swapped.set(b, nb);
  }
  try {
    const nr = document.createRange();
    nr.setStart(swapped.get(sc) || sc, so); nr.setEnd(swapped.get(ec) || ec, eo);
    s.removeAllRanges(); s.addRange(nr);
  } catch {
    const nb = swapped.get(first) || first, nr = document.createRange();
    nr.selectNodeContents(nb); nr.collapse(false); s.removeAllRanges(); s.addRange(nr);
  }
}
// Line spacing for the whole note: Single, 1.15 (default), 1.5, Double
function rteSpacingMenu(area, btn) {
  const bar = btn.closest('.rte-bar');
  let menu = bar.querySelector('.rte-spacing');
  if (menu) { menu.remove(); return; }
  document.querySelectorAll('.rte-colors').forEach((m) => m.remove());
  const cur = area.dataset.ls || '1.15';
  menu = document.createElement('div');
  menu.className = 'rte-colors rte-spacing';
  menu.innerHTML = [['1', 'Single'], ['1.15', '1.15 (default)'], ['1.5', '1.5'], ['2', 'Double']].map(([v, l]) => `<button type="button" data-ls="${v}" class="${v === cur ? 'on' : ''}"><span class="sw">${v === cur ? '✓' : ''}</span>${l}</button>`).join('');
  bar.appendChild(menu);
  menu.style.left = btn.offsetLeft + 'px';
}
document.addEventListener('mousedown', (e) => {
  const o = e.target.closest && e.target.closest('.rte-spacing [data-ls]');
  if (o) {
    e.preventDefault();
    const area = o.closest('.rte').querySelector('.rte-area');
    if (o.dataset.ls === '1.15') delete area.dataset.ls; else area.dataset.ls = o.dataset.ls;
    o.closest('.rte-spacing').remove();
    area.dataset.dirty = '1'; area.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  if (!(e.target.closest && e.target.closest('.rte-spacing, [data-rte="spacing"]'))) document.querySelectorAll('.rte-spacing').forEach((m) => m.remove());
}, true);
function rteRun(area, cmd) {
  if (cmd === 'spacing') return rteSpacingMenu(area, area.closest('.rte').querySelector('[data-rte="spacing"]'));
  if (cmd === 'color') return rteColorMenu(area, area.closest('.rte').querySelector('[data-rte="color"]'));
  if (cmd === 'link') return rteLinkMenu(area, area.closest('.rte').querySelector('[data-rte="link"]'));
  area.focus();
  if (cmd === 'indent' || cmd === 'outdent') { rteIndentBy(area, cmd === 'outdent'); rteState(area); return; }
  if (cmd === 'bold') document.execCommand('bold');
  else if (cmd === 'ul') document.execCommand('insertUnorderedList');
  else if (cmd === 'ol') document.execCommand('insertOrderedList');
  else if (cmd === 'hr') document.execCommand('insertHTML', false, '<hr><p><br></p>');
  else {
    // A heading button on a heading of that size turns it back into body text
    const b = rteBlockOf(area, getSelection().anchorNode);
    const cur = b ? b.tagName.toLowerCase() : String(document.queryCommandValue('formatBlock') || '').toLowerCase();
    rteSetBlock(area, cur === cmd ? 'p' : cmd);
  }
  area.dataset.dirty = '1';
  rteEmpty(area); rteState(area);
}
// Turns the editor's (or a pasted doc's) HTML into the markdown the library stores.
// Every line stays its own line, and indentation (Tab, nested lists) is kept as 2 spaces a level.
function rteMd(root, pasted = false) {
  const BLOCK = /^(P|DIV|H[1-6]|UL|OL|LI|HR|PRE|BLOCKQUOTE|SECTION|ARTICLE|HEADER|FOOTER|MAIN|TABLE|TBODY|THEAD|TR)$/;
  const heads = pasted ? { H1: '#', H2: '##', H3: '###' } : { H1: '#', H2: '#', H3: '##', H4: '###' };
  const out = [];
  const pad = (n) => '  '.repeat(Math.max(0, Math.min(6, n)));
  // Indent of a block: our data-indent, or a pasted doc's left margin / padding
  const indentOf = (el) => {
    if (!el || el.nodeType !== 1) return 0;
    if (el.dataset && el.dataset.indent) return +el.dataset.indent || 0;
    const px = (v) => (/em$/.test(v) ? parseFloat(v) * 16 : parseFloat(v) || 0);
    return Math.round((px(el.style.marginLeft) + px(el.style.paddingLeft) + px(el.style.textIndent)) / 24);
  };
  // Inline text; <br> and nested blocks become line breaks
  const inline = (n) => [...n.childNodes].map((c) => {
    if (c.nodeType === 3) return c.textContent.replace(/ /g, ' ').replace(/[ \t]*\n[ \t]*/g, ' ');
    if (c.nodeType !== 1) return '';
    const t = c.tagName;
    if (t === 'BR') return '\n';
    if (t === 'UL' || t === 'OL' || t === 'INPUT' || t === 'STYLE' || t === 'SCRIPT' || (c.dataset && c.dataset.ui)) return '';
    if (t === 'IMG') {
      const src = c.getAttribute('src') || '';
      if (!/^(https:\/\/|\/)/.test(src)) return '';
      const w = parseInt(c.style.width, 10) || 0;
      return `![${(c.getAttribute('alt') || '').replace(/[\[\]\n]/g, '')}](${src})${w ? `{width=${w}}` : ''}`;
    }
    const inner = inline(c);
    if (BLOCK.test(t)) return '\n' + inner + '\n';
    const col = (t === 'SPAN' || t === 'FONT') ? colorName(c) : '';
    if (col && inner.trim() && !/\n/.test(inner)) { const m = inner.match(/^(\s*)(.*?)(\s*)$/s); const core = (t === 'SPAN' && (parseInt(c.style.fontWeight, 10) >= 600)) ? `**${m[2]}**` : m[2]; return `${m[1]}{${col}}${core}{/${col}}${m[3]}`; }
    const bold = t === 'B' || t === 'STRONG' || ((t === 'SPAN' || t === 'A') && (parseInt(c.style.fontWeight, 10) >= 600 || c.style.fontWeight === 'bold'));
    if (bold && inner.trim() && !/\*\*/.test(inner) && !/\n/.test(inner)) { const m = inner.match(/^(\s*)(.*?)(\s*)$/s); return `${m[1]}**${m[2]}**${m[3]}`; }
    if (t === 'A' && /^https:\/\//.test(c.getAttribute('href') || '') && inner.trim()) return `[${inner.trim()}](${c.getAttribute('href')})`;
    if (t === 'CODE') return '`' + inner + '`';
    return inner;
  }).join('');
  // Split into lines; leading spaces in the text itself also count as indent
  const lines = (s, base = 0) => s.split('\n').filter((l) => l.trim()).map((l) => {
    const lead = l.match(/^[ \t]*/)[0].replace(/\t/g, '  ').length;
    return pad(base + Math.floor(lead / 2)) + l.trim().replace(/[ \t]{2,}/g, ' ');
  });
  const list = (el, level) => {
    let i = 0;
    for (const li of el.children) {
      if (li.tagName === 'UL' || li.tagName === 'OL') { list(li, level + 1); continue; } // Chrome nests indented lists here
      if (li.tagName !== 'LI') continue;
      i++;
      const box = li.querySelector(':scope > input[type=checkbox]');
      const pre = el.tagName === 'OL' ? `${i}. ` : box ? `- [${box.checked || box.hasAttribute('checked') ? 'x' : ' '}] ` : '- ';
      const text = inline(li).split('\n').map((x) => x.trim()).filter(Boolean).join(' ');
      out.push(pad(level) + pre + text);
      li.querySelectorAll(':scope > ul, :scope > ol').forEach((sub) => list(sub, level + 1));
    }
  };
  let buf = [];
  const flush = (base) => { if (!buf.length) return; const tmp = document.createElement('div'); buf.forEach((n) => tmp.appendChild(n.cloneNode(true))); out.push(...lines(inline(tmp), base)); buf = []; };
  const walk = (n, base = 0) => {
    for (const c of [...n.childNodes]) {
      if (c.nodeType === 3 || (c.nodeType === 1 && !BLOCK.test(c.tagName))) { buf.push(c); continue; }
      if (c.nodeType !== 1) continue;
      flush(base);
      const t = c.tagName, lvl = base + indentOf(c);
      if (/^H[1-6]$/.test(t)) {
        // Only the first line is the heading; anything after it stays as normal lines
        const [first, ...rest] = lines(inline(c));
        if (first) out.push(`${heads[t] || '###'} ${first.trim().replace(/^\*\*(.*)\*\*$/, '$1')}`);
        out.push(...rest.map((l) => pad(lvl) + l.trim()));
      }
      else if (t === 'UL' || t === 'OL') { list(c, lvl); out.push(''); }
      else if (t === 'HR') out.push('---');
      else if (t === 'PRE') out.push('```', c.textContent.replace(/\n$/, ''), '```');
      else if (t === 'BLOCKQUOTE') walk(c, lvl + 1);
      else if ([...c.children].some((k) => BLOCK.test(k.tagName))) walk(c, lvl);
      else { const l = lines(inline(c), lvl); out.push(...(l.length ? l : [''])); }
    }
    flush(base);
  };
  walk(root);
  const text = out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');
  const ls = !pasted && root.dataset && root.dataset.ls;
  return ls && ls !== '1.15' ? `::spacing ${ls}\n${text}` : text;
}
// "- " / "1. " / "# " / "--- " at the start of a line become a list, heading or divider
// Markdown-style shortcuts at the start of any line: "- " or "* " = bullet, "1. " = numbered,
// "# " / "## " / "### " = heading, "--- " = divider. Works after a line break too.
function rteShortcut(e, area) {
  if (e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey) return;
  const s = getSelection();
  if (!s.rangeCount || !s.isCollapsed || s.anchorNode.nodeType !== 3) return;
  const node = s.anchorNode, off = s.anchorOffset, before = node.textContent.slice(0, off);
  const cmd = { '-': 'ul', '*': 'ul', '•': 'ul', '1.': 'ol', '#': 'h2', '##': 'h3', '###': 'h4', '---': 'hr' }[before];
  if (!cmd) return;
  let blk = node.parentElement;
  if (!blk || !(blk === area || area.contains(blk)) || !(blk === area || /^(P|DIV|H2|H3|H4)$/.test(blk.tagName))) return;
  // The line has to start here: the block's start, or right after a line break
  let prev = node.previousSibling;
  while (prev && prev.nodeType === 3 && !prev.textContent.replace(/\u200b/g, '')) prev = prev.previousSibling;
  if (prev && prev.nodeName !== 'BR' && !(blk === area && /^(P|DIV|H2|H3|H4|UL|OL|HR|PRE)$/.test(prev.nodeName))) return;
  e.preventDefault();
  // A loose line right in the editor (e.g. just after ending a list): give it a paragraph first
  if (blk === area) {
    const p = document.createElement('p');
    node.before(p);
    for (let n = node; n && n.nodeName !== 'BR'; ) { const nx = n.nextSibling; p.appendChild(n); n = nx; }
    if (p.nextSibling && p.nextSibling.nodeName === 'BR') p.nextSibling.remove();
    if (prev && prev.nodeName === 'BR') prev.remove();
    blk = p; prev = null;
  }
  // Pull this one line out into its own block: what's before stays, what's after gets its own block
  const line = [];
  for (let n = node; n && n.nodeName !== 'BR'; n = n.nextSibling) line.push(n);
  const stop = line[line.length - 1].nextSibling;
  const rest = [];
  for (let n = stop && stop.nextSibling; n; n = n.nextSibling) rest.push(n);
  node.textContent = node.textContent.slice(off);
  const lineEl = document.createElement(cmd === 'ul' || cmd === 'ol' ? 'li' : 'p');
  line.forEach((n) => { if (n.nodeType !== 3 || n.textContent) lineEl.appendChild(n); });
  if (!lineEl.textContent && !lineEl.querySelector('img')) lineEl.innerHTML = '<br>';
  let made = lineEl;
  if (cmd === 'ul' || cmd === 'ol') { made = document.createElement(cmd); if (blk.dataset.indent) made.dataset.indent = blk.dataset.indent; made.appendChild(lineEl); }
  if (stop) stop.remove();
  let after = null;
  if (rest.length) { after = document.createElement(blk.tagName); rest.forEach((n) => after.appendChild(n)); }
  if (prev) { prev.remove(); blk.after(made); if (!blk.textContent && !blk.querySelector('img')) blk.innerHTML = '<br>'; }
  else blk.replaceWith(made);
  if (after) made.after(after);
  // Bullets right under a list join it
  const up = made.previousElementSibling;
  if ((cmd === 'ul' || cmd === 'ol') && up && up.tagName === made.tagName && !up.dataset.indent === !made.dataset.indent) { up.appendChild(lineEl); made.remove(); }
  const r = document.createRange(); r.setStart(lineEl, 0); r.collapse(true); s.removeAllRanges(); s.addRange(r);
  if (cmd !== 'ul' && cmd !== 'ol') rteRun(area, cmd);
  area.dataset.dirty = '1';
  area.dispatchEvent(new Event('input', { bubbles: true }));
  rteState(area);
}
document.addEventListener('mousedown', (e) => {
  const b = e.target.closest && e.target.closest('[data-rte]');
  if (!b) return;
  e.preventDefault(); // keep the text selected
  const area = b.closest('.rte').querySelector('.rte-area');
  rteRun(area, b.dataset.rte);
});
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-rte]'); if (b && e.detail === 0) rteRun(b.closest('.rte').querySelector('.rte-area'), b.dataset.rte); });
/* ---------- images inside notes ----------
   Drop or paste images into a note: they appear where you drop them (inside a bullet
   if you drop on one) and upload in the background. Each image carries its own
   handles: hover to see them, drag either side to resize, or click for sizes. */
const IMG_SIZES = [['S', 0.25], ['M', 0.5], ['L', 0.75], ['Full', 1]];
function imgWrap(img) {
  return `<span class="img-wrap" contenteditable="false" draggable="true">${img}<span class="img-h l" data-ui="1" title="Drag to resize"></span><span class="img-h r" data-ui="1" title="Drag to resize"></span><span class="img-bar" data-ui="1">${IMG_SIZES.map(([l, f]) => `<button type="button" data-imgw="${f}">${l}</button>`).join('')}<button type="button" data-imgdel title="Remove image">${I('trash')}</button></span></span>`;
}
// md() output for the editor: every image gets its handles
const rteHtml = (mdText) => md(mdText).replace(/<img class="nimg"[^>]*>/g, imgWrap);
async function rteAddImages(area, files, range) {
  const imgs = files.filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) return;
  area.focus();
  const sel = getSelection();
  if (range) { sel.removeAllRanges(); sel.addRange(range); }
  for (const f of imgs) {
    const tmp = URL.createObjectURL(f), id = 'up' + Math.random().toString(36).slice(2);
    const host = (sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement)) || area;
    const room = (host.closest('li,p,div,h2,h3,h4') || area).clientWidth || area.clientWidth;
    const w = Math.round(Math.min(480, room * 0.7));
    // Insert the framed image directly (the browser's insertHTML strips the frame)
    const tpl = document.createElement('template');
    tpl.innerHTML = imgWrap(`<img class="nimg" src="${tmp}" alt="" data-up="${id}" style="width:${w}px" draggable="false">`);
    const node = tpl.content.firstElementChild, r = sel.rangeCount ? sel.getRangeAt(0) : null;
    if (r && area.contains(r.startContainer)) { r.deleteContents(); r.insertNode(node); } else area.appendChild(node);
    const after = document.createRange(); after.setStartAfter(node); after.collapse(true); sel.removeAllRanges(); sel.addRange(after);
    area.dataset.dirty = '1'; rteEmpty(area);
    try {
      const url = await upload(await shrinkImage(f), f.name || 'image');
      const el = area.querySelector(`[data-up="${id}"]`);
      if (el) { el.src = url; el.removeAttribute('data-up'); }
    } catch (e) {
      const el = area.querySelector(`[data-up="${id}"]`);
      if (el) el.closest('.img-wrap').remove();
      toast(e.message || 'Couldn’t upload that image');
    }
    URL.revokeObjectURL(tmp);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
const rteUploading = (area) => !!(area && area.querySelector('img[data-up]'));
// Give any bare image (e.g. from a pasted doc) its frame and handles; drop stray handle bits
function rteWrapImgs(area) {
  area.querySelectorAll('[data-ui]').forEach((el) => { if (!el.closest('.img-wrap')) el.remove(); });
  area.querySelectorAll('img').forEach((img) => {
    if (img.closest('.img-wrap')) return;
    img.classList.add('nimg'); img.draggable = false;
    const tpl = document.createElement('template'); tpl.innerHTML = imgWrap('');
    const wrap = tpl.content.firstElementChild;
    img.replaceWith(wrap); wrap.prepend(img);
    wrap.draggable = true;
  });
}
// Where a drop lands: inside the bullet under the pointer (after its text, before any
// sub-bullets), otherwise exactly where the pointer is
function dropRange(area, x, y) {
  const el = document.elementFromPoint(x, y), li = el && el.closest('li');
  if (li && area.contains(li)) {
    const r = document.createRange(), sub = li.querySelector(':scope > ul, :scope > ol');
    if (sub) r.setStartBefore(sub); else { r.selectNodeContents(li); r.collapse(false); }
    r.collapse(true);
    return r;
  }
  return document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
}
document.addEventListener('drop', (e) => {
  const a = e.target.closest && e.target.closest('.rte-area');
  if (!a) return;
  const files = [...((e.dataTransfer && e.dataTransfer.files) || [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault(); e.stopImmediatePropagation();
  dragDepth = 0; $('#dropov').classList.remove('on');
  rteAddImages(a, files, dropRange(a, e.clientX, e.clientY));
}, true);
document.addEventListener('paste', (e) => {
  const a = e.target.closest && e.target.closest('.rte-area');
  if (!a || !e.clipboardData) return;
  const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault(); e.stopImmediatePropagation();
  rteAddImages(a, files);
}, true);
// Drag an image to a new spot in the note; the caret shows where it will land
let dragImg = null;
document.addEventListener('dragstart', (e) => {
  const w = e.target.closest && e.target.closest('.rte-area .img-wrap');
  if (!w) return;
  if (e.target.closest('[data-ui]')) { e.preventDefault(); return; }
  dragImg = w; w.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', '');
}, true);
document.addEventListener('dragend', () => { if (dragImg) dragImg.classList.remove('dragging'); dragImg = null; }, true);
document.addEventListener('dragover', (e) => {
  if (!dragImg) return;
  const a = e.target.closest && e.target.closest('.rte-area');
  if (!a || a !== dragImg.closest('.rte-area')) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  const r = document.caretRangeFromPoint && document.caretRangeFromPoint(e.clientX, e.clientY);
  if (r && !dragImg.contains(r.startContainer)) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
}, true);
document.addEventListener('drop', (e) => {
  if (!dragImg) return;
  const a = e.target.closest && e.target.closest('.rte-area');
  const w = dragImg; dragImg = null; w.classList.remove('dragging');
  if (!a || a !== w.closest('.rte-area')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const r = document.caretRangeFromPoint && document.caretRangeFromPoint(e.clientX, e.clientY);
  if (!r || w.contains(r.startContainer)) return;
  r.insertNode(w);
  const after = document.createRange(); after.setStartAfter(w); after.collapse(true);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(after);
  a.dataset.dirty = '1'; a.dispatchEvent(new Event('input', { bubbles: true }));
}, true);
const imgChanged = (wrap) => { const a = wrap.closest('.rte-area'); if (a) { a.dataset.dirty = '1'; a.dispatchEvent(new Event('input', { bubbles: true })); } };
const imgRoom = (wrap) => Math.max(80, (wrap.parentElement || wrap).clientWidth - 4);
function selectImg(wrap) { document.querySelectorAll('.img-wrap.sel').forEach((w) => w !== wrap && w.classList.remove('sel')); if (wrap) wrap.classList.add('sel'); }
document.addEventListener('mousedown', (e) => {
  const wrap = e.target.closest && e.target.closest('.rte-area .img-wrap');
  if (wrap && !e.target.closest('[data-ui]')) { e.preventDefault(); selectImg(wrap); return; }
  if (!(e.target.closest && e.target.closest('.img-wrap'))) selectImg(null);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('.img-wrap [data-imgw], .img-wrap [data-imgdel]');
  if (!b) return;
  e.preventDefault();
  const wrap = b.closest('.img-wrap'), img = wrap.querySelector('img');
  if (b.dataset.imgdel !== undefined) {
    ask('Remove this image?', 'It will be taken out of this note.', 'Remove').then((ok) => {
      if (!ok) return;
      const a = wrap.closest('.rte-area'); wrap.remove();
      if (a) { a.dataset.dirty = '1'; a.dispatchEvent(new Event('input', { bubbles: true })); }
    });
    return;
  }
  img.style.width = Math.round(imgRoom(wrap) * +b.dataset.imgw) + 'px';
  imgChanged(wrap);
});
// Drag either side; the image keeps its shape and follows the pointer smoothly
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest && e.target.closest('.img-wrap .img-h');
  if (!h) return;
  e.preventDefault(); e.stopPropagation();
  const wrap = h.closest('.img-wrap'), img = wrap.querySelector('img'), left = h.classList.contains('l');
  selectImg(wrap); wrap.classList.add('resizing');
  const x0 = e.clientX, w0 = img.getBoundingClientRect().width, max = imgRoom(wrap);
  h.setPointerCapture(e.pointerId);
  const move = (ev) => { const dx = ev.clientX - x0; img.style.width = Math.round(Math.max(60, Math.min(max, w0 + (left ? -dx : dx)))) + 'px'; };
  const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); wrap.classList.remove('resizing'); imgChanged(wrap); };
  h.addEventListener('pointermove', move);
  h.addEventListener('pointerup', up);
  h.addEventListener('pointercancel', up);
}, true);
document.addEventListener('keydown', (e) => {
  const wrap = document.querySelector('.rte-area .img-wrap.sel');
  if (!wrap || !(e.key === 'Backspace' || e.key === 'Delete')) return;
  if (!(document.activeElement && document.activeElement.contains(wrap))) return;
  e.preventDefault(); e.stopPropagation();
  const a = wrap.closest('.rte-area'); wrap.remove();
  if (a) { a.dataset.dirty = '1'; a.dispatchEvent(new Event('input', { bubbles: true })); }
}, true);

// Enter on a heading starts another heading of the same size; Enter on an empty
// heading turns it into body text so you can get out
function rteHeadingEnter(e, area) {
  if (e.key !== 'Enter' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return false;
  const s = getSelection();
  if (!s.rangeCount) return false;
  const el = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
  const h = el && el.closest('h2,h3,h4');
  if (!h || !area.contains(h)) return false;
  e.preventDefault();
  const tag = h.tagName.toLowerCase();
  if (!h.textContent.trim()) document.execCommand('formatBlock', false, 'p');
  else { document.execCommand('insertParagraph'); document.execCommand('formatBlock', false, tag); }
  area.dataset.dirty = '1';
  area.dispatchEvent(new Event('input', { bubbles: true }));
  rteState(area);
  return true;
}
// Bullets like Google Docs: Enter = new bullet; Enter on an empty bullet moves it up a
// level (or ends the list); Backspace at the start of a sub-bullet moves it up a level
function rteListKeys(e, area) {
  if ((e.key !== 'Enter' && e.key !== 'Backspace') || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return false;
  const s = getSelection();
  if (!s.rangeCount || !s.isCollapsed) return false;
  const node = s.anchorNode, el = node && (node.nodeType === 1 ? node : node.parentElement);
  const li = el && el.closest('li');
  if (!li || !area.contains(li)) return false;
  const list = li.parentElement, nested = !!(list && list.parentElement && /^(LI|UL|OL)$/.test(list.parentElement.tagName) && area.contains(list.parentElement));
  const own = [...li.childNodes].filter((n) => !(n.nodeType === 1 && /^(UL|OL)$/.test(n.tagName)));
  const empty = !own.some((n) => (n.textContent || '').trim() || (n.nodeType === 1 && n.querySelector && (n.matches('img,.img-wrap') || n.querySelector('img'))));
  if (e.key === 'Enter' && empty) {
    e.preventDefault();
    if (nested) document.execCommand('outdent');
    else document.execCommand(list.tagName === 'OL' ? 'insertOrderedList' : 'insertUnorderedList');
  } else if (e.key === 'Backspace' && nested) {
    const r = document.createRange(); r.setStart(li, 0); r.setEnd(s.anchorNode, s.anchorOffset);
    if (r.toString() !== '' || r.cloneContents().querySelector('img')) return false;
    e.preventDefault();
    document.execCommand('outdent');
  } else return false;
  area.dataset.dirty = '1';
  area.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

// Tab / Shift+Tab: nest a bullet, or indent a line (up to 6 levels)
function rteIndent(e, area) {
  if (e.key !== 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return false;
  e.preventDefault();
  rteIndentBy(area, e.shiftKey);
  return true;
}
function rteIndentBy(area, out) {
  const e = { shiftKey: out };
  const sel = getSelection();
  if (!sel.rangeCount) return;
  const node = sel.anchorNode, el = node && (node.nodeType === 1 ? node : node.parentElement);
  if (el && el.closest('li') && area.contains(el.closest('li'))) document.execCommand(e.shiftKey ? 'outdent' : 'indent');
  else {
    let blk = el && el.closest('p,div,h2,h3,h4');
    if (!blk || blk === area) { document.execCommand('formatBlock', false, 'p'); blk = (getSelection().anchorNode.nodeType === 1 ? getSelection().anchorNode : getSelection().anchorNode.parentElement).closest('p,div,h2,h3,h4'); }
    if (blk && blk !== area) {
      const n = Math.max(0, Math.min(6, (+blk.dataset.indent || 0) + (e.shiftKey ? -1 : 1)));
      if (n) blk.dataset.indent = n; else delete blk.dataset.indent;
    }
  }
  area.dataset.dirty = '1';
  area.dispatchEvent(new Event('input', { bubbles: true }));
}
// An empty editor gets a real paragraph to type into, so the first line never swallows the rest
function rteSeed(area) {
  if (area.querySelector('p,div,h2,h3,h4,ul,ol,hr,pre') || area.textContent.trim()) return;
  area.innerHTML = '<p><br></p>';
  const r = document.createRange(); r.setStart(area.firstChild, 0); r.collapse(true);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}
document.addEventListener('keydown', (e) => { const a = e.target.closest && e.target.closest('.rte-area'); if (!a) return; if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); rteRun(a, 'link'); return; } if (rteIndent(e, a) || rteListKeys(e, a) || rteHeadingEnter(e, a)) return; rteShortcut(e, a); }, true);
document.addEventListener('beforeinput', (e) => { const a = e.target.closest && e.target.closest('.rte-area'); if (a) rteSeed(a); }, true);
document.addEventListener('focusin', (e) => { const a = e.target.closest && e.target.closest('.rte-area'); if (a) { rteSeed(a); rteState(a); } });
document.addEventListener('input', (e) => {
  const a = e.target.closest && e.target.closest('.rte-area');
  if (!a) return;
  if (a.id === 'dBodyIn') refreshDocToc();
  a.dataset.dirty = '1'; rteEmpty(a);
  const wrap = a.closest('.rte.add');
  if (wrap) wrap.classList.toggle('long', a.textContent.length > 300);
});
document.addEventListener('selectionchange', () => { const a = document.activeElement; if (a && a.classList && a.classList.contains('rte-area')) rteState(a); });
// Pasting a doc keeps its headings, lists and bold, but nothing else (no stray styles or scripts)
document.addEventListener('paste', (e) => {
  const a = e.target.closest && e.target.closest('.rte-area');
  if (!a || !e.clipboardData || [...e.clipboardData.files].length) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
  const url = text.trim();
  if (/^https?:\/\/\S+$/.test(url)) {
    const href = url.replace(/^http:\/\//, 'https://'), sl = getSelection();
    if (sl.rangeCount && !sl.isCollapsed && a.contains(sl.getRangeAt(0).commonAncestorContainer)) {
      // Selected text + paste a link = that text becomes the link
      document.execCommand('createLink', false, href);
      a.querySelectorAll('a[href]').forEach((x) => { x.target = '_blank'; x.rel = 'noopener'; });
    } else {
      document.execCommand('insertHTML', false, `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(url)}</a>&nbsp;`);
    }
    a.dataset.dirty = '1'; rteEmpty(a);
    return;
  }
  const mdText = html ? rteMd(new DOMParser().parseFromString(html, 'text/html').body, true) : text;
  const lines = stripSpacing(mdText).split('\n').filter((l) => l.trim());
  const sel = getSelection(), at = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
  const li = at && at.closest('li'), inList = li && a.contains(li);
  const block = (l) => /^\s*([-*•◦▪]\s|\d+[.)]\s|#{1,3}\s|-{3,}\s*$|```)/.test(l);
  const clean = (l) => l.trim().replace(/^([-*•◦▪]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|#{1,3}\s+)/, '');
  if (inList && lines.length) {
    // First line joins the bullet you're on; the rest become bullets right after it
    document.execCommand('insertHTML', false, mdInline(clean(lines[0])));
    let prev = li;
    for (const l of lines.slice(1)) { const n = document.createElement('li'); n.innerHTML = mdInline(clean(l)) || '<br>'; prev.after(n); prev = n; }
    if (prev !== li) { const r = document.createRange(); r.selectNodeContents(prev); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
  } else if (lines.length === 1 && !block(lines[0])) {
    document.execCommand('insertHTML', false, mdInline(lines[0].trim())); // one line stays on the line you're on
  } else {
    document.execCommand('insertHTML', false, rteHtml(mdText) || esc(text));
  }
  rteWrapImgs(a);
  a.dataset.dirty = '1'; rteEmpty(a);
}, true);

// Table of contents for a note: one entry per heading, indented by size; click to jump
function tocHtml(body) {
  const hs = stripSpacing(body).split('\n').map((l) => l.match(/^\s*(#{1,3})\s+(.*)/)).filter(Boolean);
  if (hs.length < 2) return '';
  return `<nav class="toc" aria-label="Contents"><div class="toc-h">Contents</div>${hs.map((m, i) => `<button type="button" class="toc-i l${m[1].length}" data-toc="${i}">${mdInline(m[2]).replace(/<[^>]+>/g, '') || 'Untitled'}</button>`).join('')}</nav>`;
}
function docTocHtml(area) {
  const hs = [...area.querySelectorAll('h2, h3, h4')].filter((h) => h.textContent.trim());
  if (hs.length < 2) return '';
  return `<div class="toc-h">Contents</div>${hs.map((h, i) => `<button type="button" class="toc-i l${+h.tagName[1] - 1}" data-toc="${i}">${esc(h.textContent.trim())}</button>`).join('')}`;
}
let tocT;
function refreshDocToc() {
  clearTimeout(tocT);
  tocT = setTimeout(() => { const a = $('#dBodyIn'), t = $('#docToc'); if (a && t) { t.innerHTML = docTocHtml(a); t.hidden = !t.innerHTML; } }, 250);
}
function jumpToHeading(i) {
  const inDoc = $('#drawer').classList.contains('docmode') && $('#dBodyIn');
  const hs = inDoc ? [...$('#dBodyIn').querySelectorAll('h2, h3, h4')].filter((h) => h.textContent.trim()) : [...$('#drawer').querySelectorAll('#dBody .md h2, #dBody .md h3, #dBody .md h4')];
  const h = hs[i];
  if (!h) return;
  h.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  h.classList.remove('toc-hit'); void h.offsetWidth; h.classList.add('toc-hit');
  if (inDoc) { const r = document.createRange(); r.selectNodeContents(h); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
}

// Item details (folder, type, tags…) fold away so the note is in view; remembered per browser
let detailsOpen = (() => { try { return localStorage.getItem('library.detailsOpen') === '1'; } catch { return false; } })();
document.addEventListener('toggle', (e) => {
  if (!e.target.classList || !e.target.classList.contains('dmeta')) return;
  detailsOpen = e.target.open;
  try { localStorage.setItem('library.detailsOpen', detailsOpen ? '1' : '0'); } catch {}
}, true);
let bodyEnter = false; // fade the saved note in once, right after Save / Cancel
// Full-screen panel (remembered on this browser) and full-screen doc editing
let dFull = (() => { try { return localStorage.getItem('library.panelFull') === '1'; } catch { return false; } })();
function setFull(on) {
  dFull = on;
  try { localStorage.setItem('library.panelFull', on ? '1' : '0'); } catch {}
  $('#drawer').classList.toggle('full', on || $('#drawer').classList.contains('docmode'));
  const b = $('#drawer [data-d="full"]');
  if (b) { b.innerHTML = I(on ? 'collapse' : 'expand'); b.title = on ? 'Exit full screen (F)' : 'Full screen (F)'; b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); }
}
function enterDoc(it) {
  if (!canEdit()) return;
  editingBody = true;
  const dr = $('#drawer');
  dr.classList.add('docmode', 'full');
  // Title and Save share one row at the top (no extra bar); it stays pinned while you scroll
  const title = $('#dTitle'), head = document.createElement('div');
  head.className = 'doc-head';
  title.before(head); head.append(title);
  head.insertAdjacentHTML('beforeend', `<div class="doc-acts"><button class="btn" data-d="cancelbody">Cancel</button><button class="btn primary" data-d="donebody" title="Save (⌘↵ or Esc)">Save <span class="kbd">⌘↵</span></button></div>`);
  $('#dBody').innerHTML = `<nav class="toc" id="docToc" aria-label="Contents" hidden></nav><div class="rte tall doc-page">${rteBar()}${rteArea('dBodyIn', it.body || '', 'Start writing…')}</div>`;
  refreshDocToc();
  dr.style.setProperty('--dochead', head.offsetHeight + 'px');
  rteEmpty($('#dBodyIn'));
  dr.scrollTop = 0;
  $('#dBodyIn').focus();
}
function exitDoc() { const dr = $('#drawer'); dr.classList.remove('docmode'); dr.classList.toggle('full', dFull); }
function renderDetail() {
  const it = byId(openId), dr = $('#drawer');
  if (!it) { closeDetail(); return; }
  const v = it.status === 'vetted', pats = [...new Set(items.map((i) => i.pattern).filter(Boolean))];
  const gal = (it.media || []).map((m, i) => safeSrc(m.url) ? `<div class="gi">${m.kind === 'video' ? `<video src="${safeSrc(m.url)}" ${safeSrc(m.poster) ? `poster="${safeSrc(m.poster)}"` : ''} controls loop muted playsinline></video>` : `<a class="gi-link" href="${esc(isHttps(it.url) ? it.url : safeSrc(m.url))}" target="_blank" rel="noopener" title="${isHttps(it.url) ? 'Open ' + esc(it.source || 'link') : 'Open full size'}"><img src="${safeSrc(m.url)}" alt=""></a>`}<button class="btn" data-rmm="${i}">Remove</button></div>` : '').join('');
  // Notes and People read like a doc: the notes come first, pictures after (smaller)
  const docFirst = it.type === 'workflow' || isPerson(it), person = isPerson(it);
  const empty = canEdit() ? `<button type="button" class="doc-empty" data-d="edit">${person ? 'Write notes about them…' : 'Start writing…'}</button>` : '<p class="meta">None</p>';
  const notesHtml = `<div class="lbl">${person ? 'Notes' : 'Notes and content'}<button class="link" data-d="edit">${it.body ? 'Edit' : 'Add'}</button></div>
  <div id="dBody" class="${bodyEnter ? 'enter' : ''}${docFirst ? ' doc-view' : ''}">${it.body ? `${tocHtml(it.body)}<div class="md"${spacingOf(it.body) ? ` data-ls="${spacingOf(it.body)}"` : ''}>${md(it.body)}</div>` : empty}</div>`;
  dr.innerHTML = `<div class="dtop"><span class="meta">${esc(pathOf(it))}</span><div class="dacts"><button class="xbtn" data-d="full" aria-label="${dFull ? 'Exit full screen' : 'Full screen'}" title="${dFull ? 'Exit full screen (F)' : 'Full screen (F)'}">${I(dFull ? 'collapse' : 'expand')}</button><button class="xbtn" data-d="prev" aria-label="Previous item" title="Previous (K or ↑)">${I('up')}</button><button class="xbtn" data-d="next" aria-label="Next item" title="Next (J or ↓)">${I('down')}</button><span class="dsep"></span>${isHttps(it.url) ? `<a class="btn" href="${esc(it.url)}" target="_blank" rel="noopener">Open ↗</a><button class="btn" data-d="copy" title="Copy link (C)">${I('link')}Copy link</button>` : ''}<button class="btn" data-d="refile">${I('refresh')}Re-file</button><button class="btn danger" data-d="del" aria-label="Delete">${I('trash')}</button><button class="xbtn" data-d="close" aria-label="Close" title="Close (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>
  <input class="dtitle" id="dTitle" value="${esc(it.title || '')}" placeholder="Untitled" aria-label="Title">
  <div class="mrow"><div class="seg"><button data-ds="vetted" class="${v ? 'on' : ''}">Vetted</button><button data-ds="review" class="${v ? '' : 'on'}">To review</button></div><button class="btn ${it.todo ? 'todo-on' : ''}" data-d="todo">${it.todo ? '☑ To Do' : '☐ To Do'}</button><button class="btn ${it.star ? 'starred' : ''}" data-d="star">${it.star ? '★ Review / Try out' : '☆ Review / Try out'}</button><button class="btn move-btn" data-d="move" title="Move to another folder">${I('folder')}<span class="move-cur">${esc(fById(it.folder) ? fById(it.folder).name : 'No folder')}${inFolders(it).length > 1 ? ` +${inFolders(it).length - 1}` : ''}</span><span class="move-word">Move</span></button><span class="sp"></span>${it.url ? `<button class="btn" data-d="shot">${I('camera')}New screenshot</button>` : ''}<label class="btn">Add media<input type="file" id="dFiles" multiple accept="image/*,video/*" hidden></label></div>
  ${docFirst ? notesHtml + (gal ? `<div class="gal compact">${gal}</div>` : '') : (gal ? `<div class="gal">${gal}</div>` : '') + notesHtml}
  <details class="dmeta" ${detailsOpen ? 'open' : ''}><summary><span>Details</span><span class="dmeta-peek">${esc([fById(it.folder) ? fById(it.folder).name : '', TYPE1[it.type] || '', (it.tags || []).length ? `${it.tags.length} tag${it.tags.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '))}</span>${I('chev', 'dmeta-chev')}</summary><div class="dmeta-body">
  <div class="two"><label class="f">Folder<select class="sel-in" id="dFolder">${folderOpts(it.folder || '', '<option value="">No folder</option>')}</select></label><label class="f">Type<select class="sel-in" id="dType">${Object.keys(TYPES).map((t) => `<option value="${t}" ${t === it.type ? 'selected' : ''}>${TYPE1[t]}</option>`).join('')}</select></label></div>
  <div class="two"><label class="f">Collection<input class="field" id="dPat" list="patList" value="${esc(it.pattern || '')}" placeholder="e.g. Success screens"><datalist id="patList">${pats.map((p) => `<option value="${esc(p)}">`).join('')}</datalist></label><label class="f">Link<input class="field" id="dUrl" value="${esc(it.url || '')}" placeholder="https://"></label></div>
  <div class="lbl">Discipline</div><div class="chips">${DISC.map((d) => `<button class="chip ${(it.disciplines || []).includes(d) ? 'on' : ''}" data-dd="${d}">${LBL(d)}</button>`).join('')}</div>
  <div class="lbl">Platform</div><div class="chips">${PLAT.map((p) => `<button class="chip ${(it.platforms || []).includes(p) ? 'on' : ''}" data-dp="${p}">${LBL(p)}</button>`).join('')}</div>
  <label class="f">Summary<textarea class="field" id="dSum" rows="3">${esc(it.summary || '')}</textarea></label>
  <label class="f">Tags<input class="field" id="dTags" value="${esc((it.tags || []).join(', '))}" placeholder="comma, separated"></label>
  ${it.alt ? `<label class="f">Text in image<textarea class="field" rows="2" readonly>${esc(it.alt)}</textarea></label>` : ''}
  </div></details>
  <p class="meta">Added ${ago(it.createdAt)}${it.source ? ' · ' + esc(it.source) : ''}</p>`;
  bodyEnter = false;
  if (!canEdit()) dr.querySelectorAll('input, textarea, select').forEach((el) => { el.disabled = true; });
}
// A note being edited saves itself when you close the panel or move to another item
function commitBodyEdit() {
  const a = $('#dBodyIn');
  if (editingBody && openId && a && a.dataset.dirty) { const it = byId(openId), v = rteMd(a); if (it && v !== (it.body || '')) save(openId, { body: v }); }
  editingBody = false;
}
// The card you click grows into the panel, and the panel shrinks back into that card when you close
// it, so you never lose track of where you were. `box` is a plain backing that changes size; the
// panel sits on top at its real size, uncovered as the box grows. Nothing in it is ever stretched.
let morphing = null;
const cardFor = (id) => { const c = $('#grid').querySelector(`[data-id="${CSS.escape(id)}"]`), r = c && c.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < innerHeight ? c : null; };
function morphPanel(id, opening, done = () => {}) {
  const dr = $('#drawer'), was = morphing && morphing.box ? morphing.box.getBoundingClientRect() : null;
  if (morphing) morphing.stop();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { dr.classList.remove('morphing'); return done(); }
  const card = cardFor(id), time = opening ? 280 : 220, easing = 'cubic-bezier(.2, .8, .2, 1)', anims = [];
  let box = null;
  dr.classList.add('morphing');
  const d = dr.getBoundingClientRect();
  if (card) {
    const c = card.getBoundingClientRect(), from = was || (opening ? c : d), to = opening ? d : c, ghost = card.cloneNode(true);
    const shape = (r, round) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: round });
    const cut = (r, round) => ({ clipPath: `inset(${r.top - d.top}px ${d.right - r.right}px ${d.bottom - r.bottom}px ${r.left - d.left}px round ${round})` });
    const round = opening ? ['14px', '0px'] : [was ? '14px' : '0px', '14px'];
    box = document.createElement('div');
    box.className = 'panel-box';
    box.setAttribute('aria-hidden', 'true');
    ghost.removeAttribute('tabindex');
    ghost.style.cssText = `width:${c.width}px;height:${c.height}px;visibility:visible`;
    box.append(ghost);
    document.body.append(box);
    card.style.visibility = 'hidden';
    anims.push(box.animate([shape(from, round[0]), shape(to, round[1])], { duration: time, easing, fill: 'both' }));
    anims.push(dr.animate([cut(from, round[0]), cut(to, round[1])], { duration: time, easing, fill: 'both' }));
    anims.push(ghost.animate(opening ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 110, delay: opening ? 0 : time - 130, fill: 'both' }));
    anims.push(dr.animate(opening ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: opening ? 120 : 110, delay: opening ? 30 : 0, fill: 'both' }));
  } else anims.push(dr.animate(opening ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'both' }));
  const me = morphing = { box, stop() {
    if (morphing !== me) return;
    morphing = null;
    done();
    anims.forEach((a) => a.cancel());
    if (box) box.remove();
    if (card) card.style.visibility = '';
    dr.classList.remove('morphing');
  } };
  Promise.all(anims.map((a) => a.finished)).then(() => me.stop(), () => {});
}
// Moving between items crossfades the panel. Stepping up or down the list also nudges it that way.
function openDetail(id, step = 0) {
  commitBodyEdit(); exitDoc();
  const dr = $('#drawer'), swapping = dr.classList.contains('open') && openId && openId !== id;
  const opening = !dr.classList.contains('open');
  if (opening) dr.classList.add('morphing');
  openId = id; renderDetail(); dr.classList.add('open'); dr.classList.toggle('full', dFull); dr.scrollTop = 0;
  if (opening) morphPanel(id, true);
  if (swapping) { dr.style.setProperty('--nudge', `${step * 10}px`); dr.classList.remove('swap'); void dr.offsetWidth; dr.classList.add('swap'); }
}
function closeDetail() {
  commitBodyEdit();
  const id = openId, dr = $('#drawer');
  openId = null;
  if (!dr.classList.contains('open')) return exitDoc();
  dr.classList.remove('open');
  // A full page keeps its layout until it has shrunk away
  if (id) morphPanel(id, false, exitDoc); else exitDoc();
}
// Up/down (or J/K) through what's on screen, keeping the card in view
function stepDetail(d) {
  const list = visible(), i = list.findIndex((x) => x.id === openId), next = list[i + d];
  if (!next) return;
  openDetail(next.id, d);
  const c = grid.querySelector(`[data-id="${CSS.escape(next.id)}"]`);
  if (c) c.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
// Clicking outside the panel closes it
document.addEventListener('click', (e) => {
  if (!openId || !document.contains(e.target)) return;
  if (e.target.closest('#drawer, .card, .shot, #scrim, .confirm, #pop, #bulk, #toast, #tagBtn, [data-rte]')) return;
  closeDetail();
});
addEventListener('beforeunload', (e) => { const a = $('#dBodyIn'); if (editingBody && a && a.dataset.dirty) e.preventDefault(); });

/* ---------- events ---------- */
const sideEl = $('#side');
function closeMenu() { sideEl.classList.remove('open'); $('#veil').classList.remove('on'); }
// Motion between places. Unrelated places just fade. Going into a folder grows slightly and coming
// back out settles slightly, so you can tell which way you went. Short, because it happens a lot.
function arrive(was) {
  const now = { folder: st.folder, view: st.view }, chain = (id) => (id && fById(id) ? fchain(id).map((f) => f.id) : []);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const into = now.folder && now.folder !== was.folder && (chain(now.folder).includes(was.folder) || (!was.folder && was.view === 'home'));
  const out = was.folder && now.folder !== was.folder && (chain(was.folder).includes(now.folder) || (!now.folder && now.view === 'home'));
  const from = into ? 'scale(.97)' : out ? 'scale(1.02)' : 'none', grid = $('#grid');
  grid.style.transformOrigin = '50% 35vh';
  grid.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration: from === 'none' ? 140 : 200, easing: 'cubic-bezier(.2, .8, .2, 1)' });
}
function go(patch) { const was = { folder: st.folder, view: st.view }; Object.assign(st, { folder: null, pat: null, star: false, todo: false }, patch); sel.clear(); setHash(); closeMenu(); renderAll(); scrollTo(0, 0); arrive(was); }
sideEl.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.act === 'add') { closeMenu(); return openAdd(); }
  if (d.act === 'inspo') { closeMenu(); return startInspo(); }
  if (d.twist) {
    collapsed.has(d.twist) ? collapsed.delete(d.twist) : collapsed.add(d.twist);
    try { localStorage.setItem('folders-collapsed', JSON.stringify([...collapsed])); } catch {}
    return renderSide();
  }
  if (d.act === 'collapseall') return toggleCollapseAll();
  if (d.act === 'newfolder') { newFolderParent = ''; editFolder = null; return renderSide(); }
  if (d.fmenu) {
    e.stopPropagation();
    const f = fById(d.fmenu);
    popCtx = { from: 'side' };
    return f && openPop(folderPop(f), b);
  }
  if (d.goto === 'home') go({ view: 'home', status: 'any' });
  else if (d.goto === 'shots') go({ view: 'shots' });
  else if (d.goto === 'all') go({ view: 'all', status: 'any' });
  else if (d.star) go({ view: 'all', star: true });
  else if (d.todo) go({ view: 'all', todo: true });
  else if (d.review) go({ view: 'all', status: 'review' });
  else if (d.vetted) go({ view: 'all', status: 'vetted' });
  else if (d.view) go({ view: d.view });
  else if (d.folder) go({ view: tabOf(fById(d.folder)) || 'all', folder: d.folder });
  else if (d.pat) go({ view: 'all', pat: d.pat });
});
sideEl.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t.id !== 'newF' && t.id !== 'renF') return;
  if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
  if (e.key === 'Escape') { t.value = t.id === 'renF' ? t.defaultValue : ''; t.blur(); }
});
sideEl.addEventListener('focusout', (e) => {
  const t = e.target, name = (t.value || '').trim();
  if (t.id === 'newF') { const p = newFolderParent; newFolderParent = null; setTimeout(renderSide); if (name) addFolder(name, p); }
  else if (t.id === 'renF') { const id = t.dataset.id; editFolder = null; setTimeout(renderSide); if (name && name !== t.defaultValue) renameFolder(id, name); }
});
/* Folder order: siblings get evenly spaced `order` values; only changed folders are saved */
function placeFolder(id, parent, index, siblings = kids(parent).filter((x) => x.id !== id)) {
  const f = fById(id);
  if (!f) return;
  const list = [...siblings];
  list.splice(Math.min(index, list.length), 0, f);
  const changed = [];
  list.forEach((x, i) => {
    const order = (i + 1) * 1000, par = x.id === id ? parent : x.parent || '';
    if (x.order !== order || (x.parent || '') !== par) { x.order = order; x.parent = par; changed.push(x); }
  });
  if (parent) collapsed.delete(parent);
  renderAll();
  for (const x of changed) api(`/api/folders?id=${enc(x.id)}`, { method: 'PATCH', body: { order: x.order, parent: x.parent || '' } }).catch((er) => toast(er.message));
}
let dragFolder = null;
const clearFolderMarks = () => document.querySelectorAll('.fold.drop,.fold.before,.fold.after').forEach((x) => x.classList.remove('drop', 'before', 'after'));
// Top or bottom edge of a row = above / below it; the middle = inside it
function folderZone(e, row) {
  const r = row.getBoundingClientRect(), y = (e.clientY - r.top) / r.height;
  return y < 0.3 ? 'before' : y > 0.7 ? 'after' : 'drop';
}
sideEl.addEventListener('dragstart', (e) => {
  const row = e.target.closest && e.target.closest('.fold[data-fid]');
  if (!row) return;
  dragFolder = row.dataset.fid;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragFolder);
  setTimeout(() => row.classList.add('dragging'));
});
sideEl.addEventListener('dragend', () => { dragFolder = null; clearFolderMarks(); document.querySelectorAll('.fold.dragging').forEach((x) => x.classList.remove('dragging')); });
sideEl.addEventListener('dragover', (e) => {
  if (!dragFolder) return;
  const row = e.target.closest('.fold[data-fid]');
  if (!row || desc(dragFolder).has(row.dataset.fid)) { clearFolderMarks(); return; }
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const z = folderZone(e, row);
  clearFolderMarks();
  row.classList.add(z);
}, true);
sideEl.addEventListener('drop', (e) => {
  if (!dragFolder) return;
  e.preventDefault(); e.stopPropagation();
  const id = dragFolder, row = e.target.closest('.fold[data-fid]');
  dragFolder = null;
  clearFolderMarks();
  if (!row || desc(id).has(row.dataset.fid)) return;
  const target = fById(row.dataset.fid), z = folderZone(e, row);
  if (z === 'drop') { placeFolder(id, target.id, Infinity); return toast(`Moved into ${target.name}`); }
  const sib = kids(target.parent).filter((x) => x.id !== id);
  placeFolder(id, target.parent || '', sib.findIndex((x) => x.id === target.id) + (z === 'after' ? 1 : 0), sib);
}, true);
sideEl.addEventListener('dragover', (e) => {
  const d = e.target.closest('[data-drop]');
  if (!d || !dragIds) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.fold.drop').forEach((x) => x !== d && x.classList.remove('drop'));
  d.classList.add('drop');
});
sideEl.addEventListener('dragleave', (e) => { const d = e.target.closest('[data-drop]'); if (d && !d.contains(e.relatedTarget)) d.classList.remove('drop'); });
sideEl.addEventListener('drop', (e) => {
  const d = e.target.closest('[data-drop]');
  if (!d || !dragIds) return;
  e.preventDefault(); e.stopPropagation();
  d.classList.remove('drop');
  const ids = dragIds;
  dragIds = null; sel.clear();
  const target = d.dataset.drop;
  if (target.startsWith('__tab:')) return addToTab(ids, target.slice(6));
  if (target === '__todo') { ids.forEach((id) => save(id, { todo: true })); return toast(ids.length > 1 ? `${ids.length} added to To Do` : 'Added to To Do'); }
  if (target === '__star') { ids.forEach((id) => save(id, { star: true })); return toast(ids.length > 1 ? `${ids.length} added to Review / Try out` : 'Added to Review / Try out'); }
  if (target === '__review' || target === '__vetted') {
    const status = target === '__review' ? 'review' : 'vetted';
    ids.forEach((id) => save(id, { status }));
    return toast(`${ids.length > 1 ? ids.length + ' items' : 'Marked'} ${status === 'review' ? 'to review' : 'vetted'}`.replace('items Marked', 'items marked'));
  }
  moveItems(ids, target);
});
$('#pop').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  e.stopPropagation();
  const id = b.dataset.id, fp = b.dataset.fp;
  if (fp === 'rename') {
    closePop();
    if (popCtx.from === 'card') { const c = grid.querySelector(`.fcard[data-open-folder="${CSS.escape(id)}"] h3`); if (c) return renameInPlace(id, c); }
    if (popCtx.from === 'head') return renameInPlace(id, $('#title'));
    editFolder = id; newFolderParent = null; sideEl.classList.add('open'); renderSide();
  }
  else if (fp === 'pin') { closePop(); const k = 'f:' + id, cur = currentPins(); setPins(cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]); toast(cur.includes(k) ? 'Removed from Home' : 'Pinned to Home'); }
  else if (fp === 'sub') { closePop(); collapsed.delete(id); newFolderParent = id; editFolder = null; renderSide(); }
  else if (fp === 'up' || fp === 'down') {
    closePop();
    const f = fById(id), sib = kids(f.parent).filter((x) => x.id !== id), at = kids(f.parent).findIndex((x) => x.id === id);
    placeFolder(id, f.parent || '', Math.max(0, at + (fp === 'up' ? -1 : 1)), sib);
  }
  else if (fp === 'top') { closePop(); const f = fById(id); if (f) f.parent = ''; renderAll(); api(`/api/folders?id=${enc(id)}`, { method: 'PATCH', body: { parent: '' } }).catch((er) => toast(er.message)); }
  else if (fp === 'del') {
    if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Click again: items move up a level'; return; }
    closePop(); await deleteFolder(id);
  } else if (b.dataset.tag !== undefined) { st.tag = b.dataset.tag || null; closePop(); renderAll(); }
});
document.addEventListener('click', (e) => { if (!e.target.closest('#pop') && !e.target.closest('#tagBtn')) closePop(); });
$('#menuBtn').onclick = () => { sideEl.classList.add('open'); $('#veil').classList.add('on'); };
$('#veil').onclick = closeMenu;

$('#stSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.status = b.dataset.s; setHash(); renderAll(); });
$('#sort').onchange = (e) => { st.sort = e.target.value; renderGrid(); };
$('#q').addEventListener('input', (e) => { st.q = e.target.value; renderHead(); renderFacets(); renderGrid(); });
$('#tagBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  if ($('#pop').classList.contains('open')) return closePop();
  const counts = {};
  visible(true).forEach((i) => (i.tags || []).forEach((t) => (counts[t] = (counts[t] || 0) + 1)));
  const list = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 80);
  openPop((st.tag ? `<button data-tag="">Clear tag filter</button>` : '') + (list.length ? list.map(([t, n]) => `<button data-tag="${esc(t)}" class="${st.tag === t ? 'on' : ''}"><span>${esc(t)}</span><span class="ct">${n}</span></button>`).join('') : '<p class="hint" style="padding:8px">No tags yet</p>'), e.currentTarget);
});
$('#facets').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.fx === 'clear') { st.disc = null; st.plat = null; }
  else if (b.dataset.fx === 'untag') st.tag = null;
  else if (b.dataset.disc) st.disc = st.disc === b.dataset.disc ? null : b.dataset.disc;
  else if (b.dataset.plat) st.plat = st.plat === b.dataset.plat ? null : b.dataset.plat;
  renderHead(); renderFacets(); renderGrid();
});

const grid = $('#grid');
function toggleSel(id) {
  sel.has(id) ? sel.delete(id) : sel.add(id);
  const c = grid.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (c) c.classList.toggle('picked', sel.has(id));
  renderBulk();
}
grid.addEventListener('click', async (e) => {
  if (e.target.closest('.fren-in')) return;
  const cm = e.target.closest('[data-cardmenu]');
  if (cm) { e.stopPropagation(); const f = fById(cm.dataset.cardmenu); popCtx = { from: 'card' }; return f && openPop(folderPop(f), cm); }
  const un = e.target.closest('[data-unpin]');
  if (un) { e.stopPropagation(); const k = un.dataset.unpin; return setPins(currentPins().filter((x) => x !== k)); }
  const ah = e.target.closest('[data-addhome]');
  if (ah) return openHomeMenu(ah);
  const ov = e.target.closest('[data-open-view]');
  if (ov && !e.target.closest('[data-open-folder]')) return go({ view: ov.dataset.openView });
  if (e.target.closest('[data-open-todo]')) return go({ view: 'all', todo: true });
  if (e.target.closest('[data-open-star]')) return go({ view: 'all', star: true });
  const nf = e.target.closest('[data-newfolder]');
  if (nf) {
    if (nf.querySelector('input')) return;
    const parent = st.folder || '', tab = st.folder ? '' : (TYPES[st.view] ? st.view : '');
    nf.querySelector('.fbody').innerHTML = `<input class="field nf-in" placeholder="Folder name" aria-label="New folder name">`;
    const inp = nf.querySelector('input');
    inp.focus();
    let done = false;
    const finish = async (ok) => { if (done) return; done = true; const name = inp.value.trim(); if (ok && name) { const f = await addFolder(name, parent, tab); if (f) toast(`Made ${f.name}`); } else renderGrid(); };
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') { ev.stopPropagation(); finish(false); } });
    inp.addEventListener('blur', () => finish(true));
    return;
  }
  const of = e.target.closest('[data-open-folder]');
  if (of) { e.stopPropagation(); return go({ view: tabOf(fById(of.dataset.openFolder)) || 'all', folder: of.dataset.openFolder }); }
  const os = e.target.closest('[data-open-shots]');
  if (os) { e.stopPropagation(); go({ view: 'shots' }); if (os.dataset.shotTag) { st.tag = os.dataset.shotTag; renderAll(); } return; }
  if (e.target.closest('[data-seed]')) {
    const b = e.target.closest('[data-seed]');
    b.disabled = true; b.textContent = 'Loading…';
    try { await api('/api/seed', { method: 'POST' }); await refresh(); toast('Starter library loaded. Previews are loading in the background'); }
    catch (er) { toast(er.message); b.disabled = false; b.textContent = 'Load starter library'; }
    return;
  }
  const c = e.target.closest('.card, .shot');
  if (!c) return;
  const id = c.dataset.id, it = byId(id), a = e.target.closest('[data-a]');
  if (a) {
    e.stopPropagation();
    const k = a.dataset.a;
    if (k === 'pick') return toggleSel(id);
    if (k === 'star') return save(id, { star: !it.star });
    if (k === 'todo') return save(id, { todo: !it.todo });
    if (k === 'vet') return save(id, { status: it.status === 'vetted' ? 'review' : 'vetted' });
    if (k === 'refile') return refile(id);
    if (k === 'del') return askDelete([it]).then((ok) => ok && deleteItems([id]));
    if (k === 'copy') return copyLink(it);
    if (k === 'move') return openMoveMenu(a, [id]);
    return;
  }
  if ((e.metaKey || e.ctrlKey) && isHttps(it.url)) { window.open(it.url, '_blank', 'noopener'); return; }
  if (sel.size) return toggleSel(id);
  openDetail(id);
});
grid.addEventListener('auxclick', (e) => {
  if (e.button !== 1) return;
  const c = e.target.closest('.card'), it = c && byId(c.dataset.id);
  if (it && isHttps(it.url)) { e.preventDefault(); window.open(it.url, '_blank', 'noopener'); }
});
async function copyLink(it) {
  if (!it || !it.url) return toast('No link to copy');
  try { await navigator.clipboard.writeText(it.url); toast('Link copied'); } catch { toast('Couldn’t copy. Select the link field instead'); }
}
function refile(id) {
  if (!cfg.ai) return toast('Add ANTHROPIC_API_KEY in Vercel to turn on Claude filing');
  const it = byId(id);
  if (it) { setItem({ ...it, state: 'filing' }); renderAll(); }
  enqueue('enrich', id);
}
grid.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const t = e.target;
  if (t.dataset.openFolder) return go({ view: tabOf(fById(t.dataset.openFolder)) || 'all', folder: t.dataset.openFolder });
  if (t.dataset.openShots) return go({ view: 'shots' });
  if (t.classList.contains('card') || t.classList.contains('shot')) openDetail(t.dataset.id);
});
grid.addEventListener('change', (e) => { if (e.target.id === 'shotFiles') { saveShots([...e.target.files]); e.target.value = ''; } });
grid.addEventListener('mouseover', (e) => { const c = e.target.closest('.card, .shot'); const v = c && c.querySelector('video'); if (v && v.paused) v.play().catch(() => {}); });
grid.addEventListener('mouseout', (e) => { const c = e.target.closest('.card, .shot'); if (!c || c.contains(e.relatedTarget)) return; const v = c.querySelector('video'); if (v) v.pause(); });
grid.addEventListener('dragstart', (e) => {
  const c = e.target.closest('.card, .shot');
  if (!c) return;
  dragIds = sel.has(c.dataset.id) ? [...sel] : [c.dataset.id];
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragIds.join(','));
});
const clearDrops = () => document.querySelectorAll('.fold.drop, .tabrow.drop, .dropzone.drop, .fdrop').forEach((x) => x.classList.remove('drop', 'fdrop'));
grid.addEventListener('dragend', () => { dragIds = null; clearDrops(); });
// Drop cards on a folder card (or a subfolder chip on one) to move them in; on a pinned tab card to add that tab
const gridDrop = (e) => dragIds && e.target.closest && e.target.closest('.fsubs [data-open-folder], .fcard[data-open-folder], .fcard[data-open-view]');
grid.addEventListener('dragover', (e) => {
  const t = gridDrop(e);
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  e.dataTransfer.dropEffect = 'move';
  if (!t.classList.contains('fdrop')) { clearDrops(); t.classList.add('fdrop'); }
});
grid.addEventListener('dragleave', (e) => { const t = gridDrop(e); if (t && !t.contains(e.relatedTarget)) t.classList.remove('fdrop'); });
grid.addEventListener('drop', (e) => {
  const t = gridDrop(e);
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  const ids = dragIds; dragIds = null; sel.clear(); clearDrops();
  if (t.dataset.openFolder) return moveItems(ids, t.dataset.openFolder);
  addToTab(ids, t.dataset.openView);
});
function addToTab(ids, t) {
  for (const id of ids) { const x = byId(id); if (x && !inTab(x, t)) save(id, { tabs: [...tabsOf(x), t], typeLocked: true }); }
  toast(`Added ${ids.length > 1 ? ids.length + ' items ' : ''}to ${TYPES[t]}`);
}

$('#bulk').addEventListener('click', (e) => {
  const b = e.target.closest('[data-b]');
  if (!b) return;
  const ids = [...sel], k = b.dataset.b;
  if (k === 'clear') { sel.clear(); renderGrid(); renderBulk(); return; }
  if (k === 'move') return openMoveMenu(b, ids, () => { sel.clear(); renderAll(); });
  if (k === 'vetted' || k === 'review') { ids.forEach((id) => save(id, { status: k })); toast(`${ids.length} marked ${k === 'vetted' ? 'vetted' : 'to review'}`); sel.clear(); renderAll(); return; }
  if (k === 'todo') { ids.forEach((id) => save(id, { todo: true })); toast(`${ids.length} added to To Do`); sel.clear(); renderAll(); return; }
  if (k === 'star') { ids.forEach((id) => save(id, { star: true })); toast(`${ids.length} added to Review / Try out`); sel.clear(); renderAll(); return; }
  if (k === 'del') askDelete(ids.map(byId).filter(Boolean)).then((ok) => ok && deleteItems(ids));
});


$('#scrim').addEventListener('click', (e) => {
  if (e.target.id === 'scrim' || e.target.closest('[data-close]')) return requestCloseAdd();
  if (e.target.id === 'aDraftClear') { clearDraft(); resetAdd(); renderPicks(); renderThumbs(); $('#aTitle').focus(); return; }
  const r = e.target.closest('[data-rm]');
  if (r) { const s = staged.splice(+r.dataset.rm, 1)[0]; if (s) URL.revokeObjectURL(s.url); renderThumbs(); }
});
$('#aSave').onclick = submitAdd;
$('#gateForm').addEventListener('submit', (e) => { e.preventDefault(); ownerLogin($('#gatePw').value); });
$('#gateGuest').onclick = guestMode;
document.addEventListener('click', (e) => {
  if (e.target.closest && e.target.closest('[data-switch]')) showGate();
  if (e.target.closest && e.target.closest('[data-logout]')) logOut();
});
$('#aConfirm').addEventListener('click', (e) => {
  const b = e.target.closest('[data-conf]');
  if (!b && e.target.id !== 'aConfirm') return;
  const k = b ? b.dataset.conf : 'keep';
  if (k === 'keep') return fadeOut($('#aConfirm'), () => { $('#aConfirm').hidden = true; $('#aTitle').focus(); });
  $('#aConfirm').hidden = true;
  if (k === 'discard') { clearDraft(); resetAdd(); }
  else saveDraft();
  closeAdd();
  if (k === 'close') toast('Draft kept. Open Quick add to pick up where you left off');
});
// Autosave the draft on every change inside Quick add
$('#scrim').addEventListener('input', saveDraft);
for (const id of ['#aTypes', '#aFolders', '#aStar', '#aTodo']) $(id).addEventListener('click', saveDraft);
// Shortcuts sheet
const openKeys = () => { $('#keys').hidden = false; setTimeout(() => $('#keys [data-keys-close]').focus(), 0); };
const closeKeys = () => fadeOut($('#keys'), () => { $('#keys').hidden = true; });
$('#keys').addEventListener('click', (e) => { if (e.target.id === 'keys' || e.target.closest('[data-keys-close]')) closeKeys(); });
// Search: a clear button, and Esc clears before it leaves the field
const syncSearch = () => { const has = !!$('#q').value; $('#qClear').hidden = !has; $('#qKbd').hidden = has; };
$('#q').addEventListener('input', syncSearch);
$('#qClear').onclick = () => { $('#q').value = ''; st.q = ''; syncSearch(); renderHead(); renderFacets(); renderGrid(); $('#q').focus(); };
$('#q').addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; e.stopPropagation(); if ($('#q').value) $('#qClear').click(); else $('#q').blur(); });
/* + Add: add a resource, or make a folder right where you are */
function newFolderHome() {
  const f = st.folder && fById(st.folder);
  if (f) return { parent: f.id, tab: '', label: `inside ${f.name}` };
  if (TYPES[st.view]) return { parent: '', tab: st.view, label: `in ${TYPES[st.view]}` };
  return { parent: '', tab: '', label: st.view === 'home' ? 'on Home' : 'in Folders' };
}
$('#addBtn').onclick = (e) => {
  e.stopPropagation();
  if (!canEdit()) return openAdd();
  if ($('#pop').classList.contains('open') && popCtx.from === 'add') return closePop();
  popCtx = { from: 'add' };
  const where = newFolderHome();
  openPop(`<button data-addpick="item">${I('plus')}<span class="ap-l">Add a resource</span><span class="kbd">⌘K</span></button><button data-addpick="folder">${I('folder')}<span class="ap-l">New folder</span><span class="ap-w">${esc(where.label)}</span></button>`, e.currentTarget);
  const p = $('#pop'), r = e.currentTarget.getBoundingClientRect();
  p.style.left = Math.max(8, r.right - p.offsetWidth) + 'px';
};
$('#pop').addEventListener('click', (e) => {
  const b = e.target.closest('[data-addpick]');
  if (!b) return;
  e.stopPropagation();
  if (b.dataset.addpick === 'item') { closePop(); return openAdd(); }
  const where = newFolderHome();
  $('#pop').innerHTML = `<div class="ap-new"><input class="field" id="apName" placeholder="Folder name" aria-label="New folder name" maxlength="60"><p class="ap-w">Goes ${esc(where.label)}. Press Enter</p></div>`;
  const inp = $('#apName');
  inp.focus();
  inp.addEventListener('keydown', async (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Escape') return closePop();
    if (ev.key !== 'Enter') return;
    const name = inp.value.trim();
    if (!name) return;
    closePop();
    const f = await addFolder(name, where.parent, where.tab);
    if (!f) return;
    if (st.view === 'home' && Array.isArray(homePins)) setPins([...homePins, 'f:' + f.id]);
    toast(`Made ${f.name}`);
  });
}, true);
$('#fab').onclick = () => openAdd();
// On a phone the whole photo box opens the camera roll / camera
$('#drop').addEventListener('click', (e) => { if (!e.target.closest('label, input')) $('#aFiles').click(); });
for (const id of ['#aStar', '#aTodo']) $(id).onclick = () => setTog(id, !isTog(id));
$('#aTypes').onclick = (e) => { const b = e.target.closest('[data-pick-type]'); if (b) { addPick.type = b.dataset.pickType; renderPicks(); } };
$('#aFolders').onclick = (e) => { const b = e.target.closest('[data-pick-folder]'); if (b) { addPick.folder = b.dataset.pickFolder; renderPicks(); } };
$('#aTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); $('#aLinks').focus(); } });
$('#aLinks').addEventListener('input', (e) => { const t = e.target; t.style.height = ''; t.style.height = Math.min(t.scrollHeight + 2, 200) + 'px'; });
$('#aFiles').onchange = (e) => { addStaged([...e.target.files]); e.target.value = ''; };
const dz = $('#drop');
dz.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); dz.classList.add('hot'); });
dz.addEventListener('dragleave', () => dz.classList.remove('hot'));
dz.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); dz.classList.remove('hot'); addStaged([...e.dataTransfer.files]); });

const dr = $('#drawer');
dr.addEventListener('click', async (e) => {
  const tocB = e.target.closest('[data-toc]');
  if (tocB) { e.preventDefault(); return jumpToHeading(+tocB.dataset.toc); }
  // Clicking the note's text opens it full screen to edit (links inside still open)
  if (openId && !editingBody && e.target.closest('#dBody .md') && !e.target.closest('a')) { const it0 = byId(openId); if (it0) return enterDoc(it0); }
  const b = e.target.closest('button');
  if (!b || !openId) return;
  const it = byId(openId);
  if (!it) return;
  const d = b.dataset;
  if (d.d === 'close') return closeDetail();
  if (d.d === 'refile') { refile(it.id); return toast('Re-filing…'); }
  if (d.d === 'star') return save(it.id, { star: !it.star });
  if (d.d === 'todo') return save(it.id, { todo: !it.todo });
  if (d.d === 'shot') { enqueue('preview', it.id, 'screenshot'); return toast('Taking a new screenshot…'); }
  if (d.d === 'del') return askDelete([it]).then((ok) => ok && deleteItems([it.id]));
  if (d.d === 'copy') return copyLink(it);
  if (d.d === 'prev' || d.d === 'next') return stepDetail(d.d === 'next' ? 1 : -1);
  if (d.d === 'edit') return enterDoc(it);
  if (d.d === 'full') return setFull(!dFull);
  if (d.d === 'move') return openMoveMenu(b, [it.id]);
  if (d.d === 'donebody' && rteUploading($('#dBodyIn'))) return toast('One moment, an image is still uploading');
  if (d.d === 'cancelbody') { editingBody = false; bodyEnter = true; exitDoc(); renderDetail(); return; }
  if (d.d === 'donebody') {
    const a = $('#dBodyIn'), v = a.dataset.dirty ? rteMd(a) : it.body || '';
    editingBody = false; bodyEnter = true; exitDoc();
    if (v !== (it.body || '')) { save(it.id, { body: v }); toast('Note saved'); } else renderDetail();
    return;
  }
  if (d.ds) return save(it.id, { status: d.ds });
  if (d.dd || d.dp) {
    const key = d.dd ? 'disciplines' : 'platforms', v = d.dd || d.dp, cur = new Set(it[key] || []);
    cur.has(v) ? cur.delete(v) : cur.add(v);
    return save(it.id, { [key]: [...cur] });
  }
  if (d.rmm !== undefined) { const m = [...(it.media || [])]; m.splice(+d.rmm, 1); save(it.id, { media: m }); }
});
dr.addEventListener('change', async (e) => {
  const t = e.target, it = byId(openId);
  if (!it) return;
  if (t.id === 'dTitle') save(it.id, { title: t.value.trim().slice(0, 120) });
  else if (t.id === 'dSum') save(it.id, { summary: t.value.trim() });
  else if (t.id === 'dTags') save(it.id, { tags: [...new Set(t.value.split(',').map(slug).filter(Boolean))].slice(0, 12) });
  else if (t.id === 'dPat') save(it.id, { pattern: t.value.trim().slice(0, 40) });
  else if (t.id === 'dUrl') {
    const u = t.value.trim();
    if (u && !/^https?:\/\//i.test(u)) return toast('Links need to start with https://');
    await save(it.id, { url: u, preview: u ? 'pending' : 'none' });
    if (u && !(byId(it.id).media || []).length) enqueue('preview', it.id);
  }
  else if (t.id === 'dType') save(it.id, { type: t.value, typeLocked: true, ...(Array.isArray(it.tabs) ? { tabs: [...new Set([...it.tabs.filter((x) => x !== it.type), t.value])] } : {}) });
  else if (t.id === 'dFolder') save(it.id, { folder: t.value, folderLocked: true });
  else if (t.id === 'dFiles') {
    toast('Uploading…');
    try { const add = await uploadFiles([...t.files]); if (add.length) save(it.id, { media: [...(it.media || []), ...add] }); } catch {}
  }
});

document.addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') || !!(document.activeElement && document.activeElement.isContentEditable);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { if (!canEdit()) return; e.preventDefault(); if (loaded) openAdd(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && $('#scrim').classList.contains('open')) { e.preventDefault(); submitAdd(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && editingBody && $('#dBodyIn')) { e.preventDefault(); $('#drawer [data-d="donebody"]').click(); return; }
  if (!$('#gate').hidden) return;
  if (e.key === '/' && !typing) { e.preventDefault(); $('#q').focus(); return; }
  const modal = $('#scrim').classList.contains('open') || !$('#keys').hidden;
  if (!typing && !modal && !e.metaKey && !e.ctrlKey && !e.altKey && loaded) {
    if (e.key === '?') { e.preventDefault(); return openKeys(); }
    if (e.key === 'h' || e.key === 'H') { e.preventDefault(); return startInspo(); }
    if (e.key === '[') { e.preventDefault(); return toggleCollapseAll(); }
    if ((e.key === 'n' || e.key === 'N') && canEdit()) { e.preventDefault(); return openAdd(); }
    if (openId && (e.key === 'j' || e.key === 'ArrowDown')) { e.preventDefault(); return stepDetail(1); }
    if (openId && (e.key === 'k' || e.key === 'ArrowUp')) { e.preventDefault(); return stepDetail(-1); }
    if (openId && e.key === 'o') { const it = byId(openId); if (it && isHttps(it.url)) window.open(it.url, '_blank', 'noopener'); return; }
    if (openId && e.key === 'c') return copyLink(byId(openId));
    if (openId && e.key === 'f') return setFull(!dFull);
    if (openId && e.key === 'e') { const it = byId(openId); if (it) return enterDoc(it); }
  }
  if (e.key === 'Escape' && editingBody && $('#drawer').classList.contains('docmode')) {
    const b = $('#drawer [data-d="donebody"]'); if (b) { e.preventDefault(); return b.click(); }
  }
  if (e.key === 'Escape') {
    if (!$('#keys').hidden) return closeKeys();
    if (!$('#aConfirm').hidden) return fadeOut($('#aConfirm'), () => { $('#aConfirm').hidden = true; $('#aTitle').focus(); });
    if ($('#pop').classList.contains('open')) return closePop();
    if ($('#scrim').classList.contains('open')) return requestCloseAdd();
    if (openId && !typing) return closeDetail();
    if (sel.size && !typing) { sel.clear(); renderGrid(); renderBulk(); }
  }
});
document.addEventListener('paste', (e) => {
  const cd = e.clipboardData;
  if (!cd || !loaded) return;
  const files = [...cd.files].filter((f) => /^(image|video)\//.test(f.type)), inModal = $('#scrim').classList.contains('open');
  if (files.length) { e.preventDefault(); if (inModal) addStaged(files); else if (st.view === 'shots') saveShots(files); else saveDropped(files); return; }
  if (inModal || (e.target.closest && e.target.closest('input,textarea,[contenteditable]'))) return;
  const t = (cd.getData('text') || '').trim();
  const links = linksIn(t);
  if (links.length) { e.preventDefault(); quickSave(links); }
});
let dragDepth = 0, innerDrag = false;
// Links dragged from another tab or the address bar count, but not this page's own cards and links
const dragTypes = (e) => [...((e.dataTransfer && e.dataTransfer.types) || [])];
const hasFiles = (e) => dragTypes(e).includes('Files');
const canDrop = (e) => loaded && canEdit() && (hasFiles(e) || (!innerDrag && dragTypes(e).includes('text/uri-list')));
document.addEventListener('dragstart', () => { innerDrag = true; });
document.addEventListener('dragend', () => { innerDrag = false; });
document.addEventListener('dragenter', (e) => { if (!canDrop(e)) return; dragDepth++; $('#dropov').classList.add('on'); });
document.addEventListener('dragleave', (e) => { if (!canDrop(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('#dropov').classList.remove('on'); });
document.addEventListener('dragover', (e) => { if (canDrop(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
document.addEventListener('drop', (e) => {
  if (!canDrop(e)) return;
  e.preventDefault(); dragDepth = 0; $('#dropov').classList.remove('on');
  const f = [...e.dataTransfer.files];
  if (f.length) {
    if (st.view === 'shots') return saveShots(f);
    // Dropped on a folder (sidebar or a Home card) or the To Do / Review tab: it goes there
    const z = e.target.closest && e.target.closest('[data-drop], [data-open-folder]');
    const t = !z ? {} : z.dataset.openFolder ? { folder: z.dataset.openFolder } : z.dataset.drop === '__todo' ? { todo: true } : z.dataset.drop === '__star' ? { star: true } : z.dataset.drop && !z.dataset.drop.startsWith('__') ? { folder: z.dataset.drop } : {};
    return saveDropped(f, t);
  }
  const uris = e.dataTransfer.getData('text/uri-list').split(/\r?\n/).filter((l) => l && !l.startsWith('#'));
  const links = linksIn(uris.join(' ') || e.dataTransfer.getData('text/plain'));
  if (links.length) quickSave(links);
});
addEventListener('hashchange', () => { if (location.hash === '#inspo') { if (loaded) openInspo(); return; } const was = { folder: st.folder, view: st.view }; if (closeInspo()) { readHash(); renderAll(); return; } readHash(); renderAll(); arrive(was); });

/* ---------- inspo (inspo.js) ---------- */
initInspo({ esc, I, safeSrc, isHttps, fchain, inFolders, toast, items: () => items, closed: setHash, savePicks: (body) => (canEdit() ? api('/api/picks', { method: 'POST', body }) : Promise.reject(new Error('view only'))) });
let wantInspo = false; // pressed before the library had loaded: opens as soon as it has
function startInspo() {
  if (!loaded) { wantInspo = true; return; }
  if (openId) closeDetail();
  try { history.replaceState(null, '', '#inspo'); } catch {}
  openInspo();
}

/* ---------- start ---------- */
async function refresh() {
  // Adds the starter library on first visit, and any new starter items later (once each).
  await api('/api/seed', { method: 'POST' }).catch(() => {});
  const r = await api('/api/items');
  items = r.items || [];
  folders = r.folders || [];
  loaded = true;
  renderAll();
  queueBackgroundWork();
}
async function boot() {
  renderAll();
  let s;
  try { s = await api('/api/session'); } catch { $('#grid').innerHTML = '<div class="empty"><b>Can’t reach the server</b>Check your connection and refresh.</div>'; return; }
  cfg = s;
  try { homePins = (await api('/api/settings')).settings.home; } catch {}
  document.body.classList.toggle('readonly', !canEdit());
  if (s.locked && !s.canEdit) {
    // A saved password that no longer works (e.g. it was changed) asks again
    if (editKey()) { try { localStorage.removeItem(EDIT_KEY_STORE); } catch {} setRole(''); }
    if (role() !== 'guest') showGate(role() === 'owner' ? 'Please enter the password again' : '');
  }
  if (!canEdit() && !$('#voBadge')) $('#title').insertAdjacentHTML('afterend', '<button type="button" class="vo-badge" id="voBadge" data-switch title="You can browse and open links. Owner? Click to log in.">View only</button>');
  try { await refresh(); }
  catch (e) { $('#grid').innerHTML = `<div class="empty"><b>Your library couldn’t load</b>${esc(e.message || '')}</div>`; }
}
const bootInspo = location.hash === '#inspo';
readHash();
boot().then(() => { if ((bootInspo || wantInspo) && loaded) startInspo(); });

/* ---------- glass orb cursor (mouse and trackpad only) ---------- */
if (matchMedia('(pointer: fine)').matches && matchMedia('(hover: hover)').matches) {
  const root = document.documentElement, orb = $('#orb');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('orb-on');
  let x = -100, y = -100, tx = -100, ty = -100, s = 1, down = false;
  const move = (e) => {
    tx = e.clientX; ty = e.clientY;
    orb.classList.add('live');
    const t = e.target;
    if (!t || !t.closest) return;
    orb.classList.toggle('hide', !!t.closest('input:not([type=checkbox]):not([type=file]),textarea,[contenteditable]'));
  };
  addEventListener('pointermove', move, { passive: true });
  addEventListener('dragover', move, { passive: true });
  addEventListener('pointerdown', () => { down = true; });
  addEventListener('pointerup', () => { down = false; });
  document.addEventListener('pointerleave', () => orb.classList.remove('live'));
  const loop = () => {
    const k = still ? 1 : 0.3;
    x += (tx - x) * k; y += (ty - y) * k;
    const target = down ? 0.85 : 1;
    s += (target - s) * (still ? 1 : 0.22);
    orb.style.transform = `translate3d(${x - 13}px, ${y - 13}px, 0) scale(${s.toFixed(3)})`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

$('#titleMenu').addEventListener('click', (e) => { e.stopPropagation(); const f = st.folder && fById(st.folder); if (!f) return; popCtx = { from: 'head' }; openPop(folderPop(f), e.currentTarget); });
$('#title').addEventListener('click', () => { if (st.folder && canEdit() && fById(st.folder)) renameInPlace(st.folder, $('#title')); });
