import { useEffect, useState } from 'preact/hooks';
import { Shell } from '../ui/parts.jsx';
import { screen, rest, flash } from '../store/index.js';
import { editingPackId } from '../store/nav.js';

const blank = () => ({ prompt: '', media: '', mode: 'one', seconds: '', choices: ['', ''], right: [] });

export default function PackEditor() {
  const id = editingPackId.value;
  const [themes, setThemes] = useState([]);
  const [pack, setPack] = useState(null);
  const [rounds, setRounds] = useState([]);
  const [ok, setOk] = useState('');

  useEffect(() => {
    Promise.all([rest('/themes'), rest('/packs/' + id)])
      .then(([t, p]) => {
        setThemes(t); setPack(p);
        setRounds(p.rounds.length ? p.rounds.map((r) => ({ ...r, seconds: r.seconds || '' })) : [blank()]);
      })
      .catch((e) => flash(e.message));
  }, [id]);

  const setP = (patch) => setPack((p) => ({ ...p, ...patch }));
  const setR = (i, patch) => setRounds((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const toggleRight = (i, ci) => {
    const r = rounds[i];
    const right = r.mode === 'one' ? [ci] : r.right.includes(ci) ? r.right.filter((x) => x !== ci) : [...r.right, ci];
    setR(i, { right });
  };
  const setChoice = (i, ci, v) => setR(i, { choices: rounds[i].choices.map((c, j) => (j === ci ? v : c)) });
  const dropChoice = (i, ci) => {
    const r = rounds[i];
    if (r.choices.length <= 2) return;
    setR(i, { choices: r.choices.filter((_, j) => j !== ci), right: r.right.filter((x) => x !== ci).map((x) => (x > ci ? x - 1 : x)) });
  };
  const move = (i, d) => {
    const j = i + d; if (j < 0 || j >= rounds.length) return;
    setRounds((rs) => { const n = [...rs]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  };

  const save = async () => {
    setOk('');
    try {
      await rest('/packs/' + id, { method: 'PUT', body: pack });
      await rest(`/packs/${id}/rounds`, { method: 'PUT', body: { rounds } });
      setOk('Сохранено'); setTimeout(() => setOk(''), 2000);
    } catch (e) { flash(e.message); }
  };

  if (!pack) return <Shell><p class="muted">Загрузка…</p></Shell>;
  return (
    <Shell right={<button class="btn ghost" onClick={() => screen.value = 'home'}>← В кабинет</button>}>
      <div class="editor-head">
        <h1 class="screen-title">Редактор набора</h1>
        <div class="row">
          {ok && <span class="ok-pill">{ok} ✓</span>}
          <button class="btn primary" onClick={save}>Сохранить</button>
        </div>
      </div>

      <div class="card block">
        <label>Название
          <input value={pack.title} onInput={(e) => setP({ title: e.currentTarget.value })} />
        </label>
        <div class="row3">
          <label>Тема оформления
            <select value={pack.theme} onChange={(e) => setP({ theme: e.currentTarget.value })}>
              {themes.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label>Секунд на раунд
            <input type="number" min={5} max={180} value={pack.seconds} onInput={(e) => setP({ seconds: e.currentTarget.value })} />
          </label>
          <label class="check">
            <input type="checkbox" checked={pack.cut} onChange={(e) => setP({ cut: e.currentTarget.checked })} />
            Режим на выбывание
          </label>
        </div>
        <p class="muted">В режиме на выбывание после каждого раунда нижняя половина игроков покидает гонку за победу.</p>
      </div>

      <h2 class="screen-title">Раунды · {rounds.length}</h2>
      {rounds.map((r, i) => (
        <div key={i} class="card block">
          <div class="editor-head">
            <b>Раунд {i + 1}</b>
            <div class="row">
              <button class="btn ghost sm" onClick={() => move(i, -1)} disabled={!i}>↑</button>
              <button class="btn ghost sm" onClick={() => move(i, 1)} disabled={i === rounds.length - 1}>↓</button>
              <button class="btn danger sm" onClick={() => setRounds(rounds.filter((_, j) => j !== i))} disabled={rounds.length === 1}>Удалить</button>
            </div>
          </div>
          <label>Вопрос
            <textarea rows={2} value={r.prompt} onInput={(e) => setR(i, { prompt: e.currentTarget.value })} />
          </label>
          <div class="row3">
            <label>Картинка (URL)
              <input value={r.media} onInput={(e) => setR(i, { media: e.currentTarget.value })} placeholder="необязательно" />
            </label>
            <label>Ответы
              <select value={r.mode} onChange={(e) => setR(i, { mode: e.currentTarget.value, right: e.currentTarget.value === 'one' ? r.right.slice(0, 1) : r.right })}>
                <option value="one">один верный</option>
                <option value="many">несколько</option>
              </select>
            </label>
            <label>Своё время, s
              <input type="number" min={5} max={180} value={r.seconds} onInput={(e) => setR(i, { seconds: e.currentTarget.value })} placeholder="как в наборе" />
            </label>
          </div>
          {r.media && <img class="round-media small" src={r.media} alt="" />}
          <p class="muted">Отметьте верные варианты:</p>
          {r.choices.map((c, ci) => (
            <div key={ci} class="choice">
              <button type="button" class={'mark' + (r.right.includes(ci) ? ' on' : '')} onClick={() => toggleRight(i, ci)}>{'▲●■◆✚★'[ci] || '•'}</button>
              <input value={c} onInput={(e) => setChoice(i, ci, e.currentTarget.value)} placeholder={'Вариант ' + (ci + 1)} />
              <button type="button" class="btn ghost sm" onClick={() => dropChoice(i, ci)} disabled={r.choices.length <= 2}>–</button>
            </div>
          ))}
          <button type="button" class="btn ghost sm" onClick={() => r.choices.length < 6 && setR(i, { choices: [...r.choices, ''] })} disabled={r.choices.length >= 6}>+ вариант</button>
        </div>
      ))}
      <div class="row">
        <button class="btn ghost" onClick={() => setRounds([...rounds, blank()])}>+ раунд</button>
        <button class="btn primary" onClick={save}>Сохранить набор</button>
      </div>
    </Shell>
  );
}
