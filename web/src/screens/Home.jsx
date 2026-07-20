import { useEffect, useState } from 'preact/hooks';
import { Shell } from '../ui/parts.jsx';
import { screen, rest, flash } from '../store/index.js';
import { editingPackId } from '../store/nav.js';
import { arenaConfig } from '../store/nav.js';

const when = (ms) => new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function Home() {
  const [packs, setPacks] = useState(null);
  const [games, setGames] = useState([]);

  const load = () => Promise.all([rest('/packs'), rest('/games')])
    .then(([p, g]) => { setPacks(p); setGames(g); })
    .catch((e) => flash(e.message));
  useEffect(() => { load(); }, []);

  const create = async () => {
    const title = window.prompt('Название набора вопросов:');
    if (!title?.trim()) return;
    try {
      const pack = await rest('/packs', { method: 'POST', body: { title } });
      editingPackId.value = pack.id;
      screen.value = 'editor';
    } catch (e) { flash(e.message); }
  };
  const remove = async (id) => {
    if (!window.confirm('Удалить набор?')) return;
    try { await rest('/packs/' + id, { method: 'DELETE' }); load(); } catch (e) { flash(e.message); }
  };
  const launch = (pack) => { arenaConfig.value = { packId: pack.id }; screen.value = 'host'; };
  const edit = (pack) => { editingPackId.value = pack.id; screen.value = 'editor'; };

  return (
    <Shell right={<button class="btn primary" onClick={create}>Новый набор</button>}>
      <h1 class="screen-title">Мои наборы</h1>
      {!packs ? <p class="muted">Загрузка…</p> : !packs.length ? (
        <div class="empty">Наборов пока нет. Нажмите «Новый набор» и добавьте вопросы.</div>
      ) : (
        <div class="grid">
          {packs.map((p) => (
            <div key={p.id} class={'pack theme-' + p.theme}>
              <span class="chip">{p.theme}</span>
              <h3>{p.title}</h3>
              <p class="muted">{p.rounds} раундов · {p.seconds}s · {p.cut ? 'на выбывание' : 'обычный'}</p>
              <div class="pack-row">
                <button class="btn primary sm" disabled={!p.rounds} onClick={() => launch(p)}>Запустить</button>
                <button class="btn ghost sm" onClick={() => edit(p)}>Править</button>
                <button class="btn danger sm" onClick={() => remove(p.id)}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 class="screen-title">Журнал игр</h2>
      {!games.length ? <div class="empty">Проведите первую игру — она появится здесь.</div> : (
        <div class="log">
          {games.map((g) => (
            <div key={g.id} class="log-row">
              <div class="log-main">
                <b>{g.title}</b>
                <span class="muted"> · {g.theme} · {when(g.at)}</span>
              </div>
              <div class="log-side">
                <span class="chip sm">код {g.code}</span>
                <span class="muted">{g.players} игроков</span>
                <span class="win">🏆 {g.winner}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
