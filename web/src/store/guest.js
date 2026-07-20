// guest.js — эфемерное состояние гостя (код + ник), живёт только в памяти вкладки.
import { signal } from '@preact/signals';
export const guest = signal(null);
