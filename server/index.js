// 커타 서버: public/ 정적 파일 + 방 웹소켓(/ws)을 한 포트에서
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { attachHub } from './hub.js';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};
const ZIP = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.webmanifest']);
const files = new Map();
async function load(file) {
  if (files.has(file)) return files.get(file);
  let f = null;
  try {
    const body = await readFile(file);
    const ext = extname(file), z = ZIP.has(ext) && body.length > 1024 ? gzipSync(body, { level: 9 }) : null;
    f = { body, gz: z, type: TYPES[ext] || 'application/octet-stream',
      etag: 'W/"' + createHash('sha1').update(body).digest('base64url').slice(0, 16) + '"' };
  } catch {}
  if (f && process.env.NODE_ENV === 'production') files.set(file, f);
  return f;
}

const server = http.createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (path === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  if (path === '/stats') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); return res.end(JSON.stringify(hub.counts())); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (path.endsWith('/')) path += 'index.html';
  const file = join(root, normalize(path));
  if (!file.startsWith(root) || file.includes('\0')) { res.writeHead(403); return res.end(); }
  const f = await load(file);
  if (!f) { res.writeHead(404); return res.end(); }
  const gz = f.gz && /gzip/.test(req.headers['accept-encoding'] || '');
  const head = {
    'content-type': f.type,
    'cache-control': /\.(jpg|webp|png|mp3|m4a|woff2)$/.test(file) ? 'public, max-age=604800' : 'no-cache',
    etag: f.etag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff',
  };
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, head); return res.end(); }
  const body = gz ? f.gz : f.body;
  if (gz) head['content-encoding'] = 'gzip';
  head['content-length'] = body.length;
  res.writeHead(200, head);
  res.end(req.method === 'HEAD' ? undefined : body);
});

const hub = attachHub(server, { path: '/ws' });
const PORT = Number(process.env.PORT) || 8790;
server.listen(PORT, () => console.log(`커타 서버 :${PORT}`));

// Render 무료는 15분 무요청이면 잠든다. 한국 시간 07~02시에는 10분마다 깨워 둔다
const SELF = process.env.RENDER_EXTERNAL_URL;
// 무료 시간(작업 공간 전체 월 750시간)을 아끼려고 기본은 끔. KEEP_AWAKE=1일 때만 낮에 스스로 깨운다
if (SELF && process.env.KEEP_AWAKE === '1') setInterval(() => {
  const h = (new Date().getUTCHours() + 9) % 24;
  if (h >= 7 || h < 2) fetch(SELF + '/healthz').catch(() => {});
}, 10 * 60 * 1000).unref();
