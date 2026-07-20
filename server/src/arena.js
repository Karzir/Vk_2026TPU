// arena.js — реальное время: комнаты с механикой «на выбывание».
// Участники анонимны: входят по коду и нику, без аккаунта. Ведущий листает раунды.
// Очки: за верный ответ 1000 − (штраф за медлительность). После раунда (если включён
// режим cut) нижняя половина выбывает из гонки за победу, но продолжает отвечать «вне зачёта».
import { WebSocketServer } from 'ws';
import { state, id, stamp, hostByToken, playerByToken, snapshot } from './state.js';

const ALPHABET = '0123456789';
const CODE_LEN = 5;
const arenas = new Map(); // code -> arena

const newCode = () => {
  let c; do { c = Array.from({ length: CODE_LEN }, () => ALPHABET[Math.floor(Math.random() * 10)]).join(''); } while (arenas.has(c));
  return c;
};
const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const broadcast = (a, msg) => { send(a.hostWs, msg); a.players.forEach((p) => send(p.ws, msg)); };
const sameSet = (x, y) => x.length === y.length && [...x].sort((a, b) => a - b).join() === [...y].sort((a, b) => a - b).join();

const standings = (a) => [...a.players.values()]
  .sort((p, q) => q.score - p.score)
  .map((p, i) => ({ rank: i + 1, pid: p.pid, accountId: p.accountId, nick: p.nick, score: p.score, alive: p.alive, correct: p.correct }));

export function mountArena(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let arena = null, me = null, isHost = false;

    ws.on('message', (raw) => {
      let m; try { m = JSON.parse(raw); } catch { return; }

      // Ведущий открывает арену (по токену и набору)
      if (m.t === 'host_open') {
        const host = hostByToken(m.token);
        if (!host) return send(ws, { t: 'error', msg: 'Нужен вход ведущего' });
        const pack = state.packs.find((p) => p.id === m.packId && p.hostId === host.id);
        if (!pack) return send(ws, { t: 'error', msg: 'Набор не найден' });
        if (!pack.rounds.length) return send(ws, { t: 'error', msg: 'В наборе нет вопросов' });
        arena = { code: newCode(), host, pack, hostWs: ws, players: new Map(), step: -1, phase: 'lobby', deadline: 0, timer: null };
        arenas.set(arena.code, arena);
        isHost = true;
        send(ws, { t: 'host_ready', code: arena.code, title: pack.title, theme: pack.theme, cut: pack.cut, rounds: pack.rounds.length });
        return;
      }

      // Участник входит: код + ник. Токен необязателен — если он есть и валиден,
      // игра свяжется с аккаунтом и попадёт в его историю (ТЗ: кабинет участника).
      if (m.t === 'join') {
        const a = arenas.get(String(m.code || '').trim());
        if (!a || a.phase === 'ended') return send(ws, { t: 'error', msg: 'Комната не найдена или игра завершена' });
        const account = m.token ? playerByToken(m.token) : null;
        const nick = (account?.nick || String(m.nick || '').trim()).slice(0, 16) || 'Гость';
        if ([...a.players.values()].some((p) => p.nick.toLowerCase() === nick.toLowerCase() && p.ws.readyState === 1))
          return send(ws, { t: 'error', msg: 'Это имя уже занято — выберите другое' });
        me = { pid: id(), accountId: account?.id || null, nick, ws, score: 0, correct: 0, alive: true, pick: null };
        a.players.set(me.pid, me);
        arena = a;
        send(ws, { t: 'joined', pid: me.pid, title: a.pack.title, theme: a.pack.theme, cut: a.pack.cut, phase: a.phase });
        broadcast(a, { t: 'lobby', players: [...a.players.values()].map((p) => ({ pid: p.pid, nick: p.nick })) });
        return;
      }

      if (!arena) return;

      // Ведущий листает раунды вручную
      if (m.t === 'next' && isHost && arena.hostWs === ws && arena.phase !== 'live') {
        if (!arena.players.size) return send(ws, { t: 'error', msg: 'Ждём хотя бы одного игрока' });
        return openRound(arena);
      }
      if (m.t === 'stop' && isHost && arena.hostWs === ws) return endGame(arena, false);

      // Ответ участника
      if (m.t === 'pick' && me && arena.phase === 'live') {
        if (me.pick || stamp() > arena.deadline) return;
        const q = arena.pack.rounds[arena.step];
        const pick = [...new Set((Array.isArray(m.pick) ? m.pick : [m.pick]).map(Number))].filter((i) => i >= 0 && i < q.choices.length);
        if (!pick.length) return;
        me.pick = { pick, at: stamp() };
        send(ws, { t: 'locked' });
        send(arena.hostWs, { t: 'tally', done: [...arena.players.values()].filter((p) => p.pick).length, all: arena.players.size });
        if ([...arena.players.values()].every((p) => p.pick)) closeRound(arena);
      }
    });

    ws.on('close', () => {
      if (!arena) return;
      if (isHost && arena.hostWs === ws) return endGame(arena, true);
      if (me && arena.phase === 'lobby') arena.players.delete(me.pid);
      if (me) broadcast(arena, { t: 'lobby', players: [...arena.players.values()].map((p) => ({ pid: p.pid, nick: p.nick })) });
    });
  });
}

function openRound(a) {
  a.step += 1;
  if (a.step >= a.pack.rounds.length) return endGame(a, false);
  const q = a.pack.rounds[a.step];
  const limit = (q.seconds || a.pack.seconds) * 1000;
  a.phase = 'live';
  a.deadline = stamp() + limit;
  a.players.forEach((p) => { p.pick = null; });
  broadcast(a, {
    t: 'round', step: a.step, total: a.pack.rounds.length,
    prompt: q.prompt, media: q.media, mode: q.mode, choices: q.choices,
    deadline: a.deadline, limit,
  });
  clearTimeout(a.timer);
  a.timer = setTimeout(() => closeRound(a), limit + 250);
}

function closeRound(a) {
  if (a.phase !== 'live') return;
  clearTimeout(a.timer);
  a.phase = 'between';
  const q = a.pack.rounds[a.step];
  const limit = (q.seconds || a.pack.seconds) * 1000;

  a.players.forEach((p) => {
    const ok = !!p.pick && sameSet(p.pick.pick, q.right);
    let gained = 0;
    if (ok && p.alive) {
      const spent = p.pick.at - (a.deadline - limit);
      gained = Math.max(200, Math.round(1000 - 800 * (spent / limit)));
      p.score += gained;
    }
    if (ok) p.correct += 1;
    send(p.ws, { t: 'result', answered: !!p.pick, ok, gained, score: p.score, alive: p.alive });
  });

  // Механика выбывания: после раунда отсекаем нижнюю половину живых (если включено и остаётся >2)
  let eliminated = [];
  const isLast = a.step + 1 >= a.pack.rounds.length;
  if (a.pack.cut && !isLast) {
    const alive = standings(a).filter((s) => s.alive);
    if (alive.length > 2) {
      const keep = Math.ceil(alive.length / 2);
      eliminated = alive.slice(keep).map((s) => s.nick);
      alive.slice(keep).forEach((s) => { a.players.get(s.pid).alive = false; });
    }
  }

  const publicBoard = (rows) => rows.map(({ accountId, ...r }) => r);
  broadcast(a, { t: 'between', step: a.step, right: q.right, board: publicBoard(standings(a).slice(0, 8)), eliminated, isLast });
}

function endGame(a, hostGone) {
  if (a.phase === 'ended') return;
  if (a.phase === 'live') closeRound(a);
  clearTimeout(a.timer);
  a.phase = 'ended';
  const board = standings(a);
  if (a.step >= 0) {
    state.history.push({
      id: id(), hostId: a.host.id, code: a.code, title: a.pack.title, theme: a.pack.theme, at: stamp(),
      board: board.map((p) => ({ playerId: p.accountId || null, nick: p.nick, score: p.score, correct: p.correct, rank: p.rank })),
    });
    snapshot();
  }
  broadcast(a, { t: 'over', board: board.map(({ accountId, ...r }) => r), hostGone });
  arenas.delete(a.code);
}
