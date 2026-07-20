import { useEffect, useState } from 'preact/hooks';
import { host, clearHost } from '../store/index.js';

// Верхняя панель для экранов ведущего
export function Shell({ children, right }) {
  return (
    <div class="shell">
      <header class="bar">
        <div class="brand">Neon<span>Pulse</span></div>
        <div class="bar-right">
          {host.value && <span class="chip">{host.value.host.nick}</span>}
          {right}
          {host.value && <button class="btn ghost" onClick={clearHost}>Выйти</button>}
        </div>
      </header>
      <div class="wrap">{children}</div>
    </div>
  );
}

// Круговой таймер-«пульс» вместо полосы
export function Pulse({ deadline, limit }) {
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, deadline - Date.now())), 90);
    return () => clearInterval(t);
  }, [deadline]);
  const frac = limit ? left / limit : 0;
  const R = 26, C = 2 * Math.PI * R;
  const hot = frac < 0.25;
  return (
    <div class={'pulse' + (hot ? ' hot' : '')}>
      <svg width="64" height="64" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={R} class="pulse-track" />
        <circle cx="32" cy="32" r={R} class="pulse-arc" strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)} transform="rotate(-90 32 32)" />
      </svg>
      <b>{Math.ceil(left / 1000)}</b>
    </div>
  );
}

const rankLabel = (r) => (r === 1 ? '①' : r === 2 ? '②' : r === 3 ? '③' : r);

// Таблица-«лестница»; выбывшие показаны приглушённо
export function Ladder({ rows, mePid, title }) {
  return (
    <div class="ladder">
      {title && <h3>{title}</h3>}
      {rows.map((r) => (
        <div key={r.pid} class={'rung' + (r.rank === 1 ? ' top' : '') + (r.pid === mePid ? ' me' : '') + (r.alive === false ? ' out' : '')}>
          <span class="rung-rank">{rankLabel(r.rank)}</span>
          <span class="rung-nick">{r.nick}{r.alive === false && <em> · выбыл</em>}</span>
          {r.correct !== undefined && <span class="rung-hits">{r.correct}✓</span>}
          <span class="rung-score">{r.score}</span>
        </div>
      ))}
      {!rows.length && <p class="muted">Пока пусто</p>}
    </div>
  );
}

// Карточка раунда: варианты в виде «плиток» с фигурами (▲ ● ■ ◆)
const SHAPES = ['▲', '●', '■', '◆', '✚', '★'];
export function RoundCard({ q, picks = [], onPick, reveal = null, locked = false }) {
  return (
    <div class="round">
      <div class="round-meta">
        Раунд {q.step + 1} / {q.total}{q.mode === 'many' && <span class="chip sm"> несколько ответов</span>}
      </div>
      <h1 class="round-prompt">{q.prompt}</h1>
      {q.media && <img class="round-media" src={q.media} alt="" />}
      <div class="tiles">
        {q.choices.map((label, i) => {
          const on = picks.includes(i);
          const good = reveal?.includes(i);
          const cls = ['tile', 's' + (i % 6), on && 'on', reveal && (good ? 'good' : on ? 'miss' : 'faint')].filter(Boolean).join(' ');
          return (
            <button key={i} class={cls} disabled={locked || !!reveal} onClick={() => onPick?.(i)}>
              <span class="tile-shape">{SHAPES[i % 6]}</span>
              <span class="tile-label">{label}</span>
              {reveal && good && <span class="tile-check">✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
