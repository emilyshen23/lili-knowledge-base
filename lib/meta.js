// Reads a web page's title, description, preview image and a slice of its text.
export const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const decode = (s) =>
  String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .trim();

export async function fetchMeta(url) {
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ok: false };
    const type = res.headers.get('content-type') || '';
    if (!type.includes('html')) return { ok: true, contentType: type };
    const html = (await res.text()).slice(0, 1_000_000);
    const meta = (key) => {
      const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i'));
      if (!tag) return '';
      const c = tag[0].match(/content=("([^"]*)"|'([^']*)')/i);
      return decode(c ? c[2] ?? c[3] : '');
    };
    let image = meta('og:image') || meta('og:image:url') || meta('twitter:image') || meta('twitter:image:src');
    if (image) {
      try { image = new URL(image, res.url || url).href; } catch { image = ''; }
    }
    const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const text = decode(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    ).replace(/\s+/g, ' ').slice(0, 2500);
    return {
      ok: true,
      title: (meta('og:title') || decode(titleTag ? titleTag[1] : '')).slice(0, 200),
      description: (meta('og:description') || meta('description') || meta('twitter:description')).slice(0, 500),
      siteName: meta('og:site_name').slice(0, 80),
      image: /^https?:\/\//.test(image) ? image : '',
      text,
    };
  } catch {
    return { ok: false };
  }
}

// X often leaves the picture out of a post's page. Its embed data (what embedded posts use)
// has the photo, or the still frame of a video.
export async function postImage(url) {
  const id = (String(url).match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/i) || [])[1];
  if (!id) return '';
  try {
    const token = ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
    const res = await fetch(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=${token}&lang=en`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return '';
    const post = await res.json();
    const m = (post.mediaDetails || [])[0];
    const src = (m && m.media_url_https) || (post.video && post.video.poster) || '';
    return /^https:\/\/pbs\.twimg\.com\//.test(src) ? src : '';
  } catch {
    return '';
  }
}
