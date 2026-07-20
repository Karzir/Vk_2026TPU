import { render } from 'preact';
import { screen, host, toast } from './store/index.js';
import Landing from './screens/Landing.jsx';
import Home from './screens/Home.jsx';
import PackEditor from './screens/PackEditor.jsx';
import HostArena from './screens/HostArena.jsx';
import PlayArena from './screens/PlayArena.jsx';
import PlayerHome from './screens/PlayerHome.jsx';
import './neon.css';

function App() {
  const s = screen.value;
  const view =
    s === 'landing' ? <Landing /> :
    s === 'home' ? <Home /> :
    s === 'editor' ? <PackEditor /> :
    s === 'host' ? <HostArena /> :
    s === 'play' ? <PlayArena /> :
    s === 'player-home' ? <PlayerHome /> :
    <Landing />;

  return (
    <>
      {view}
      {toast.value && <div class="toast">{toast.value}</div>}
    </>
  );
}

render(<App />, document.getElementById('app'));
