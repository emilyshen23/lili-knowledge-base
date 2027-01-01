// POST ?id=…&mode=auto|screenshot|og — gets a preview image for a link and saves it as the card image.
// &image=… uses a given picture instead, for X posts, whose pages often leave theirs out.
// &video=… adds a post's video, so the card moves; the current picture stays as its still.
// Portfolios and people get a real screenshot first; everything else tries the page's share image first.
import { json, fail, param, route } from '../lib/http.js';
import { store } from '../lib/db.js';
import { domain, folderChain } from '../lib/model.js';
import { fetchMeta } from '../lib/meta.js';
import { screenshot, keepImage, keepVideo, NO_SCREENSHOT } from '../lib/preview.js';
import { deleteFiles, mediaUrls } from '../lib/blob.js';

export const POST = route(async (request) => {
  const id = param(request, 'id');
  const mode = param(request, 'mode') || 'auto';
  if (!id) return fail('Missing id');
  const db = await store();
  const item = await db.get('items', id);
  if (!item) return fail('Item not found', 404);
  if (!/^https?:\/\//i.test(item.url || '')) {
    const updated = await db.patch('items', id, { preview: 'none' });
    return json({ item: updated });
  }

  const clip = param(request, 'video') || '';
  if (clip) {
    if (!/^https:\/\/(video\.twimg\.com|dms\.licdn\.com)\//.test(clip)) return fail('Only videos from X and LinkedIn posts can be used here');
    const [first, ...others] = item.media || [];
    const poster = first && (first.kind === 'video' ? first.poster : first.url);
    const url = await keepVideo(clip, `${id}-clip`);
    if (!url) return fail('Couldn’t get that video', 502);
    const updated = await db.patch('items', id, { media: [{ url, kind: 'video', ...(poster ? { poster } : {}), source: 'og' }, ...others], preview: 'done' });
    if (first && first.kind === 'video') await deleteFiles([first.url]);
    return json({ item: updated });
  }

  const folders = await db.list('folders');
  const portfolio = item.type === 'person' || folderChain(folders, item.folder).some((f) => /portfolio/i.test(f.name));
  const canShoot = !NO_SCREENSHOT.test(domain(item.url));
  let steps = mode === 'screenshot' ? ['shot'] : mode === 'og' ? ['og'] : portfolio ? ['shot', 'og'] : ['og', 'shot'];
  if (!canShoot) steps = steps.filter((s) => s !== 'shot');
  if (!steps.length) steps = ['og'];

  let url = null;
  let source = null;
  let rateLimited = false;
  const given = param(request, 'image') || '';
  if (given) {
    if (!/^https:\/\/pbs\.twimg\.com\//.test(given)) return fail('Only pictures from X posts can be used here');
    url = await keepImage(given, `${id}-og`);
    if (!url) return fail('Couldn’t get that picture', 502);
    source = 'og';
    steps = [];
  }
  for (const step of steps) {
    if (step === 'og') {
      const page = await fetchMeta(item.url);
      if (page.image) url = await keepImage(page.image, `${id}-og`);
      if (url) source = 'og';
    } else {
      const shot = await screenshot(item.url);
      if (shot.rateLimited) rateLimited = true;
      if (shot.url) url = await keepImage(shot.url, `${id}-shot`);
      if (url) source = 'screenshot';
    }
    if (url) break;
  }

  if (!url) {
    // Rate-limited screenshots stay "pending" so the app tries again on a later visit.
    const updated = await db.patch('items', id, { preview: rateLimited ? 'pending' : 'none' });
    return json({ item: updated, rateLimited });
  }

  const old = (item.media || []).filter((m) => m.source === 'og' || m.source === 'screenshot');
  const rest = (item.media || []).filter((m) => m.source !== 'og' && m.source !== 'screenshot');
  const updated = await db.patch('items', id, { media: [{ url, kind: 'image', source }, ...rest], preview: 'done' });
  await deleteFiles(mediaUrls(old));
  return json({ item: updated, rateLimited });
});
