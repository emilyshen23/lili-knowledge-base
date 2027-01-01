// Look back: the whole library as a card drawer, newest at the front. Scroll to flip back
// through time, filter by what it is, open a card to read why it was saved, and pull a few
// out to hand to an AI agent. Read only: nothing here changes the library.
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const KINDS = { reference: 'References', tool: 'Tools', learning: 'Learnings' };
const DEPTH = 13; // how many cards you can see behind the front one

let x = null; // helpers handed over by app.js
let el = null, cards = [], shown = [], kind = null, isOpen = false;
let pos = 0, vel = 0, target = 0, openId = null, raf = 0, last = 0, snap = 0, geo = null, railHover = null, frontId = null;
const pulled = [];

/* ---------- what goes in the drawer ---------- */
// Notes about people stay out of this view entirely: it's made to be shown to others.
function kindOf(it) {
  const chains = x.inFolders(it).map((id) => x.fchain(id));
  const names = chains.flat().map((f) => f.name).join(' / ');
  const portfolio = /portfolio/i.test(names) || (it.tags || []).includes('portfolio');
  if (chains.some((c) => c[0] && c[0].tab === 'person') && !portfolio) return null;
  // To-dos and bare one-line ideas aren't something learned yet
  if (it.todo || (it.type === 'idea' && !plain(it.body || '') && !(it.media || []).length)) return null;
  if (it.type === 'person') return portfolio || (it.folder && (it.media || []).length) ? 'reference' : null;
  if (it.type === 'workflow' || it.type === 'idea' || /learning/i.test(names)) return 'learning';
  if (it.type === 'reference' || portfolio || /\bdecks?\b/i.test(names)) return 'reference';
  if (/design resources|\btools?\b/i.test(names)) return 'tool';
  return /portfolio|deck|video/i.test(it.title || '') ? 'reference' : 'learning';
}
const plain = (s) => x.stripSpacing(s).replace(/!\[[^\]]*\]\([^)]*\)(\{[^}]*\})?/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\{\/?\w+\}|\*\*\*?|`/g, '').replace(/^#+\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim();
// Links saved without a title are named after their site; her own comment says more
function titleOf(it) {
  const t = (it.title || '').trim(), own = plain(it.summary || it.body || '').split('\n')[0];
  return (!t || t === it.source) && own ? own.slice(0, 90) : t || 'Untitled';
}
function whyOf(it) {
  const s = plain(it.summary || ''), b = plain(it.body || ''), t = titleOf(it);
  if (it.type === 'person') return s || (b.length <= 200 ? b : '');
  return [...new Set([s, b])].filter((v) => v && v !== t).join('\n\n');
}
function thumb(it) {
  const m = (it.media || [])[0];
  return m ? x.safeSrc(m.kind === 'video' ? m.poster : m.url) : '';
}
const isNote = (it) => !thumb(it) && plain(it.body || '').length > 0 && it.type !== 'person';
const dayKey = (ts) => new Date(ts).toDateString();
const dayShort = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const dayLong = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
function agoText(ts) {
  const a = new Date(), b = new Date(ts);
  const d = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5);
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`;
}

/* ---------- markup ---------- */
function cardHtml(c) {
  const { it } = c, src = thumb(it), note = isNote(it);
  const body = src ? `<img data-src="${src}" alt="" draggable="false">`
    : note ? `<div class="doc lb-doc">${x.md(it.body)}</div>`
    : `<div class="lb-plate"><p>${x.esc(titleOf(it))}</p>${it.source ? `<span>${x.esc(it.source)}</span>` : ''}</div>`;
  return `<article class="lb-card ${note ? 'paper' : ''}" data-id="${x.esc(it.id)}">
    <div class="lb-tab"></div>
    <div class="lb-face"><div class="lb-strip"><b>${x.esc(titleOf(it))}</b><span class="lb-dom">${x.esc(it.source || '')}</span><button type="button" class="lb-pull" data-lb="pull" tabindex="-1">Pull</button></div>
    <div class="lb-body">${body}</div><div class="lb-shade"></div></div></article>`;
}
function build() {
  el = document.createElement('section');
  el.className = 'lb';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Look back');
  el.innerHTML = `<button type="button" class="btn lb-close" data-lb="close" title="Back to library (Esc)">${x.I('x')}Close</button>
  <div class="lb-info"><h2 class="lb-date"></h2><p class="lb-ago"></p>
    <div class="lb-kinds" role="group" aria-label="Show only">${Object.entries(KINDS).map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="false"><span>${n}</span><i></i></button>`).join('')}</div></div>
  <div class="lb-stage"><div class="lb-world"></div><div class="lb-none" hidden>Nothing here yet</div></div>
  <aside class="lb-panel" aria-live="polite"></aside>
  <div class="lb-rail" role="slider" tabindex="0" aria-label="Position in time" aria-valuemin="1"><div class="lb-tip"></div></div>
  <div class="lb-tray" aria-label="Pulled cards"><div class="lb-minis"></div><span class="lb-n"></span><button type="button" class="btn" data-lb="clear">Clear</button><button type="button" class="btn primary" data-lb="copy">Copy for agent</button></div>
  <div class="lb-brief" hidden><div class="lb-brief-top"><b>Copied. Paste into Claude or Codex</b><button type="button" class="xbtn" data-lb="brief-x" aria-label="Close">${x.I('x')}</button></div><pre></pre></div>`;
  document.body.appendChild(el);
  wire();
}
function load() {
  cards = x.items().map((it) => ({ it, kind: kindOf(it) })).filter((c) => c.kind).sort((a, b) => (b.it.createdAt || 0) - (a.it.createdAt || 0));
  const world = $('.lb-world', el);
  world.innerHTML = cards.map(cardHtml).join('');
  [...world.children].forEach((n, i) => {
    const c = cards[i];
    Object.assign(c, { n, shade: $('.lb-shade', n), img: $('img', n), slot: i, lift: 0, out: 0, vis: null });
    n.style.display = 'none';
  });
  for (let i = pulled.length - 1; i >= 0; i--) if (!cards.some((c) => c.it.id === pulled[i])) pulled.splice(i, 1);
}
// Works out who is showing, their order, the day tabs, and the rail
function arrange() {
  shown = cards.filter((c) => !kind || c.kind === kind);
  shown.forEach((c, i) => { c.at = i; if (c.out > 0.6) c.slot = i; });
  cards.forEach((c) => { c.gone = !shown.includes(c); });
  let prev = '', di = -1;
  for (const c of shown) {
    const k = dayKey(c.it.createdAt), t = $('.lb-tab', c.n);
    if (k !== prev) { di++; prev = k; t.textContent = dayShort(c.it.createdAt); t.style.left = `${54 + (di % 4) * 10.5}%`; c.first = true; } else c.first = false;
    t.hidden = !c.first;
  }
  el.querySelectorAll('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
  $('.lb-none', el).hidden = shown.length > 0;
  drawRail();
}
function drawRail() {
  const rail = $('.lb-rail', el), h = rail.clientHeight, n = shown.length, gap = Math.min(18, n > 1 ? h / (n - 1) : 0);
  rail.querySelectorAll('.lb-tick, .lb-day').forEach((t) => t.remove());
  rail.dataset.gap = gap;
  const top = (h - gap * (n - 1)) / 2;
  rail.dataset.top = top;
  let lastY = -99, html = '';
  shown.forEach((c, i) => {
    const y = top + i * gap;
    html += `<i class="lb-tick" style="top:${y.toFixed(1)}px"></i>`;
    if (c.first && y - lastY >= 17) { html += `<span class="lb-day" style="top:${y.toFixed(1)}px">${dayShort(c.it.createdAt)}</span>`; lastY = y; }
  });
  rail.insertAdjacentHTML('afterbegin', html);
  const ticks = rail.querySelectorAll('.lb-tick');
  shown.forEach((c, i) => { c.tick = ticks[i]; c.tick.classList.toggle('pulled', pulled.includes(c.it.id)); });
  rail.setAttribute('aria-valuemax', String(n));
}

/* ---------- motion ---------- */
function measure() {
  const W = innerWidth, H = innerHeight, small = W < 900;
  const w = Math.round(small ? Math.min(W - 76, 520) : Math.min(W * 0.47, H * 0.84, 860)), h = Math.round(w * 0.68);
  const panel = small ? 0 : 340;
  const big = small ? 1 : clamp(Math.min((W - panel - 150) / w, (H - 190) / h), 1, 1.5);
  const cx = small ? W / 2 - 18 : W * 0.56, base = small ? H * 0.70 : H * 0.82;
  geo = { W, H, w, h, small, big, cx, base, ox: small ? 0 : (48 + (W - panel - 96) ) / 2 - cx, oy: small ? -H * 0.16 : (H / 2 - 24 + (h * big) / 2) - base };
  const world = $('.lb-world', el);
  world.style.cssText = `left:${cx}px;top:${base}px;--w:${w}px;--h:${h}px`;
}
function wake() { if (!raf && isOpen) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(0.032, (now - last) / 1000), quick = still();
  last = now;
  let busy = false;
  // The drawer follows the target like something with a bit of weight
  if (quick) { pos = target; vel = 0; } else {
    const a = (target - pos) * 150 - vel * 23;
    vel += a * dt; pos += vel * dt;
    if (Math.abs(target - pos) < 0.0008 && Math.abs(vel) < 0.004) { pos = target; vel = 0; } else busy = true;
  }
  const ease = quick ? 1 : 1 - Math.exp(-dt * 13);
  const toward = (c, k, to) => { const d = to - c[k]; if (Math.abs(d) < 0.0008) c[k] = to; else { c[k] += d * ease; busy = true; } };
  const anyOpen = openId ? 1 : 0;
  el._dim = el._dim ?? 0;
  const dd = anyOpen - el._dim; if (Math.abs(dd) < 0.001) el._dim = anyOpen; else { el._dim += dd * ease; busy = true; }
  for (const c of cards) {
    if (!c.gone) toward(c, 'slot', c.at);
    toward(c, 'out', c.gone ? 1 : 0);
    toward(c, 'lift', c.it.id === openId ? 1 : 0);
    place(c);
  }
  rails();
  const f = shown[clamp(Math.round(pos), 0, Math.max(0, shown.length - 1))];
  if ((f && f.it.id) !== frontId) { frontId = f ? f.it.id : null; info(f); }
  raf = busy ? requestAnimationFrame(frame) : 0;
}
function place(c) {
  const d = c.slot - pos;
  const on = c.lift > 0.002 || (c.out < 0.995 && d > -1 && d < DEPTH);
  if (on !== c.vis) { c.vis = on; c.n.style.display = on ? '' : 'none'; }
  if (!on) return;
  if (c.img && !c.img.src) c.img.src = c.img.dataset.src;
  let y, z, r, o = 1, sh;
  if (d >= 0) {
    // Behind: each card peeks out above the one in front, closer together with distance
    y = -geo.h * 0.9 * (1 - Math.pow(0.9, d)) ; z = -d * 62; r = 7;
    sh = Math.min(0.86, d * 0.085); o = clamp(DEPTH - d, 0, 1);
  } else {
    // In front of now: tips over toward you and out of the drawer
    const t = -d; y = t * geo.h * 0.16; z = t * 40; r = 7 - t * t * 92; sh = 0; o = clamp((1 - t) * 2.2, 0, 1);
  }
  y += c.out * geo.h * 0.9; o *= 1 - c.out;
  const l = c.lift, k = el._dim * (1 - l);
  y += k * geo.h * 0.28; sh = mix(sh, 1, k * 0.94); o *= 1 - k;
  const s = mix(1, geo.big, l);
  c.n.style.transform = `translate3d(${mix(0, geo.ox, l).toFixed(2)}px,${mix(y, geo.oy, l).toFixed(2)}px,${mix(z, 2, l).toFixed(2)}px) rotateX(${mix(r, 0, l).toFixed(3)}deg) scale(${s.toFixed(4)})`;
  c.n.style.opacity = mix(o, 1, l).toFixed(3);
  c.n.style.zIndex = String(Math.round(l > 0.02 ? 9999 : 5000 - d * 10));
  c.shade.style.opacity = mix(sh, 0, l).toFixed(3);
  c.n.classList.toggle('front', Math.abs(d) < 0.5 && !c.gone);
}
function rails() {
  const rail = $('.lb-rail', el), gap = +rail.dataset.gap || 1, hover = railHover;
  shown.forEach((c, i) => {
    const a = Math.exp(-Math.pow((i - pos) * 1.1, 2)), b = hover == null ? 0 : Math.exp(-Math.pow(((i - hover) * gap) / 26, 2)) * 0.62;
    const v = Math.max(a, b);
    c.tick.style.transform = `scaleX(${(0.26 + v * 0.74).toFixed(3)})`;
    c.tick.style.opacity = (0.36 + v * 0.64).toFixed(3);
  });
}
function info(f) {
  const now = f ? f.it.createdAt : 0;
  $('.lb-date', el).textContent = f ? dayLong(now) : '';
  $('.lb-ago', el).textContent = f ? agoText(now) : '';
  // What the library held by that point
  el.querySelectorAll('[data-kind]').forEach((b) => { $('i', b).textContent = cards.filter((c) => c.kind === b.dataset.kind && (!f || c.it.createdAt <= now)).length; });
  const rail = $('.lb-rail', el);
  if (f) { rail.setAttribute('aria-valuenow', String(f.at + 1)); rail.setAttribute('aria-valuetext', `${titleOf(f.it)}, ${dayLong(now)}`); }
}
function to(i) { target = clamp(i, 0, Math.max(0, shown.length - 1)); wake(); }
function step(n) { const i = clamp(Math.round(target) + n, 0, shown.length - 1); to(i); if (openId && shown[i]) openCard(shown[i]); }

/* ---------- open a card ---------- */
function openCard(c) {
  const { it } = c, why = isNote(it) ? '' : whyOf(it), link = x.isHttps(it.url);
  openId = it.id; to(c.at);
  el.classList.add('opened');
  cards.forEach((k) => k.n.classList.toggle('open', k === c));
  const p = $('.lb-panel', el);
  p.innerHTML = `<h3>${x.esc(titleOf(it))}</h3><p class="lb-meta">${x.esc([KINDS[c.kind].slice(0, -1), dayLong(it.createdAt)].join(', '))}</p>
  ${why ? `<div class="lb-why">${x.esc(why)}</div>` : ''}${(it.tags || []).length ? `<div class="lb-tags">${it.tags.filter((t) => t !== 'portfolio').slice(0, 5).map((t) => `<span class="tag">${x.esc(t)}</span>`).join('')}</div>` : ''}
  <div class="lb-acts"><button type="button" class="btn primary" data-lb="pull">${pulled.includes(it.id) ? 'Put back' : 'Pull'} <span class="kbd">P</span></button>${link ? `<a class="btn" href="${x.esc(it.url)}" target="_blank" rel="noopener noreferrer">Visit ${x.esc(it.source)}</a>` : ''}<button type="button" class="btn" data-lb="edit">Show in library</button></div>`;
  wake();
}
function closeCard() { openId = null; el.classList.remove('opened'); cards.forEach((k) => k.n.classList.remove('open')); wake(); }

/* ---------- pull cards out for an agent ---------- */
function pull(c) {
  if (!c) return;
  const id = c.it.id, i = pulled.indexOf(id);
  hideBrief();
  if (i >= 0) { pulled.splice(i, 1); tray(); return; }
  const from = $('.lb-body', c.n).getBoundingClientRect();
  pulled.push(id);
  tray();
  const mini = $(`.lb-mini[data-id="${CSS.escape(id)}"]`, el);
  if (!mini || still() || !mini.animate) return;
  const a = mini.getBoundingClientRect(), fly = mini.cloneNode(true);
  fly.className = 'lb-mini lb-fly';
  fly.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
  el.appendChild(fly);
  mini.style.opacity = '0';
  const dx = from.left + from.width / 2 - a.left - a.width / 2, dy = from.top + from.height / 2 - a.top - a.height / 2, s = from.width / a.width;
  fly.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${s})`, borderRadius: '2px' },
    { transform: `translate(${dx * 0.55}px,${dy - 46}px) scale(${mix(1, s, 0.42)})`, offset: 0.42 },
    { transform: 'none' },
  ], { duration: 560, easing: 'cubic-bezier(.3,.7,.2,1)' }).finished.catch(() => {}).then(() => { fly.remove(); mini.style.opacity = ''; });
}
function tray() {
  const t = $('.lb-tray', el), list = pulled.map((id) => cards.find((c) => c.it.id === id)).filter(Boolean);
  t.classList.toggle('on', list.length > 0);
  if (list.length) {
    $('.lb-minis', el).innerHTML = list.map((c) => { const s = thumb(c.it); return `<button type="button" class="lb-mini ${s ? '' : 'txt'}" data-id="${x.esc(c.it.id)}" data-lb="mini" title="${x.esc(titleOf(c.it))}">${s ? `<img src="${s}" alt="${x.esc(titleOf(c.it))}">` : `<span>${x.esc(titleOf(c.it))}</span>`}</button>`; }).join('');
    $('.lb-n', el).textContent = `${list.length} pulled`;
  }
  for (const c of cards) {
    const on = pulled.includes(c.it.id);
    c.n.classList.toggle('is-pulled', on);
    $('.lb-pull', c.n).textContent = on ? 'Pulled' : 'Pull';
    if (c.tick) c.tick.classList.toggle('pulled', on);
  }
  const b = $('.lb-panel [data-lb="pull"]', el);
  if (b && openId) b.firstChild.textContent = pulled.includes(openId) ? 'Put back ' : 'Pull ';
}
function briefText() {
  const list = pulled.map((id) => cards.find((c) => c.it.id === id)).filter(Boolean);
  return `Use these ${list.length === 1 ? 'notes from my library' : `${list.length} things from my library`} as context.\n\n` + list.map((c, i) => {
    const why = whyOf(c.it), img = thumb(c.it), m = (c.it.media || [])[0];
    return [`${i + 1}. ${titleOf(c.it)} (${KINDS[c.kind].slice(0, -1).toLowerCase()})`, x.isHttps(c.it.url) ? `   Link: ${c.it.url}` : '', img && m ? `   Image: ${new URL(m.kind === 'video' ? m.poster : m.url, location.href).href}` : '', why ? `   ${c.kind === 'learning' ? 'Note' : 'Why I saved it'}:${why.includes('\n') ? '\n   ' : ' '}${why.replace(/\n/g, '\n   ')}` : ''].filter(Boolean).join('\n');
  }).join('\n\n');
}
const hideBrief = () => { $('.lb-brief', el).hidden = true; };
async function copyBrief() {
  const text = briefText();
  try { await navigator.clipboard.writeText(text); } catch { x.toast('Couldn’t copy. Allow clipboard access and try again'); return; }
  const b = $('.lb-brief', el);
  $('pre', b).textContent = text;
  b.hidden = false; $('pre', b).scrollTop = 0;
}

/* ---------- input ---------- */
const front = () => (openId ? cards.find((c) => c.it.id === openId) : shown[clamp(Math.round(target), 0, shown.length - 1)]);
function filter(k) {
  const keep = front();
  kind = kind === k ? null : k;
  if (openId) closeCard();
  arrange();
  // Stay at the same moment in time, whatever is now showing
  let i = keep ? shown.findIndex((c) => c.it.createdAt <= keep.it.createdAt) : 0;
  if (i < 0) i = shown.length - 1;
  pos = target = Math.max(0, i); vel = 0;
  frontId = undefined;
  // Cards slide from where they were, measured from the new front
  const old = keep ? keep.slot : 0;
  cards.forEach((c) => { c.slot += pos - old; });
  wake();
}
function wire() {
  el.addEventListener('click', (e) => {
    // A mouse click shouldn't leave a button focused, or Enter would press it again
    if (e.detail && document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
    const k = e.target.closest('[data-kind]');
    if (k) return filter(k.dataset.kind);
    const b = e.target.closest('[data-lb]'), a = b && b.dataset.lb, n = e.target.closest('.lb-card');
    const c = n && cards.find((v) => v.n === n);
    if (a === 'close') return close();
    if (a === 'pull') return pull(c || front());
    if (a === 'copy') return copyBrief();
    if (a === 'clear') { pulled.length = 0; hideBrief(); return tray(); }
    if (a === 'brief-x') return hideBrief();
    if (a === 'mini') { const m = cards.find((v) => v.it.id === b.dataset.id); if (m) { if (m.gone) filter(null); openCard(m); } return; }
    if (a === 'edit') { const id = openId; close(); x.show(id); return; }
    if (c) { if (c.it.id === openId) return; if (c === front() && !openId) openCard(c); else if (openId) closeCard(); else to(c.at); return; }
    if (openId && !e.target.closest('.lb-panel, .lb-tray, .lb-rail, .lb-brief')) closeCard();
  });
  el.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.target.closest('.lb-brief, .lb-panel') || (openId && e.target.closest('.lb-card.open.paper'))) return;
    e.preventDefault();
    if (openId) return;
    const px = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 30 : 1);
    target = clamp(target + clamp(px, -240, 240) * 0.011, 0, Math.max(0, shown.length - 1));
    clearTimeout(snap);
    snap = setTimeout(() => to(Math.round(target)), 130);
    wake();
  }, { passive: false });
  // Touch: drag up or down to flip
  const stage = $('.lb-stage', el);
  let ty = null, t0 = 0;
  stage.addEventListener('touchstart', (e) => { if (!openId) { ty = e.touches[0].clientY; t0 = target; } }, { passive: true });
  stage.addEventListener('touchmove', (e) => { if (ty != null) { target = clamp(t0 + (ty - e.touches[0].clientY) / 46, 0, shown.length - 1); wake(); } }, { passive: true });
  stage.addEventListener('touchend', () => { if (ty != null) { ty = null; to(Math.round(target)); } });
  // Rail: hover to peek, press and drag to scrub
  const rail = $('.lb-rail', el), tip = $('.lb-tip', el);
  let down = false;
  const at = (e) => clamp((e.clientY - rail.getBoundingClientRect().top - +rail.dataset.top) / (+rail.dataset.gap || 1), 0, Math.max(0, shown.length - 1));
  const peek = (e) => {
    railHover = at(e);
    const c = shown[Math.round(railHover)];
    if (c) { tip.textContent = titleOf(c.it); tip.style.top = `${+rail.dataset.top + Math.round(railHover) * +rail.dataset.gap}px`; tip.classList.add('on'); }
    if (down) { target = railHover; if (openId) closeCard(); }
    if (!raf) rails();
    if (down) wake();
  };
  rail.addEventListener('pointerdown', (e) => { down = true; rail.setPointerCapture(e.pointerId); peek(e); });
  rail.addEventListener('pointermove', peek);
  const up = () => { if (down) { down = false; to(Math.round(target)); } };
  rail.addEventListener('pointerup', up);
  rail.addEventListener('pointercancel', up);
  rail.addEventListener('pointerleave', () => { if (down) return; railHover = null; tip.classList.remove('on'); if (!raf) rails(); });
}
// Runs before the library's own shortcuts while this view is open
document.addEventListener('keydown', (e) => {
  if (!isOpen || !$('#gate').hidden) return;
  if (e.metaKey || e.ctrlKey || e.altKey) { if (e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  const k = e.key, on = document.activeElement, press = (k === 'Enter' || k === ' ') && on && on.matches('button, a') && el.contains(on);
  if (k === 'Tab') { // keep focus inside
    const f = [...el.querySelectorAll('button:not([tabindex="-1"]), a[href], [tabindex="0"]')].filter((n) => n.offsetParent && getComputedStyle(n).visibility !== 'hidden');
    if (f.length) { const i = f.indexOf(on), n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i + 1) % f.length; e.preventDefault(); f[n].focus(); }
  } else if (press) { e.stopImmediatePropagation(); return; }
  else if (k === 'Escape') { if (!$('.lb-brief', el).hidden) hideBrief(); else if (openId) closeCard(); else close(); }
  else if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'j') step(1);
  else if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'k') step(-1);
  else if (k === 'PageDown') step(10);
  else if (k === 'PageUp') step(-10);
  else if (k === 'Home') step(-9999);
  else if (k === 'End') step(9999);
  else if (k === 'Enter' || k === ' ') { if (openId) closeCard(); else if (front()) openCard(front()); }
  else if (k === 'p' || k === 'P') pull(front());
  else if (k === 'c' || k === 'C') { if (pulled.length) copyBrief(); }
  else { e.stopImmediatePropagation(); return; }
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
addEventListener('resize', () => { if (isOpen) { measure(); drawRail(); wake(); } });

/* ---------- open and close ---------- */
export function initLookback(helpers) { x = helpers; }
export const lookbackOpen = () => isOpen;
export function openLookback() {
  if (isOpen || !x) return;
  if (!el) build();
  isOpen = true; kind = null; openId = null; frontId = undefined; railHover = null;
  el.classList.remove('opened', 'closing');
  el.hidden = false; el._dim = 0;
  document.documentElement.classList.add('lb-on');
  load(); measure(); arrange(); tray(); hideBrief();
  // Opens a few weeks back and riffles forward to now
  target = 0; vel = 0; pos = still() ? 0 : Math.min(9, Math.max(0, shown.length - 1));
  el._back = document.activeElement;
  if (el._back && el._back.blur) el._back.blur();
  wake();
  // Fetch the rest quietly so flipping fast never shows an empty card
  const rest = cards.filter((c) => c.img), pump = () => { const c = rest.shift(); if (!c || !isOpen) return; const i = new Image(); i.onload = i.onerror = pump; i.src = c.img.dataset.src; };
  for (let i = 0; i < 5; i++) pump();
}
export function closeLookback() { if (isOpen) close(true); }
function close(fromHash) {
  isOpen = false; cancelAnimationFrame(raf); raf = 0; clearTimeout(snap);
  document.documentElement.classList.remove('lb-on');
  el.classList.add('closing');
  setTimeout(() => { if (!isOpen) { el.hidden = true; $('.lb-world', el).innerHTML = ''; } }, still() ? 0 : 200);
  if (fromHash !== true) x.closed();
}
