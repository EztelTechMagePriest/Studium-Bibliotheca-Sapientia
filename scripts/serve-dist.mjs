// Serves dist/ with the headers from vercel.json, the production hosts swapped for the local
// stack's, on port 5173 (the origin the local API allows). Used by check-csp and lighthouse.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';

export function localEnv() {
  return Object.fromEntries(
    readFileSync('.env', 'utf8')
      .split('\n')
      .filter((line) => /^\w+=/.test(line))
      .map((line) =>
        line
          .split(/=(.*)/s)
          .slice(0, 2)
          .map((s) => s.trim()),
      ),
  );
}

export function serveDist(port = 5173) {
  const env = localEnv();
  const api = new URL(env.VITE_API_URL).origin;
  const supabase = new URL(env.VITE_SUPABASE_URL);
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const headers = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));
  headers['Content-Security-Policy'] = headers['Content-Security-Policy']
    .replaceAll('https://studium-bibliotheca-sapientia-api.vercel.app', api)
    .replaceAll('wss://obbgainyvvpdemmqzefq.supabase.co', `ws://${supabase.host}`)
    .replaceAll('https://obbgainyvvpdemmqzefq.supabase.co', supabase.origin);

  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.webp': 'image/webp',
    '.png': 'image/png',
  };
  return createServer((req, res) => {
    const path = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname));
    // files inside dist only; anything else gets the app (the SPA rewrite)
    const file =
      path.startsWith('dist') && existsSync(path) && extname(path)
        ? path
        : join('dist', 'index.html');
    // hashed assets can be cached for good, as Vercel does
    const cache = file.includes(`assets`)
      ? { 'Cache-Control': 'public, max-age=31536000, immutable' }
      : {};
    // text is compressed, as Vercel does; fonts and images are compressed already
    const text =
      ['.html', '.js', '.css', '.svg'].includes(extname(file)) &&
      /\bbr\b/.test(req.headers['accept-encoding'] ?? '');
    const body = readFileSync(file);
    res.writeHead(200, {
      ...headers,
      ...cache,
      ...(text && { 'Content-Encoding': 'br', Vary: 'Accept-Encoding' }),
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    });
    res.end(text ? brotliCompressSync(body) : body);
  }).listen(port);
}
