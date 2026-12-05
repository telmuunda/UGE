import { useEffect, useState } from 'react';
import { loadData } from './lib/data';
import { go, useRoute } from './lib/router';
import { setState, useStore } from './lib/store';
import { Icon, Logo } from './components/ui';
import Home from './screens/Home';
import PathScreen from './screens/Path';
import Lesson from './screens/Lesson';
import Scan from './screens/Scan';
import Convert from './screens/Convert';
import Leaders from './screens/Leaders';
import Profile from './screens/Profile';
import Onboarding from './screens/Onboarding';

const NAV = [
  { id: 'home', label: 'Нүүр', icon: Icon.home },
  { id: 'path', label: 'Хичээл', icon: Icon.path },
  { id: 'scan', label: 'Уншуулах', icon: Icon.camera },
  { id: 'convert', label: 'Хөрвүүлэх', icon: Icon.swap },
  { id: 'leaders', label: 'Жагсаалт', icon: Icon.trophy },
];

export default function App() {
  const s = useStore();
  const route = useRoute();
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState('');
  useEffect(() => { loadData().then(() => setReady(true)); }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = q.get('theme'); if (t === 'light' || t === 'dark') setState({ theme: t });
    if (q.get('onboarded') === '1') setState({ onboarded: true });
    if (q.get('demo') === '1') setState({ demo: true });
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = s.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', s.theme === 'dark' ? '#0B2022' : '#F2F5EF'); }, [s.theme]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);
  if (!ready) return null;
  const toggleDemo = () => { setState({ demo: !s.demo }); setToast(!s.demo ? 'Демо горим асаалаа' : 'Демо горим унтраалаа'); navigator.vibrate?.(30); };
  if (!s.onboarded || route[0] === 'onboarding') return <Onboarding />;
  const screen = route[0];
  if (screen === 'lesson') return <Lesson id={route[1]} />;
  const page = { home: <Home />, path: <PathScreen />, scan: <Scan />, convert: <Convert />, leaders: <Leaders />, profile: <Profile /> }[screen] ?? <Home />;
  const navBtn = (n: (typeof NAV)[number]) => (
    <button key={n.id} className="navbtn" aria-current={screen === n.id ? 'page' : undefined} onClick={() => go(n.id)}><n.icon />{n.label}</button>
  );
  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Цэс">
        <div className="logo-row"><Logo onLongPress={toggleDemo} /></div>
        {NAV.map(navBtn)}
        <button className="navbtn" aria-current={screen === 'profile' ? 'page' : undefined} onClick={() => go('profile')}><Icon.user />Би</button>
        <div style={{ flex: 1 }} />
        <p className="small muted" style={{ padding: '0 12px' }}>Бич. Уншуул. Сур.</p>
      </nav>
      <div className="content">
        <header className="topbar">
          <Logo onLongPress={toggleDemo} />
          <div className="grow" />
          {s.demo && <span className="chip line">Демо</span>}
          <span className="chip saffron" aria-label={`${s.streak} хоног дараалан`}><Icon.flame />{s.streak}</span>
          <button className="avatar" style={{ border: 0, cursor: 'pointer' }} onClick={() => go('profile')} aria-label="Профайл">{s.name.slice(0, 1)}</button>
        </header>
        <main className="main">{page}</main>
      </div>
      <nav className="bottomnav" aria-label="Цэс">{NAV.map(navBtn)}</nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
