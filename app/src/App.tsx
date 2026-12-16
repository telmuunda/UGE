import { lazy, Suspense, useEffect, useState } from 'react';
import { loadData } from './lib/data';
import { useRoute } from './lib/router';
import { setState, useStore } from './lib/store';
import { Icon } from './components/ui';
import { Lockup } from './components/Brand';
import RouteErrorBoundary from './components/RouteErrorBoundary';
import { setLang, useLang, t } from './i18n';
import { CookieConsent } from './components/CookieControls';

const CookiePolicy = lazy(() => import('./screens/CookiePolicy'));
const Landing = lazy(() => import('./screens/Landing'));
const Learn = lazy(() => import('./screens/Learn'));
const Lesson = lazy(() => import('./screens/Lesson'));
const Scan = lazy(() => import('./screens/Scan'));
const Convert = lazy(() => import('./screens/Convert'));
const Leaders = lazy(() => import('./screens/Leaders'));
const Profile = lazy(() => import('./screens/Profile'));

const NAV = [
  { id: 'scan', label: 'Унших', icon: Icon.read },
  { id: 'convert', label: 'Хөрвүүлэх', icon: Icon.swap },
  { id: 'learn', label: 'Хичээл', icon: Icon.book },
  { id: 'leaders', label: 'Ахиц', icon: Icon.trophy },
  { id: 'profile', label: 'Би', icon: Icon.user },
];
const TITLES: Record<string, string> = { scan: 'Унших', convert: 'Хөрвүүлэгч', learn: 'Хичээл', leaders: 'Миний ахиц', profile: 'Би', lesson: 'Хичээл', cookies: 'Cookie-ийн бодлого' };

type BIP = Event & { prompt: () => Promise<void> };
let installEvt: BIP | null = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e as BIP; dispatchEvent(new Event('uge-install')); });
export function useInstall() {
  const [can, setCan] = useState(!!installEvt);
  useEffect(() => { const f = () => setCan(!!installEvt); addEventListener('uge-install', f); addEventListener('appinstalled', () => { installEvt = null; f(); }); return () => removeEventListener('uge-install', f); }, []);
  return can ? () => { installEvt?.prompt(); installEvt = null; setCan(false); } : null;
}
export function ThemeToggle({ className = 'iconbtn' }: { className?: string }) {
  const s = useStore(); const dark = s.theme === 'dark';
  return <button className={className + ' vfh'} onClick={() => setState({ theme: dark ? 'light' : 'dark' })} aria-label={dark ? 'Өдрийн өнгө' : 'Оройн өнгө'} title={dark ? 'Өдрийн өнгө' : 'Оройн өнгө'}>{dark ? <Icon.sun /> : <Icon.moon />}</button>;
}

/** Кирилл ⇄ ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ: whole-site script mode, remembered after cookie consent */
export function LangToggle({ className = '' }: { className?: string }) {
  const l = useLang(); const mong = l === 'mong';
  return (
    <button className={'langtog vfh ' + className} translate="no" onClick={() => setLang(mong ? 'cyrl' : 'mong')} aria-pressed={mong}
      aria-label={mong ? 'Кирилл бичгээр харуулах' : 'Монгол бичгээр харуулах'} title={mong ? 'Кирилл' : 'ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ'}>
      <span className={mong ? '' : 'on'}>Кирилл</span><span aria-hidden="true">⇄</span><span className={'mg' + (mong ? ' on' : '')} lang="mn-Mong">ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ</span>
    </button>
  );
}

export default function App() {
  const s = useStore();
  const route = useRoute();
  const lang = useLang();
  const [ready, setReady] = useState(false);
  const install = useInstall();
  useEffect(() => { loadData().then(() => setReady(true)); }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = q.get('theme'); if (t === 'light' || t === 'dark') setState({ theme: t });
    if (q.get('onboarded') === '1') setState({ onboarded: true });
    if (q.get('demo') === '1') setState({ demo: true });
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = s.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', s.theme === 'dark' ? '#0B2022' : '#0F5C55'); }, [s.theme]);
  const screen = route[0] === 'app' ? route[1] ?? 'scan' : route[0] === 'cookies' ? 'cookies' : '';
  useEffect(() => { document.title = screen ? `${t(TITLES[screen] ?? 'ҮГЭ')} · ҮГЭ` : 'ҮГЭ — ' + t('Бич. Уншуул. Сур.'); }, [screen, lang]);
  if (!ready) return null;
  if (screen === 'cookies') return <><RouteErrorBoundary key={route.join('/')}><Suspense fallback={<p role="status">Хуудас ачаалж байна…</p>}><CookiePolicy /></Suspense></RouteErrorBoundary><CookieConsent /></>;
  if (!screen) return <><RouteErrorBoundary key={route.join('/') || 'landing'}><Suspense fallback={<p role="status">Хуудас ачаалж байна…</p>}><Landing /></Suspense></RouteErrorBoundary><CookieConsent /></>;
  if (screen === 'lesson') return <><RouteErrorBoundary key={route.join('/')}><Suspense fallback={<p role="status">Хичээл ачаалж байна…</p>}><Lesson key={route[2]} id={route[2]} /></Suspense></RouteErrorBoundary><CookieConsent /></>;
  const page = { scan: <Scan />, convert: <Convert />, learn: <Learn />, leaders: <Leaders />, profile: <Profile /> }[screen] ?? <Scan />;
  const link = (n: (typeof NAV)[number]) => (
    <a key={n.id} href={'#/app/' + n.id} className="navbtn vfh" aria-current={screen === n.id ? 'page' : undefined}><n.icon />{n.label}</a>
  );
  return (
    <>
    <div className="shell">
      <a href="#main" className="sr-only">Үндсэн хэсэг рүү</a>
      <nav className="rail" aria-label="Цэс">
        <a className="brand" href="#/" aria-label="ҮГЭ нүүр хуудас"><Lockup height={40} /></a>
        <div className="navgroup">{NAV.map(link)}</div>
        <div className="railfoot">
          <LangToggle />
          <span className="chip saffron" style={{ alignSelf: 'flex-start' }}><Icon.flame />{s.streak} хоног</span>
          {install && <button className="btn quiet sm" onClick={install}><Icon.install />Апп болгон суулгах</button>}
          <div className="row"><ThemeToggle /><a className="small" href="#/">Нүүр хуудас</a></div>
          <a className="small" href="#/cookies">Cookie-ийн бодлого</a>
          <p className="small muted">Бич. Уншуул. Сур.</p>
        </div>
      </nav>
      <div className="appmain">
        <header className="apptop mobile-only">
          <a href="#/" aria-label="ҮГЭ нүүр хуудас" style={{ color: 'var(--ink)' }}><Lockup height={32} /></a>
          <div className="grow" />
          <span className="chip saffron" aria-label={`${s.streak} хоног дараалан`}><Icon.flame />{s.streak}</span>
          <LangToggle className="sm" />
          <ThemeToggle />
        </header>
        <main id="main" className="page vflow" tabIndex={-1}>
          <RouteErrorBoundary key={route.join('/')}>
            <Suspense fallback={<p role="status">Хуудас ачаалж байна…</p>}>{page}</Suspense>
          </RouteErrorBoundary>
        </main>
      </div>
      <nav className="bottomnav" aria-label="Цэс">{NAV.map(link)}</nav>
    </div>
    <CookieConsent />
    </>
  );
}
