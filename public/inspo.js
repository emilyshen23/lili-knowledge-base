// Inspo: a pictures-only way to gather visual references for an AI agent. Flip between pages,
// heart what you like, press Send: everything you hearted gathers over the button and is pulled in.
// While you write the note they come to the centre, lettered, so the note can say "A" or "B".
// "Send" copies them to the clipboard and saves them, with your note, as the latest picks, which
// Claude can read through api/mcp.js. Nothing here changes the library itself.
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3C7 16.4 3.5 13.2 3.5 9.2A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.4c0 4-3.5 7.2-8.5 11.1z"/></svg>';
// Placed about one scroll down the wall, so they're easy to find when showing this to someone
const PLANTED = ['seed-v5-globe', 'seed-v5-circular', 'seed-v5-streak'];
const MAX_FLY = 24; // pictures in the air at once; any beyond this are still sent

let x = null, el = null, isOpen = false, busy = false, pages = [], page = 0, pool = [];
const loved = [], shape = new Map();
const picked = () => loved.map((id) => pool.find((p) => p.it.id === id)).filter(Boolean);
// A, B … Z, AA, AB: the same letters on screen, in the copied text and in what Claude reads
const letter = (i) => (i > 25 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

/* ---------- what shows, and on which page ---------- */
const thumb = (it) => { const m = (it.media || [])[0]; return m ? x.safeSrc(m.kind === 'video' ? m.poster : m.url) : ''; };
const clip = (it) => { const m = (it.media || [])[0]; return m && m.kind === 'video' ? x.safeSrc(m.url) : ''; };
function facts(it) {
  const chains = x.inFolders(it).map((id) => x.fchain(id)), names = chains.flat().map((f) => f.name).join(' / ');
  const portfolio = /portfolio/i.test(names) || (it.tags || []).includes('portfolio');
  // Notes about people stay out: this view is made to be shown to others
  const personal = !portfolio && (chains.some((c) => c[0] && c[0].tab === 'person') || (it.type === 'person' && !it.folder));
  return { portfolio, personal, motion: /motion|microinteraction/i.test(names) || (it.disciplines || []).includes('motion'), names };
}
function gather() {
  pool = x.items().filter((it) => thumb(it) && it.type !== 'workflow').map((it) => ({ it, src: thumb(it), clip: clip(it), ...facts(it) })).filter((p) => !p.personal).sort((a, b) => (b.it.createdAt || 0) - (a.it.createdAt || 0));
  const tool = (p) => !p.portfolio && /design resources|\btools?\b/i.test(p.names) && p.it.type !== 'reference';
  pages = [['All', () => true], ['Saved', (p) => !p.portfolio && !tool(p)], ['Portfolios', (p) => p.portfolio], ['Motion', (p) => p.motion], ['Tools', tool]]
    .map(([name, test]) => ({ name, list: pool.filter(test) })).filter((p) => p.list.length);
}

/* ---------- markup ---------- */
function build() {
  el = document.createElement('section');
  el.className = 'in';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Inspo');
  el.innerHTML = `<header class="in-top"><div class="brand in-brand"><div class="logo">E</div><div class="mode" role="group" aria-label="View"><button type="button" data-in="close" aria-pressed="false" title="Library (Esc)">Library</button><button type="button" aria-pressed="true">Inspo</button></div></div><nav class="in-tabs" aria-label="Pages"></nav></header>
  <div class="in-scroll"><div class="in-wall"></div></div>
  <div class="in-dim"></div>
  <div class="in-stage"></div>
  <canvas class="in-gl" aria-hidden="true"></canvas>
  <div class="in-dock"><div class="in-fan"></div><div class="in-rings" aria-hidden="true"></div>
    <div class="in-bar"><div class="in-note"><textarea rows="1" maxlength="2000" placeholder="Type how you want references to be used" aria-label="How you want the references to be used"></textarea></div>
    <button type="button" class="in-send" data-in="send"><span class="in-a">${HEART}<b class="in-n">0</b><span>Send to agent</span></span><span class="in-b"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.6 4.6L19 7.5"/></svg><span>Sent to agent</span></span></button></div>
    <p class="in-next">Copied. Paste it in your agent</p></div>
  <div class="in-live" role="status"></div>`;
  document.body.appendChild(el);
  const field = $('.in-note textarea', el), held = $('.in-dock', el);
  field.addEventListener('focus', stage);
  // Switching to another window keeps them up: only moving on inside the page puts them back
  held.addEventListener('focusout', () => setTimeout(() => { if (staged && !busy && !held.contains(document.activeElement)) unstage(); }));
  // Keep typing while pressing a picture or Send
  el.addEventListener('mousedown', (e) => { if (staged && !e.target.closest('.in-note')) e.preventDefault(); });
  new ResizeObserver(fitStage).observe($('.in-bar', el));
  el.addEventListener('click', (e) => {
    if (busy || e.target.closest('.in-note')) return;
    if (staged && !e.target.closest('.in-dock')) { if (!e.target.closest('.in-card')) { field.blur(); unstage(); } return; }
    if (e.detail && !staged && document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
    const b = e.target.closest('[data-in]'), t = e.target.closest('[data-id]'), p = e.target.closest('[data-page]');
    if (p) return show(+p.dataset.page);
    if (b) return b.dataset.in === 'close' ? close() : send();
    if (t) love(t.dataset.id);
  });
}
const columns = () => clamp(Math.round((innerWidth - 40) / 360), 2, 5);
// Pictures read across in rows, so a row number says how far down the page something sits
function plant(all, cols) {
  const put = PLANTED.map((id) => all.find((p) => p.it.id === id)).filter(Boolean), list = all.filter((p) => !put.includes(p));
  const row = Math.ceil((innerHeight - 64) / (((innerWidth - 40) / cols) * 0.63 + 12));
  const spots = [row * cols + 1, row * cols + Math.min(cols, 4) - 1, (cols > 2 ? row : row + 1) * cols + (cols > 2 ? 2 : 0)].sort((a, b) => a - b);
  put.forEach((p, i) => list.splice(Math.min(spots[i], list.length), 0, p));
  return list;
}
function show(i) {
  if (!pages.length) return;
  page = (i + pages.length) % pages.length;
  $('.in-tabs', el).innerHTML = pages.map((p, n) => `<button type="button" data-page="${n}" ${n === page ? 'aria-current="page"' : ''}>${x.esc(p.name)}</button>`).join('');
  const wall = $('.in-wall', el);
  const cols = el._cols = columns(), list = plant(pages[page].list, cols), stacks = Array.from({ length: cols }, () => '');
  list.forEach((p, n) => { stacks[n % cols] += `<button type="button" class="in-tile" data-id="${x.esc(p.it.id)}" aria-pressed="${loved.includes(p.it.id)}" aria-label="${x.esc(p.it.title || 'Untitled')}"><img src="${p.src}" alt="" crossorigin="anonymous" decoding="async" draggable="false">${p.clip && !still() ? `<video data-src="${p.clip}" crossorigin="anonymous" muted loop playsinline preload="none" aria-hidden="true"></video>` : ''}<i class="in-heart">${HEART}</i></button>`; });
  quiet();
  wall.innerHTML = stacks.map((h) => `<div class="in-col">${h}</div>`).join('');
  // Pages are separate collections with no order to them, so they simply fade
  if (!still()) wall.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  $('.in-scroll', el).scrollTop = 0;
  watchClips(wall);
  settle(wall);
}
// Moving references play while they're on screen and stop when they leave it. They start loading
// a little before you reach them, and the still picture stays until the first frame is ready.
let eyes = [];
function quiet() { eyes.forEach((o) => o.disconnect()); eyes = []; if (el) el.querySelectorAll('.in-tile video').forEach((v) => v.pause()); }
function watchClips(wall) {
  const clips = [...wall.querySelectorAll('video')], root = $('.in-scroll', el);
  if (!clips.length) return;
  const near = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => { if (isIntersecting && !v.src) { v.preload = 'auto'; v.src = v.dataset.src; } }), { root, rootMargin: '700px 0px' });
  const seen = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => {
    if (!isIntersecting) return v.pause();
    if (!v.src) v.src = v.dataset.src;
    v.play().catch(() => {});
  }), { root, threshold: 0.25 });
  eyes = [near, seen];
  clips.forEach((v) => { v.muted = true; v.addEventListener('playing', () => v.classList.add('on'), { once: true }); near.observe(v); seen.observe(v); });
}
// The frame a clip is showing right now, so a flying copy matches what you see
function frameOf(tile) {
  const v = tile && $('video.on', tile);
  if (!v || !v.videoWidth) return null;
  const s = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c;
}
// Pictures come in all heights, so once they've loaded, slide the placed ones within their
// columns until they all sit just past the first screen. Nothing on screen moves.
async function settle(wall) {
  const line = innerHeight * 1.02, tiles = [...wall.children].flatMap((c) => [...c.children].slice(0, 7));
  await Promise.all(tiles.map((t) => $('img', t).decode().catch(() => {})));
  if (!wall.isConnected || !wall.contains(tiles[0]) || $('.in-scroll', el).scrollTop > 40) return;
  for (const id of PLANTED) {
    const t = $(`.in-tile[data-id="${id}"]`, wall);
    if (!t) continue;
    const col = t.parentElement;
    let y = 64, before = null;
    for (const o of [...col.children].filter((c) => c !== t)) { if (y >= line) { before = o; break; } y += o.offsetHeight + 12; }
    if (t.nextElementSibling !== before) col.insertBefore(t, before);
  }
}

/* ---------- heart ---------- */
function love(id) {
  const i = loved.indexOf(id), tile = $(`.in-tile[data-id="${CSS.escape(id)}"]`, el), p = pool.find((v) => v.it.id === id);
  if (i >= 0) loved.splice(i, 1); else loved.push(id);
  const pic = tile && $('img', tile);
  if (pic && pic.naturalWidth) shape.set(id, pic.naturalWidth / pic.naturalHeight);
  if (tile) {
    tile.setAttribute('aria-pressed', String(i < 0));
    if (i < 0 && !still()) $('.in-heart', tile).animate([{ transform: 'scale(.8)' }, { transform: 'scale(1.1)', offset: 0.5 }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
  }
  dock();
  if (i >= 0 || !tile || still()) return;
  // The first one travels to the button, to show where picks go. After that the card just appears:
  // you heart a lot in a row, and the same flight every time gets in the way.
  const card = $(`.in-fan [data-id="${CSS.escape(id)}"]`, el);
  if (!card) return;
  if (loved.length > 1) { card.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 180, easing: 'ease-out' }); return; }
  const a = $('img', tile).getBoundingClientRect(), b = card.getBoundingClientRect(), fly = frameOf(tile) || document.createElement('img');
  if (fly.tagName === 'IMG') { fly.crossOrigin = 'anonymous'; fly.src = p.src; }
  fly.className = 'in-fly';
  fly.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
  el.appendChild(fly);
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2, s = b.width / a.width;
  card.animate([{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], { duration: 340 });
  const end = () => fly.remove();
  fly.animate([
    { transform: 'none', opacity: 1, easing: 'cubic-bezier(.3,0,.5,1)' },
    { transform: `translate(${dx * 0.3}px,${Math.min(dy * 0.15, 0) - 24}px) scale(${1 + (s - 1) * 0.4})`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.5,0,.7,1)' },
    { transform: `translate(${dx}px,${dy}px) scale(${s})`, opacity: 1 },
  ], { duration: 340 }).finished.then(end, end);
}
function dock() {
  const d = $('.in-dock', el), hand = loved.slice(-5), mid = (hand.length - 1) / 2;
  d.classList.toggle('on', loved.length > 0);
  if (!loved.length && !busy) { $('.in-fan', el).innerHTML = ''; return; }
  const fan = $('.in-fan', el);
  [...fan.children].forEach((c) => { if (!hand.includes(c.dataset.id)) c.remove(); });
  hand.forEach((id, i) => {
    let c = [...fan.children].find((n) => n.dataset.id === id);
    if (!c) { c = document.createElement('img'); c.dataset.id = id; c.alt = ''; c.crossOrigin = 'anonymous'; c.src = pool.find((p) => p.it.id === id).src; c.title = 'Remove'; fan.appendChild(c); }
    c.style.setProperty('--r', `${(i - mid) * 8}deg`); c.style.setProperty('--x', `${(i - mid) * 34}px`); c.style.setProperty('--y', `${Math.abs(i - mid) ** 2 * 3}px`);
  });
  const n = $('.in-n', el);
  n.textContent = loved.length;
}

/* ---------- the stage: what you hearted, lettered, in the centre while you write the note ---------- */
const TOP = 28, LABEL = 36, GAP = 20;
let staged = null;
// Every picture gets the same height, in whichever number of rows makes that height largest
function arrange(ars, W, H) {
  const n = ars.length, sum = [0];
  ars.forEach((a, i) => sum.push(sum[i] + a));
  let best = null, cost = sum.map((v) => v * v), cuts = [sum.map(() => 0)];
  for (let rows = 1; rows <= n; rows++) {
    if (rows > 1) {
      const next = [], cut = [];
      for (let e = 0; e <= n; e++) { next[e] = Infinity; for (let b = rows - 1; b < e; b++) { const c = cost[b] + (sum[e] - sum[b]) ** 2; if (c < next[e]) { next[e] = c; cut[e] = b; } } }
      cost = next; cuts.push(cut);
    }
    const ends = [n];
    for (let k = rows - 1; k > 0; k--) ends.unshift(cuts[k][ends[0]]);
    const lines = ends.map((e, k) => [k ? ends[k - 1] : 0, e]);
    const h = Math.min(620, (H - (rows - 1) * GAP) / rows - LABEL, ...lines.map(([b, e]) => (W - (e - b - 1) * GAP) / (sum[e] - sum[b])));
    if (!best || h > best.h + 1) best = { h, lines };
  }
  const { h, lines } = best, spots = [];
  let y = (H - lines.length * (h + LABEL) - (lines.length - 1) * GAP) / 2;
  for (const [b, e] of lines) {
    let left = (W - (sum[e] - sum[b]) * h - (e - b - 1) * GAP) / 2;
    for (let i = b; i < e; i++) { spots.push({ x: left, y: y + LABEL, w: ars[i] * h, h }); left += ars[i] * h + GAP; }
    y += h + LABEL + GAP;
  }
  return spots;
}
const floor = () => $('.in-bar', el).getBoundingClientRect().top - 24;
function place() {
  const side = innerWidth > 640 ? 48 : 16, H = floor() - TOP;
  staged.H = H; staged.k = 1;
  $('.in-stage', el).style.transform = '';
  arrange(staged.cards.map((c) => c.ar), innerWidth - side * 2, H).forEach((s, i) => {
    const c = staged.cards[i];
    Object.assign(c, { x: s.x + side, y: s.y + TOP, w: s.w, h: s.h });
    c.node.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`;
  });
}
// A longer note makes the box taller, so the pictures ease up out of its way
function fitStage() {
  if (!staged || busy) return;
  staged.k = Math.min(1, (floor() - TOP) / staged.H);
  $('.in-stage', el).style.transform = staged.k < 0.999 ? `scale(${staged.k})` : '';
}
// Puts a card exactly over its small copy in the hand: same crop, same tilt
function toHand(c) {
  const k = staged.k, cx = innerWidth / 2, mini = [...$('.in-fan', el).children].find((n) => n.dataset.id === c.id), box = (mini || $('.in-fan', el)).getBoundingClientRect();
  const s = Math.max(92 / c.w, 68 / c.h), cw = 92 / s, ch = 68 / s, deg = mini ? parseFloat(mini.style.getPropertyValue('--r')) : 0, t = (deg * Math.PI) / 180;
  const px = (c.w / 2) * s, py = (ch / 2) * s;
  const fx = (box.left + box.width / 2 - cx) / k + cx, fy = (box.top + box.height / 2 - TOP) / k + TOP, z = 1 / k;
  const dx = fx - c.x - (px * Math.cos(t) - py * Math.sin(t)) * z, dy = fy - c.y - (px * Math.sin(t) + py * Math.cos(t)) * z;
  c.shot.style.transform = `translate(${dx}px,${dy}px) rotate(${deg}deg) scale(${s * z})`;
  c.shot.style.clipPath = `inset(0 ${(c.w - cw) / 2}px ${c.h - ch}px ${(c.w - cw) / 2}px round ${8 / s}px)`;
  c.shot.style.opacity = mini ? 1 : 0;
}
function stage() {
  const list = picked();
  if (busy || !list.length) return;
  const box = $('.in-stage', el);
  if (staged && !staged.going) return;
  if (staged) { // Called back before they had landed: turn round from wherever they are
    clearTimeout(staged.going); staged.going = 0;
    el.classList.remove('unstaging');
  } else {
    box.innerHTML = list.map((p, i) => `<figure class="in-card" data-id="${x.esc(p.it.id)}"><figcaption>${letter(i)}</figcaption><div class="in-shot"><img src="${p.src}" alt="${x.esc(`Reference ${letter(i)}: ${p.it.title || 'Untitled'}`)}" crossorigin="anonymous" draggable="false">${p.clip && !still() ? `<video src="${p.clip}" crossorigin="anonymous" muted loop playsinline aria-hidden="true"></video>` : ''}</div></figure>`).join('');
    staged = { k: 1, going: 0, cards: [...box.children].map((node, i) => ({ node, id: list[i].it.id, shot: $('.in-shot', node), ar: clamp(shape.get(list[i].it.id) || 1.5, 0.5, 2.6) })) };
    place();
    if (!still()) {
      box.classList.add('set');
      staged.cards.forEach((c, i) => { toHand(c); c.shot.style.setProperty('--d', `${Math.min(i * 25, 150)}ms`); });
      box.offsetWidth; // Start from the hand, not from the centre
      box.classList.remove('set');
    }
    quiet(); // Only the lettered ones move now
    box.querySelectorAll('video').forEach((v) => { v.muted = true; v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.play().catch(() => {}); });
  }
  el.classList.add('staged');
  staged.cards.forEach(({ shot }) => { shot.style.transform = shot.style.clipPath = shot.style.opacity = ''; });
}
function unstage() {
  if (!staged || staged.going) return;
  el.classList.remove('staged');
  if (still()) return clearStage(true);
  staged.cards.forEach(toHand);
  el.classList.add('unstaging');
  staged.going = setTimeout(() => clearStage(true), 290);
}
function clearStage(wake) {
  if (!staged) return;
  clearTimeout(staged.going);
  staged = null;
  el.classList.remove('staged', 'unstaging');
  const box = $('.in-stage', el);
  box.querySelectorAll('video').forEach((v) => { v.pause(); v.removeAttribute('src'); });
  box.innerHTML = ''; box.style.transform = '';
  if (wake && isOpen) watchClips($('.in-wall', el));
}
// Where a hearted picture can be seen right now: on the stage, or else on the wall
const seat = (id) => $(`.in-card[data-id="${CSS.escape(id)}"] .in-shot`, el) || $(`.in-tile[data-id="${CSS.escape(id)}"]`, el);

/* ---------- what the agent gets ---------- */
function brief(list, note) {
  return (note ? `How to use these references: ${note}\n\n` : '') + `Use ${list.length === 1 ? 'this visual reference' : `these ${list.length} visual references`}. Open each image and look at layout, type, colour and motion.${note ? ' The letters in the note match the list.' : ''}\n\n` + list.map((p, i) => {
    const { it } = p, img = new URL(p.src.replace(/&amp;/g, '&'), location.href).href, own = (it.summary || (it.type !== 'person' && it.body) || '').trim();
    return [`${letter(i)}. ${it.title || 'Untitled'}`, `   Image: ${img}`, p.clip ? `   Video: ${new URL(p.clip.replace(/&amp;/g, '&'), location.href).href}` : '', x.isHttps(it.url) ? `   Link: ${it.url}` : '', own && own !== it.title && own.length < 400 ? `   Why I saved it: ${own.replace(/\s+/g, ' ')}` : ''].filter(Boolean).join('\n');
  }).join('\n\n');
}

/* ---------- the pull: each picture is a soft mesh, so it stretches as it goes in ---------- */
const VS = `attribute vec2 uv; uniform vec2 res,from,fromS,to,toS,hole; uniform float a,rot,b; varying vec2 v; varying float q;
vec2 turn(vec2 p,float t){float c=cos(t),s=sin(t);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
void main(){ v=uv; vec2 size=mix(fromS,toS,a), c=mix(from,to,a); vec2 p=c+turn((uv-.5)*size,rot*a);
 // Corners nearest the button leave first, which is what draws the picture out into a tail
 float reach=length(c-hole)+length(size)*.5; float w=clamp(length(p-hole)/max(reach,1.),0.,1.);
 q=clamp(b*1.75-w*.75,0.,1.); q=q*q*(1.6-.6*q);
 p=hole+turn(p-hole,q*1.9)*(1.-q);
 gl_Position=vec4(p/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
const FS = `precision mediump float; uniform sampler2D tex; uniform vec2 px; uniform float fade,r; varying vec2 v; varying float q;
void main(){ vec2 d=abs(v-.5)*px-(px*.5-r); float e=length(max(d,0.))-r; float m=1.-smoothstep(-1.,.6,e);
 vec3 c=texture2D(tex,v).rgb; c=mix(c,vec3(1.),q*q*.35); float o=m*fade*(1.-smoothstep(.9,1.,q)); gl_FragColor=vec4(c*o,o); }`;
function makeGL(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const N = 22, pts = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const q = (a, b) => pts.push(a / N, b / N); q(i, j); q(i + 1, j); q(i, j + 1); q(i, j + 1); q(i + 1, j); q(i + 1, j + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, 'uv'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = {}; for (const n of ['res', 'from', 'fromS', 'to', 'toS', 'hole', 'a', 'rot', 'b', 'px', 'fade', 'r']) u[n] = gl.getUniformLocation(pr, n);
  return { gl, u, count: pts.length / 2 };
}
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src.replace(/&amp;/g, '&'); });
// Shrinks a picture for the animation and finds a colour from it for the ripple
function shrink(img, ar) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  // Very long or wide ones are cropped on the stage, so they start out cropped the same way
  const w = ar ? Math.min(W, H * ar) : W, h = ar ? Math.min(H, W / ar) : H;
  const s = Math.min(1, 720 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  c.getContext('2d').drawImage(img, (W - w) / 2, 0, w, h, 0, 0, c.width, c.height);
  const k = document.createElement('canvas'); k.width = k.height = 12;
  const g = k.getContext('2d'); g.drawImage(c, 0, 0, 12, 12);
  const d = g.getImageData(0, 0, 12, 12).data;
  let best = [225, 225, 225], top = 22;
  for (let i = 0; i < d.length; i += 4) { const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); if (sat > top) { top = sat; best = [d[i], d[i + 1], d[i + 2]]; } }
  const lift = 235 / Math.max(...best, 1);
  return { c, color: `rgb(${best.map((v) => Math.round(Math.min(255, v * lift))).join(',')})` };
}
function ring(color, big) {
  const r = document.createElement('i');
  r.style.borderColor = color;
  $('.in-rings', el).appendChild(r);
  const end = () => r.remove();
  r.animate([{ transform: 'scale(1)', opacity: big ? 0.9 : 0.75 }, { transform: big ? 'scale(1.5,2.6)' : 'scale(1.25,1.8)', opacity: 0 }], { duration: big ? 560 : 420, easing: 'cubic-bezier(.1,.7,.3,1)' }).finished.then(end, end);
}
// One small lettered picture of the whole set, so Claude can see everything at a glance
async function sheetOf(list) {
  const some = list.slice(0, 20), cols = Math.min(4, Math.ceil(Math.sqrt(some.length))), cw = some.length < 3 ? 440 : 300, ch = Math.round(cw * 0.8), gap = 10, lab = 26;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = cols * (cw + gap) + gap; c.height = Math.ceil(some.length / cols) * (ch + lab + gap) + gap;
  g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '600 18px sans-serif';
  const pics = await Promise.all(some.map((p) => frameOf(seat(p.it.id)) || loadImg(p.src).catch(() => null)));
  pics.forEach((im, i) => {
    const x0 = gap + (i % cols) * (cw + gap), y0 = gap + Math.floor(i / cols) * (ch + lab + gap);
    g.fillText(letter(i), x0 + 2, y0 + 18);
    if (!im) return;
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, s = Math.min(cw / w, ch / h);
    g.drawImage(im, x0, y0 + lab, w * s, h * s);
  });
  // Claude takes about 150,000 characters back from a connector, so this has to stay small
  for (const q of [0.8, 0.65, 0.5, 0.35]) { const d = c.toDataURL('image/jpeg', q).split(',')[1]; if (d.length < 110000) return d; }
  return null;
}
async function pull(list) {
  const W = innerWidth, H = innerHeight, cv = $('.in-gl', el), dpr = Math.min(2, devicePixelRatio || 1);
  const air = list.slice(-MAX_FLY);
  const view = { top: 60, bottom: H };
  // Where each one starts: the stage, or its tile if you can see it, otherwise the hand behind the button
  const fan = $('.in-send', el).getBoundingClientRect(), hx = W / 2, hy = fan.top - 20;
  const ready = (await Promise.all(air.map(async (p) => { try { return { p, img: shrink(frameOf(seat(p.it.id)) || await loadImg(p.src), staged && clamp(shape.get(p.it.id) || 1.5, 0.5, 2.6)) }; } catch { return null; } }))).filter(Boolean);
  const kit = el._kit || (el._kit = makeGL(cv));
  if (!kit || !ready.length) throw new Error('no picture animation');
  const { gl, u, count } = kit, n = ready.length, cx = hx, cy = fan.top + fan.height / 2;
  cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height);
  const box = clamp(132 - n * 4, 64, 116), rx = Math.min(W * 0.36, 150 + n * 9), ry = 128;
  const set = ready.map(({ p, img }, i) => {
    const tile = seat(p.it.id), r = tile && $('img', tile).getBoundingClientRect(), seen = r && r.width && r.bottom > view.top && r.top < view.bottom;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img.c);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const ar = img.c.width / img.c.height, k = box / Math.sqrt(ar * 1.0) , size = ar > 1 ? [box, box / ar] : [k * ar * 0.9, k * 0.9];
    return { t, color: img.color, size, seen, tile, from: seen ? [r.left + r.width / 2, r.top + r.height / 2] : [hx, hy], fromS: seen ? [r.width, r.height] : [size[0] * 0.3, size[1] * 0.3], ang: Math.PI * (n > 1 ? 1.08 + (i / (n - 1)) * 0.84 : 1.5), tilt: ((i * 37) % 11 - 5) * 0.035, hit: false };
  });
  set.forEach((s) => { if (s.seen) s.tile.classList.add('away'); });
  el.classList.add('sending');
  const button = $('.in-send', el);
  // About a second in all: this happens every time, so it has to stay out of the way
  const GATHER = 320, HOLD = 20, EACH = 400, GAP = n > 1 ? Math.min(50, 280 / (n - 1)) : 0, t0 = performance.now();
  let kick = 0, kickV = 0, last = t0, left = list.length;
  await new Promise((done) => {
    const frame = (now) => {
      const t = now - t0, dt = Math.min(0.032, (now - last) / 1000); last = now;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      let open = 0;
      gl.uniform2f(u.res, W, H); gl.uniform2f(u.hole, cx, cy);
      set.forEach((s, i) => {
        const g = clamp((t - i * 6) / GATHER, 0, 1), a = 1 - Math.pow(1 - g, 4), b = clamp((t - GATHER - HOLD - i * GAP) / EACH, 0, 1);
        if (b >= 0.86 && !s.hit) { s.hit = true; kickV += 2; ring(s.color); left = Math.max(0, left - 1); $('.in-n', el).textContent = i === n - 1 ? 0 : left; }
        if (b >= 1) return;
        open++;
        const th = s.ang;
        gl.bindTexture(gl.TEXTURE_2D, s.t);
        gl.uniform2f(u.from, ...s.from); gl.uniform2f(u.fromS, ...s.fromS);
        gl.uniform2f(u.to, cx + Math.cos(th) * rx, cy + Math.sin(th) * ry); gl.uniform2f(u.toS, ...s.size);
        gl.uniform1f(u.a, a); gl.uniform1f(u.rot, s.tilt); gl.uniform1f(u.b, b);
        gl.uniform2f(u.px, s.fromS[0] + (s.size[0] - s.fromS[0]) * a, s.fromS[1] + (s.size[1] - s.fromS[1]) * a); gl.uniform1f(u.r, 10); gl.uniform1f(u.fade, s.seen ? 1 : clamp(g * 6, 0, 1));
        gl.drawArrays(gl.TRIANGLES, 0, count);
      });
      // The button swells a little with each one it takes
      kickV += (-kick * 420 - kickV * 20) * dt; kick += kickV * dt;
      button.style.scale = (1 + clamp(kick, -0.06, 0.12)).toFixed(4);
      if (open && isOpen) requestAnimationFrame(frame); else done();
    };
    requestAnimationFrame(frame);
  });
  gl.clear(gl.COLOR_BUFFER_BIT);
  set.forEach((s) => gl.deleteTexture(s.t));
  button.style.scale = '';
}
async function send() {
  if (busy || !loved.length) return;
  const field = $('.in-note textarea', el), note = field.value.trim(), list = picked(), d = $('.in-dock', el), b = $('.in-send', el);
  if (staged && staged.going) clearStage(true);
  busy = true;
  try { await navigator.clipboard.writeText(brief(list, note)); } catch { busy = false; x.toast('Couldn’t copy. Allow clipboard access and try again'); return; }
  field.blur();
  const sheet = await sheetOf(list).catch(() => null);
  const saving = x.savePicks({ ids: list.map((p) => p.it.id), note, sheet, letters: true }).then(() => true, () => false);
  // Fix the width so the button can close to a dot and open again as "Sent"
  const w = b.offsetWidth, wide = $('.in-b', b).offsetWidth + 2;
  b.style.width = `${w}px`;
  if (!still()) { try { await pull(list); } catch { el.classList.add('sending'); } } else el.classList.add('sending');
  if (!isOpen) return reset();
  b.style.width = `${b.offsetHeight}px`; b.classList.add('shut');
  await wait(still() ? 0 : 130);
  const saved = await Promise.race([saving, wait(4000).then(() => false)]);
  if (!isOpen) return reset();
  const next = saved ? 'Saved as your latest picks, and copied' : 'Copied. Paste it in your agent';
  $('.in-next', el).textContent = next;
  ring('#ffffff', true);
  b.classList.add('sent'); b.style.width = `${wide}px`;
  $('.in-live', el).textContent = `Sent to agent. ${next}`;
  loved.length = 0; field.value = '';
  clearStage(true);
  el.querySelectorAll('.in-tile').forEach((t) => t.setAttribute('aria-pressed', 'false'));
  // The wall comes straight back while the button confirms
  el.classList.remove('sending'); el.classList.add('leaving');
  el.querySelectorAll('.away').forEach((t) => t.classList.remove('away'));
  await wait(1500);
  d.classList.remove('on');
  await wait(still() ? 0 : 200);
  reset();
}
function reset() {
  busy = false;
  clearStage(true);
  const b = $('.in-send', el);
  el.classList.remove('sending', 'leaving');
  b.classList.remove('shut', 'sent'); b.style.width = ''; b.style.scale = '';
  $('.in-live', el).textContent = '';
  el.querySelectorAll('.away').forEach((t) => t.classList.remove('away'));
  dock();
}

/* ---------- keys, open and close ---------- */
document.addEventListener('keydown', (e) => {
  if (!isOpen || !$('#gate').hidden) return;
  const on = document.activeElement, k = e.key;
  // Typing the note: only Enter (send), Escape (leave the box) and Tab mean anything else
  if (on && on.matches('.in-note textarea') && k !== 'Tab') {
    e.stopImmediatePropagation();
    if (busy) e.preventDefault();
    else if (k === 'Escape') on.blur();
    else if (k === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) { if (k.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  e.stopImmediatePropagation();
  if (busy) { e.preventDefault(); return; }
  if (k === 'Tab') {
    const f = [...el.querySelectorAll('button, textarea')].filter((n) => n.offsetParent && getComputedStyle(n).visibility !== 'hidden'), i = f.indexOf(on);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); return;
  }
  // On Send with the references up: Escape puts them back, and the wall behind stays put
  if (staged && !staged.going && k !== 'Enter') { if (k === 'Escape') { if (on) on.blur(); unstage(); } return; }
  if (k === 'Escape') close();
  else if (k === 'ArrowRight') show(page + 1);
  else if (k === 'ArrowLeft') show(page - 1);
  else if (/^[1-9]$/.test(k) && pages[k - 1]) show(k - 1);
  else if (k === 'Enter' && !(on && on.matches('button') && el.contains(on))) send();
  else return;
  e.preventDefault();
}, true);
addEventListener('resize', () => {
  if (!isOpen || busy) return;
  if (columns() !== el._cols) { show(page); if (staged) quiet(); }
  if (staged && !staged.going) place();
});
export function initInspo(helpers) { x = helpers; }
export function openInspo() {
  if (isOpen || !x) return;
  if (!el) build();
  isOpen = true; el.hidden = false; el.classList.remove('closing');
  document.documentElement.classList.add('in-on');
  gather();
  for (let i = loved.length - 1; i >= 0; i--) if (!pool.some((p) => p.it.id === loved[i])) loved.splice(i, 1);
  if (document.activeElement) document.activeElement.blur();
  page = 0; show(0); dock();
}
export const inspoBusy = () => isOpen && (busy || loved.length > 0);
export function closeInspo() { if (!isOpen) return false; close(true); return true; }
function close(fromHash) {
  isOpen = false; quiet();
  document.documentElement.classList.remove('in-on');
  el.classList.add('closing');
  setTimeout(() => { if (!isOpen) { el.hidden = true; if (!busy) clearStage(); } }, still() ? 0 : 180);
  if (fromHash !== true) x.closed();
}
