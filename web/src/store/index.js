// store/index.js — единый стор на сигналах Preact. Экраны переключаются
// по значению signal `screen`, роутера нет.
import { signal } from '@preact/signals';

const savedHost = (() => { try { return JSON.parse(localStorage.getItem('neon.host')); } catch { return null; } })();
const savedPlayer = (() => { try { return JSON.parse(localStorage.getItem('neon.player')); } catch { return null; } })();

export const host = signal(savedHost);            // сессия ведущего (или null)
export const player = signal(savedPlayer);        // сессия участника (или null)
export const screen = signal(savedHost ? 'home' : savedPlayer ? 'player-home' : 'landing');
export const toast = signal('');

export function setHost(data) {
  localStorage.setItem('neon.host', JSON.stringify(data));
  localStorage.removeItem('neon.player'); player.value = null;
  host.value = data;
}
export function clearHost() {
  localStorage.removeItem('neon.host');
  host.value = null;
  screen.value = 'landing';
}
export function setPlayer(data) {
  localStorage.setItem('neon.player', JSON.stringify(data));
  localStorage.removeItem('neon.host'); host.value = null;
  player.value = data;
}
export function clearPlayer() {
  localStorage.removeItem('neon.player');
  player.value = null;
  screen.value = 'landing';
}
export function flash(msg) {
  toast.value = msg;
  setTimeout(() => { if (toast.value === msg) toast.value = ''; }, 3500);
}

export async function rest(pathname, { method = 'GET', body } = {}) {
  const token = host.value?.token || player.value?.token;
  const res = await fetch('/api' + pathname, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Ошибка ' + res.status);
  return data;
}

// Тонкая обёртка над WebSocket с очередью до открытия
export function connect(onMessage) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/ws`);
  const queue = [];
  ws.addEventListener('open', () => { queue.splice(0).forEach((m) => ws.send(m)); });
  ws.addEventListener('message', (e) => { try { onMessage(JSON.parse(e.data)); } catch {} });
  return {
    send: (obj) => { const s = JSON.stringify(obj); ws.readyState === 1 ? ws.send(s) : queue.push(s); },
    close: () => ws.close(),
  };
}
