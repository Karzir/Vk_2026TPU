// state.js — состояние приложения: в памяти + периодический снимок в snapshot.json.
// Хранятся только «долгоживущие» сущности (ведущие и их наборы вопросов + журнал игр);
// участники анонимны и в БД не заводятся.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'snapshot.json');

export const state = fs.existsSync(FILE)
  ? JSON.parse(fs.readFileSync(FILE, 'utf8'))
  : { hosts: [], players: [], packs: [], history: [], tokens: {} };

// Мягкая миграция старого снимка без коллекции игроков
if (!state.players) state.players = [];

let timer = null;
export const snapshot = () => {
  clearTimeout(timer);
  timer = setTimeout(() => fs.writeFileSync(FILE, JSON.stringify(state)), 60);
};

export const id = () => crypto.randomBytes(9).toString('base64url');
export const stamp = () => Date.now();

export const hashPass = (pw) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + '$' + crypto.scryptSync(pw, salt, 32).toString('hex');
};
export const verifyPass = (pw, stored) => {
  const [salt, hex] = stored.split('$');
  return crypto.timingSafeEqual(Buffer.from(hex, 'hex'), crypto.scryptSync(pw, salt, 32));
};

export const grant = (userId, role) => {
  const token = crypto.randomBytes(24).toString('hex');
  state.tokens[token] = { id: userId, role };
  snapshot();
  return token;
};
const resolve = (token) => (token && state.tokens[token]) || null;
export const hostByToken = (token) => {
  const t = resolve(token);
  return (t && t.role === 'host' && state.hosts.find((h) => h.id === t.id)) || null;
};
export const playerByToken = (token) => {
  const t = resolve(token);
  return (t && t.role === 'player' && state.players.find((p) => p.id === t.id)) || null;
};

// Пресеты тем оформления комнаты — чисто визуальная «фишка» третьей версии
export const THEMES = ['Пульс', 'Космос', 'Ретро', 'Джунгли', 'Неон'];
