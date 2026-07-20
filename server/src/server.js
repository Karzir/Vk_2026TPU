// server.js — вход: node:http (REST + статика) и ws (реальное время) на одном порту.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from './api.js';
import { mountArena } from './arena.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api')) return handleApi(req, res);

  // раздача собранного клиента (для продакшена); SPA-fallback на index.html
  if (!fs.existsSync(dist)) { res.writeHead(404); return res.end('Клиент не собран (web/dist отсутствует)'); }
  let file = path.join(dist, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

mountArena(server);

const PORT = process.env.PORT || 3003;
server.listen(PORT, () => console.log(`NeonPulse server: http://localhost:${PORT}`));
