import { useEffect, useRef, useState } from 'preact/hooks';
import { Pulse, Ladder, RoundCard } from '../ui/parts.jsx';
import { screen, connect, flash } from '../store/index.js';
import { guest } from '../store/guest.js';

export default function PlayArena() {
  const g = guest.value;
  const viaAccount = !!g?.token; // вошли под аккаунтом игрока — вернёмся в кабинет
  const wsRef = useRef(null);
  const [me, setMe] = useState(null);       // {pid}
  const [info, setInfo] = useState(null);
  const [players, setPlayers] = useState([]);
  const [phase, setPhase] = useState('lobby'); // lobby | live | locked | between | over
  const [q, setQ] = useState(null);
  const [picks, setPicks] = useState([]);
  const [result, setResult] = useState(null);
  const [score, setScore] = useState(0);
  const [alive, setAlive] = useState(true);
  const [board, setBoard] = useState([]);
  const [final, setFinal] = useState(null);
  const [hostGone, setHostGone] = useState(false);

  useEffect(() => {
    if (!g) { screen.value = 'landing'; return; }
    const ws = connect((m) => {
      if (m.t === 'error') { flash(m.msg); if (!me) screen.value = 'landing'; }
      if (m.t === 'joined') { setMe({ pid: m.pid }); setInfo(m); }
      if (m.t === 'lobby') setPlayers(m.players);
      if (m.t === 'round') { setQ(m); setPicks([]); setResult(null); setPhase('live'); }
      if (m.t === 'locked') setPhase('locked');
      if (m.t === 'result') { setResult(m); setScore(m.score); setAlive(m.alive); }
      if (m.t === 'between') { setPhase('between'); setBoard(m.board); setQ((old) => old && { ...old, reveal: m.right }); }
      if (m.t === 'over') { setPhase('over'); setFinal(m.board); setHostGone(!!m.hostGone); }
    });
    wsRef.current = ws;
    ws.send({ t: 'join', code: g.code, nick: g.nick, token: g.token });
    return () => ws.close();
  }, []);

  const toggle = (i) => setPicks((p) => (q.mode === 'one' ? [i] : p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  const submit = () => picks.length && wsRef.current.send({ t: 'pick', pick: picks });

  if (!info) return <div class="play-wait"><div class="brand xl">Neon<span>Pulse</span></div><p class="muted">Подключаемся к игре {g?.code}…</p></div>;

  return (
    <div class={'play theme-' + info.theme}>
      <header class="play-bar">
        <span class="chip">{info.theme}</span>
        <b class="play-title">{info.title}</b>
        <span class={'score-tag' + (alive ? '' : ' dim')}>{alive ? score : 'вне зачёта'}</span>
      </header>

      {phase === 'lobby' && (
        <div class="card center glow">
          <h2>{g.nick}, вы в игре!</h2>
          <p class="muted">Ждём, пока ведущий начнёт.</p>
          <div class="nick-cloud">
            {players.map((p) => <span key={p.pid} class={'nick' + (p.pid === me?.pid ? ' me' : '')}>{p.nick}</span>)}
          </div>
        </div>
      )}

      {(phase === 'live' || phase === 'locked') && q && (
        <>
          <div class="live-top"><Pulse deadline={q.deadline} limit={q.limit} /></div>
          <RoundCard q={q} picks={picks} onPick={toggle} locked={phase === 'locked'} />
          {phase === 'live' && (
            <button class="btn primary lg wide" disabled={!picks.length} onClick={submit}>
              Ответить{picks.length ? ` · ${picks.length}` : ''}
            </button>
          )}
          {phase === 'locked' && <p class="muted center-text">Ответ принят. Ждём остальных…</p>}
        </>
      )}

      {phase === 'between' && q && (
        <>
          <RoundCard q={q} picks={picks} reveal={q.reveal} locked />
          {result && (result.answered
            ? <p class={'verdict ' + (result.ok ? 'good' : 'miss')}>{result.ok ? `Верно! +${result.gained}` : 'Мимо'}{!alive && ' · вы вне зачёта'}</p>
            : <p class="verdict miss">Не успели ответить</p>)}
          <Ladder rows={board} mePid={me?.pid} title="Табло" />
        </>
      )}

      {phase === 'over' && final && (
        <>
          {hostGone && <p class="verdict miss center-text">Ведущий завершил игру</p>}
          <Ladder rows={final} mePid={me?.pid} title="🏆 Итоги арены" />
          <div class="center"><button class="btn primary" onClick={() => { guest.value = null; screen.value = viaAccount ? 'player-home' : 'landing'; }}>{viaAccount ? 'В кабинет' : 'На главную'}</button></div>
        </>
      )}
    </div>
  );
}
