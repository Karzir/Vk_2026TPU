// nav.js — навигационные параметры между экранами (какой набор редактируем / запускаем).
import { signal } from '@preact/signals';
export const editingPackId = signal(null);
export const arenaConfig = signal(null);
