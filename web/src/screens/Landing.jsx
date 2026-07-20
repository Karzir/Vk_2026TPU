import { useState } from 'preact/hooks';
import { screen, setHost, setPlayer, rest, flash } from '../store/index.js';
import { guest } from '../store/guest.js';

export default function Landing() {
  const [tab, setTab] = useState('play'); // play | host
  return (
    <div class="landing">
      <div class="landing-hero">
        <div class="brand xl">Neon<span>Pulse</span></div>
        <p class="tagline">Квиз-арена на выбывание. Заходи по коду — или собери свою игру.</p>
      </div>
      <div class="landing-switch">
        <button class={tab === 'play' ? 'on' : ''} onClick={() => setTab('play')}>Я играю</button>
        <button class={tab === 'host' ? 'on' : ''} onClick={() => setTab('host')}>Я ведущий</button>
      </div>
      {tab === 'play' ? <GuestForm /> : <HostForm />}
    </div>
  );
}

function GuestForm() {
  const [mode, setMode] = useState('quick'); // quick | account
  return (
    <div class="stack-narrow">
      <div class="mini-switch wide">
        <button type="button" class={mode === 'quick' ? 'on' : ''} onClick={() => setMode('quick')}>Быстрый вход</button>
        <button type="button" class={mode === 'account' ? 'on' : ''} onClick={() => setMode('account')}>Вход с аккаунтом</button>
      </div>
      {mode === 'quick' ? <QuickForm /> : <PlayerAccountForm />}
    </div>
  );
}

function QuickForm() {
  const [code, setCode] = useState('');
  const [nick, setNick] = useState('');
  const go = (e) => {
    e.preventDefault();
    if (!/^\d{5}$/.test(code.trim())) return flash('Код игры — пять цифр');
    if (!nick.trim()) return flash('Придумайте имя для табло');
    guest.value = { code: code.trim(), nick: nick.trim() };
    screen.value = 'play';
  };
  return (
    <form class="card glow" onSubmit={go}>
      <h2>Сыграть без аккаунта</h2>
      <p class="muted">Только код с экрана ведущего и имя. История игр не сохранится.</p>
      <label>Код игры
        <input class="big-code" value={code} maxLength={5} inputMode="numeric"
          onInput={(e) => setCode(e.currentTarget.value.replace(/\D/g, ''))} placeholder="00000" />
      </label>
      <label>Имя на табло
        <input value={nick} maxLength={16} onInput={(e) => setNick(e.currentTarget.value)} placeholder="Например, Молния" />
      </label>
      <button class="btn primary lg">Ворваться</button>
    </form>
  );
}

function PlayerAccountForm() {
  const [signup, setSignup] = useState(false);
  const [form, setForm] = useState({ email: '', nick: '', password: '' });
  const [busy, setBusy] = useState(false);
  const upd = (k) => (e) => setForm({ ...form, [k]: e.currentTarget.value });
  const go = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await rest(signup ? '/player/signup' : '/player/login', { method: 'POST', body: form });
      setPlayer(data);
      screen.value = 'player-home';
    } catch (err) { flash(err.message); } finally { setBusy(false); }
  };
  return (
    <form class="card" onSubmit={go}>
      <h2>Игрок с историей</h2>
      <p class="muted">Аккаунт хранит вашу историю игр и статистику.</p>
      <div class="mini-switch">
        <button type="button" class={signup ? '' : 'on'} onClick={() => setSignup(false)}>Вход</button>
        <button type="button" class={signup ? 'on' : ''} onClick={() => setSignup(true)}>Регистрация</button>
      </div>
      {signup && (
        <label>Имя на табло
          <input value={form.nick} onInput={upd('nick')} required placeholder="Как вас увидят игроки" />
        </label>
      )}
      <label>Почта
        <input type="email" value={form.email} onInput={upd('email')} required placeholder="you@mail.ru" />
      </label>
      <label>Пароль
        <input type="password" value={form.password} onInput={upd('password')} required minLength={6} placeholder="от 6 символов" />
      </label>
      <button class="btn primary lg" disabled={busy}>{busy ? '…' : signup ? 'Создать аккаунт' : 'Войти'}</button>
    </form>
  );
}

function HostForm() {
  const [signup, setSignup] = useState(false);
  const [form, setForm] = useState({ email: '', nick: '', password: '' });
  const [busy, setBusy] = useState(false);
  const upd = (k) => (e) => setForm({ ...form, [k]: e.currentTarget.value });
  const go = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await rest(signup ? '/host/signup' : '/host/login', { method: 'POST', body: form });
      setHost(data);
      screen.value = 'home';
    } catch (err) { flash(err.message); } finally { setBusy(false); }
  };
  return (
    <form class="card" onSubmit={go}>
      <div class="mini-switch">
        <button type="button" class={signup ? '' : 'on'} onClick={() => setSignup(false)}>Вход</button>
        <button type="button" class={signup ? 'on' : ''} onClick={() => setSignup(true)}>Регистрация</button>
      </div>
      {signup && (
        <label>Имя ведущего
          <input value={form.nick} onInput={upd('nick')} required placeholder="Как вас увидят игроки" />
        </label>
      )}
      <label>Почта
        <input type="email" value={form.email} onInput={upd('email')} required placeholder="host@mail.ru" />
      </label>
      <label>Пароль
        <input type="password" value={form.password} onInput={upd('password')} required minLength={6} placeholder="от 6 символов" />
      </label>
      <button class="btn primary lg" disabled={busy}>{busy ? '…' : signup ? 'Создать кабинет' : 'Войти'}</button>
    </form>
  );
}
