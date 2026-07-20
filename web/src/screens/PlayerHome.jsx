import { useEffect, useState } from 'preact/hooks';
import { screen, player, clearPlayer, rest, flash } from '../store/index.js';
import { guest } from '../store/guest.js';

const when = (ms) => new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function PlayerHome() {
  const [code, setCode] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => { rest('/player/history').then(setData).catch((e) => flash(e.message)); }, []);

  const enter = (e) => {
    e.preventDefault();
    if (!/^\d{5}$/.test(code.trim())) return flash('Код игры — пять цифр');
    // вход в игру под своим аккаунтом: ник и токен подставит арена
    guest.value = { code: code.trim(), nick: player.value.player.nick, token: player.value.token };
    screen.value = 'play';
  };

  const s = data?.stats;
  return (
    <div class="shell">
      <header class="bar">
        <div class="brand">Neon<span>Pulse</span></div>
        <div class="bar-right">
          <span class="chip">{player.value.player.nick}</span>
          <button class="btn ghost" onClick={clearPlayer}>Выйти</button>
        </div>
      </header>
      <div class="wrap">
        <div class="card glow center block">
          <h2>Войти в игру</h2>
          <p class="muted">Введите код с экрана ведущего — вы играете под именем {player.value.player.nick}.</p>
          <form class="join-inline" onSubmit={enter}>
            <input class="big-code" value={code} maxLength={5} inputMode="numeric"
              onInput={(e) => setCode(e.currentTarget.value.replace(/\D/g, ''))} placeholder="00000" />
            <button class="btn primary lg">Играть</button>
          </form>
        </div>

        <h2 class="screen-title">Моя статистика</h2>
        {s && (
          <div class="totals">
            <div><b>{s.games}</b><span>игр сыграно</span></div>
            <div><b>{s.wins}</b><span>побед</span></div>
            <div><b>{s.best}</b><span>лучший счёт</span></div>
            <div><b>{s.hits}</b><span>верных ответов</span></div>
          </div>
        )}

        <h2 class="screen-title">История участия</h2>
        {!data ? <p class="muted">Загрузка…</p> : !data.games.length ? (
          <div class="empty">Вы ещё не сыграли ни одной игры. Введите код выше!</div>
        ) : (
          <div class="log">
            {data.games.map((g, i) => (
              <div key={i} class="log-row">
                <div class="log-main"><b>{g.title}</b><span class="muted"> · {g.theme} · {when(g.at)}</span></div>
                <div class="log-side">
                  <span class={'chip sm' + (g.place === 1 ? ' win-chip' : '')}>{g.place === 1 ? '🏆 1 место' : `${g.place} из ${g.of}`}</span>
                  <span class="muted">{g.correct}✓</span>
                  <span class="win">{g.score}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
