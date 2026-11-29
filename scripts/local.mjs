// Run the whole library on your own computer: `npm run local`, then open http://localhost:3000
// No install, database or Vercel account needed. Your data saves to .local/library.json and
// your uploads/previews to .local/files/. Put ANTHROPIC_API_KEY=... in a .env.local file
// next to package.json to turn on Claude filing.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Read .env.local (KEY=value lines) without any package.
const envFile = join(root, '.env.local');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
// Local mode always uses local storage, even if .env.local was pulled from Vercel.
delete process.env.VERCEL_ENV;
delete process.env.VERCEL;
if (!process.argv.includes('--use-cloud')) {
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.BLOB_READ_WRITE_TOKEN;
}
process.env.LOCAL_DATA_FILE = join(root, '.local', 'library.json');
process.env.LOCAL_FILES_DIR = join(root, '.local', 'files');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT || 3000);

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5).replace(/[^a-z]/g, '');
      const file = join(root, 'api', name + '.js');
      if (!existsSync(file)) { res.writeHead(404); return res.end(); }
      const handler = (await import(file))[req.method];
      if (!handler) { res.writeHead(405); return res.end(); }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
      const r = await handler(new Request(url, { method: req.method, headers: req.headers, body }));
      const headers = {};
      r.headers.forEach((v, k) => (headers[k] = v));
      res.writeHead(r.status, headers);
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const base = rel.startsWith('local-files/') ? join(root, '.local', 'files') : join(root, 'public');
    const file = normalize(join(base, rel.replace(/^local-files\//, '')));
    if (!file.startsWith(base)) { res.writeHead(403); return res.end(); }
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(e);
    res.writeHead(e.code === 'ENOENT' ? 404 : 500);
    res.end(e.code === 'ENOENT' ? 'Not found' : 'Server error');
  }
}).listen(port, () => {
  console.log(`\n  Your library is running → http://localhost:${port}\n`);
  console.log(`  Data:   .local/library.json`);
  console.log(`  Claude: ${process.env.ANTHROPIC_API_KEY ? 'on' : 'off (add ANTHROPIC_API_KEY to .env.local to turn it on)'}`);
  console.log(`  Stop:   Ctrl+C\n`);
});
