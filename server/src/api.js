// api.js — REST на «голом» node:http: аккаунты ведущих и наборы вопросов (packs).
// Никаких фреймворков — простой ручной роутер с таблицей путей.
import { state, id, stamp, hashPass, verifyPass, grant, hostByToken, playerByToken, snapshot, THEMES } from './state.js';

const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS' });
  res.end(JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve) => {
  let raw = ''; req.on('data', (c) => (raw += c));
  req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } });
});
const publicHost = (h) => ({ id: h.id, email: h.email, nick: h.nick });
const clampSec = (v, def) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(180, Math.max(5, n)) : def; };

const packOut = (p, full = false) => ({
  id: p.id, title: p.title, theme: p.theme, seconds: p.seconds, cut: p.cut,
  rounds: p.rounds.length,
  ...(full ? { rounds: p.rounds } : {}),
});

// Таблица маршрутов: [метод, regexp, обработчик, {auth}]
const routes = [];
const route = (method, pattern, handler, opts = {}) => routes.push({ method, pattern, handler, opts });

route('POST', /^\/api\/host\/signup$/, async (req, res) => {
  const { email = '', nick = '', password = '' } = await readBody(req);
  if (!email.trim() || !nick.trim()) return json(res, 400, { error: 'Укажите почту и имя' });
  if (password.length < 6) return json(res, 400, { error: 'Пароль — от 6 символов' });
  if (state.hosts.some((h) => h.email === email.trim().toLowerCase())) return json(res, 409, { error: 'Почта уже занята' });
  const host = { id: id(), email: email.trim().toLowerCase(), nick: nick.trim(), pass: hashPass(password), createdAt: stamp() };
  state.hosts.push(host); snapshot();
  json(res, 200, { token: grant(host.id, 'host'), host: publicHost(host) });
});

route('POST', /^\/api\/host\/login$/, async (req, res) => {
  const { email = '', password = '' } = await readBody(req);
  const host = state.hosts.find((h) => h.email === email.trim().toLowerCase());
  if (!host || !verifyPass(password, host.pass)) return json(res, 401, { error: 'Неверная почта или пароль' });
  json(res, 200, { token: grant(host.id, 'host'), host: publicHost(host) });
});

route('GET', /^\/api\/host\/me$/, async (req, res, _m, host) => json(res, 200, { host: publicHost(host) }), { auth: true });

// --- Аккаунты игроков (по ТЗ: у участника есть регистрация и личный кабинет) ---
const publicPlayer = (p) => ({ id: p.id, email: p.email, nick: p.nick });

route('POST', /^\/api\/player\/signup$/, async (req, res) => {
  const { email = '', nick = '', password = '' } = await readBody(req);
  if (!email.trim() || !nick.trim()) return json(res, 400, { error: 'Укажите почту и имя' });
  if (password.length < 6) return json(res, 400, { error: 'Пароль — от 6 символов' });
  if (state.players.some((p) => p.email === email.trim().toLowerCase())) return json(res, 409, { error: 'Почта уже занята' });
  const player = { id: id(), email: email.trim().toLowerCase(), nick: nick.trim(), pass: hashPass(password), createdAt: stamp() };
  state.players.push(player); snapshot();
  json(res, 200, { token: grant(player.id, 'player'), player: publicPlayer(player) });
});

route('POST', /^\/api\/player\/login$/, async (req, res) => {
  const { email = '', password = '' } = await readBody(req);
  const player = state.players.find((p) => p.email === email.trim().toLowerCase());
  if (!player || !verifyPass(password, player.pass)) return json(res, 401, { error: 'Неверная почта или пароль' });
  json(res, 200, { token: grant(player.id, 'player'), player: publicPlayer(player) });
});

route('GET', /^\/api\/player\/me$/, async (req, res) => {
  const player = playerByToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!player) return json(res, 401, { error: 'Нужен вход игрока' });
  json(res, 200, { player: publicPlayer(player) });
});

// История и статистика участника
route('GET', /^\/api\/player\/history$/, async (req, res) => {
  const player = playerByToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!player) return json(res, 401, { error: 'Нужен вход игрока' });
  const games = [];
  for (const g of state.history) {
    const row = g.board.find((b) => b.playerId === player.id);
    if (!row) continue;
    games.push({ at: g.at, title: g.title, theme: g.theme, place: row.rank, of: g.board.length, score: row.score, correct: row.correct });
  }
  games.sort((a, b) => b.at - a.at);
  const stats = {
    games: games.length,
    wins: games.filter((x) => x.place === 1).length,
    best: games.reduce((a, x) => Math.max(a, x.score), 0),
    hits: games.reduce((a, x) => a + x.correct, 0),
  };
  json(res, 200, { games, stats });
});
route('GET', /^\/api\/themes$/, async (_req, res) => json(res, 200, THEMES));

// Наборы вопросов
route('GET', /^\/api\/packs$/, async (_req, res, _m, host) =>
  json(res, 200, state.packs.filter((p) => p.hostId === host.id).map((p) => packOut(p))), { auth: true });

route('POST', /^\/api\/packs$/, async (req, res, _m, host) => {
  const { title = '' } = await readBody(req);
  if (!title.trim()) return json(res, 400, { error: 'Название набора обязательно' });
  const pack = { id: id(), hostId: host.id, title: title.trim(), theme: THEMES[0], seconds: 20, cut: true, rounds: [], createdAt: stamp() };
  state.packs.push(pack); snapshot();
  json(res, 200, packOut(pack, true));
}, { auth: true });

const ownPack = (host, pid) => state.packs.find((p) => p.id === pid && p.hostId === host.id);

route('GET', /^\/api\/packs\/([\w-]+)$/, async (_req, res, m, host) => {
  const pack = ownPack(host, m[1]);
  return pack ? json(res, 200, packOut(pack, true)) : json(res, 404, { error: 'Набор не найден' });
}, { auth: true });

route('PUT', /^\/api\/packs\/([\w-]+)$/, async (req, res, m, host) => {
  const pack = ownPack(host, m[1]);
  if (!pack) return json(res, 404, { error: 'Набор не найден' });
  const body = await readBody(req);
  if (body.title?.trim()) pack.title = body.title.trim();
  if (THEMES.includes(body.theme)) pack.theme = body.theme;
  if (body.seconds !== undefined) pack.seconds = clampSec(body.seconds, pack.seconds);
  if (body.cut !== undefined) pack.cut = !!body.cut;
  snapshot();
  json(res, 200, packOut(pack, true));
}, { auth: true });

route('DELETE', /^\/api\/packs\/([\w-]+)$/, async (_req, res, m, host) => {
  const pack = ownPack(host, m[1]);
  if (!pack) return json(res, 404, { error: 'Набор не найден' });
  state.packs = state.packs.filter((p) => p.id !== pack.id); snapshot();
  json(res, 200, { ok: true });
}, { auth: true });

// Полная замена вопросов набора
route('PUT', /^\/api\/packs\/([\w-]+)\/rounds$/, async (req, res, m, host) => {
  const pack = ownPack(host, m[1]);
  if (!pack) return json(res, 404, { error: 'Набор не найден' });
  const body = await readBody(req);
  const list = Array.isArray(body.rounds) ? body.rounds : null;
  if (!list) return json(res, 400, { error: 'Ожидается массив rounds' });
  const clean = [];
  for (const [i, q] of list.entries()) {
    const choices = (Array.isArray(q.choices) ? q.choices : []).map((c) => String(c).trim()).filter(Boolean);
    const right = [...new Set((Array.isArray(q.right) ? q.right : []).map(Number))].filter((r) => r >= 0 && r < choices.length);
    if (!q.prompt?.trim()) return json(res, 400, { error: `Раунд ${i + 1}: пустой вопрос` });
    if (choices.length < 2) return json(res, 400, { error: `Раунд ${i + 1}: минимум 2 варианта` });
    if (!right.length) return json(res, 400, { error: `Раунд ${i + 1}: отметьте верный ответ` });
    if (q.mode !== 'many' && right.length > 1) return json(res, 400, { error: `Раунд ${i + 1}: для «один ответ» отметьте один вариант` });
    clean.push({ prompt: q.prompt.trim(), media: (q.media || '').trim(), mode: q.mode === 'many' ? 'many' : 'one', seconds: q.seconds ? clampSec(q.seconds, pack.seconds) : null, choices, right });
  }
  pack.rounds = clean; snapshot();
  json(res, 200, { ok: true, rounds: clean.length });
}, { auth: true });

// Журнал игр ведущего
route('GET', /^\/api\/games$/, async (_req, res, _m, host) => {
  const games = state.history.filter((g) => g.hostId === host.id)
    .map((g) => ({ id: g.id, code: g.code, title: g.title, theme: g.theme, at: g.at, players: g.board.length, winner: g.board[0]?.nick || '—', top: g.board.slice(0, 3) }))
    .sort((a, b) => b.at - a.at);
  json(res, 200, games);
}, { auth: true });

// Диспетчер, экспортируется в server.js
export async function handleApi(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  const url = req.url.split('?')[0];
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = url.match(r.pattern);
    if (!m) continue;
    let host = null;
    if (r.opts.auth) {
      host = hostByToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
      if (!host) return json(res, 401, { error: 'Нужен вход ведущего' });
    }
    return r.handler(req, res, m, host);
  }
  json(res, 404, { error: 'Маршрут не найден' });
}
