import { useEffect, useRef, useState } from 'preact/hooks';
import { Shell, Pulse, Ladder, RoundCard } from '../ui/parts.jsx';
import { screen, host, connect, flash } from '../store/index.js';
import { arenaConfig } from '../store/nav.js';

export default function HostArena() {
  const cfg = arenaConfig.value;
  const wsRef = useRef(null);
  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [phase, setPhase] = useState('lobby');
  const [q, setQ] = useState(null);
  const [tally, setTally] = useState({ done: 0, all: 0 });
  const [board, setBoard] = useState([]);
  const [eliminated, setEliminated] = useState([]);
  const [isLast, setIsLast] = useState(false);
  const [final, setFinal] = useState(null);

  useEffect(() => {
    const ws = connect((m) => {
      if (m.t === 'error') flash(m.msg);
      if (m.t === 'host_ready') setRoom(m);
      if (m.t === 'lobby') setPlayers(m.players);
      if (m.t === 'round') { setQ(m); setPhase('live'); setTally({ done: 0, all: 0 }); }
      if (m.t === 'tally') setTally({ done: m.done, all: m.all });
      if (m.t === 'between') { setPhase('between'); setBoard(m.board); setEliminated(m.eliminated); setIsLast(m.isLast); setQ((old) => old && { ...old, reveal: m.right }); }
      if (m.t === 'over') { setPhase('over'); setFinal(m.board); }
    });
    wsRef.current = ws;
    ws.send({ t: 'host_open', token: host.value.token, packId: cfg.packId });
    return () => ws.close();
  }, []);

  if (!room) return <Shell><p class="muted">Открываем арену…</p></Shell>;

  return (
    <Shell right={phase !== 'over' && <button class="btn danger" onClick={() => wsRef.current.send({ t: 'stop' })}>Завершить</button>}>
      <div class="arena-head">
        <div>
          <span class="chip">{room.theme}{room.cut ? ' · на выбывание' : ''}</span>
          <h1 class="screen-title">{room.title}</h1>
        </div>
        <div class="code-box">
          <span>код игры</span>
          <b>{room.code}</b>
        </div>
      </div>

      {phase === 'lobby' && (
        <div class="card center">
          <h2>Игроки заходят по коду {room.code}</h2>
          <div class="nick-cloud">
            {players.length ? players.map((p) => <span key={p.pid} class="nick">{p.nick}</span>)
              : <span class="muted">Продиктуйте код — имена появятся здесь</span>}
          </div>
          <button class="btn primary lg" disabled={!players.length} onClick={() => wsRef.current.send({ t: 'next' })}>
            Первый раунд · {players.length} игроков
          </button>
        </div>
      )}

      {phase === 'live' && q && (
        <>
          <div class="live-top"><Pulse deadline={q.deadline} limit={q.limit} /><span class="muted">Ответили {tally.done} из {players.length || tally.all}</span></div>
          <RoundCard q={q} locked />
        </>
      )}

      {phase === 'between' && q && (
        <>
          <RoundCard q={q} reveal={q.reveal} locked />
          {eliminated.length > 0 && <div class="cut-banner">Выбывают: {eliminated.join(', ')}</div>}
          <Ladder rows={board} title="Табло" />
          <div class="center">
            <button class="btn primary lg" onClick={() => wsRef.current.send({ t: 'next' })}>
              {isLast ? 'Показать победителей 🏆' : 'Следующий раунд →'}
            </button>
          </div>
        </>
      )}

      {phase === 'over' && final && (
        <>
          <Ladder rows={final} title="🏆 Итоги арены" />
          <div class="center"><button class="btn primary" onClick={() => screen.value = 'home'}>В кабинет — игра сохранена</button></div>
        </>
      )}
    </Shell>
  );
}
