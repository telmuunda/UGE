import { setState, useStore } from '../lib/store';
import { go } from '../lib/router';
import { ALL } from '../lib/content';
import { RECOGNIZER_KIND } from '../recognizer';

export default function Profile() {
  const s = useStore();
  return (
    <div className="stack-24" style={{ maxWidth: 640, paddingTop: 8 }}>
      <div className="row" style={{ gap: 16 }}>
        <span className="avatar" style={{ width: 64, height: 64, fontSize: 26 }}>{s.name.slice(0, 1)}</span>
        <div><h1>{s.name}</h1><p className="muted">{s.className} анги</p></div>
      </div>
      <div className="row" style={{ gap: 12 }}>
        {[[s.xp, 'XP'], [s.streak, 'хоног дараалан'], [`${s.done.length}/${ALL.length}`, 'хичээл']].map(([v, l]) => (
          <div key={String(l)} className="card" style={{ flex: 1, padding: 16 }}><p style={{ font: '800 24px/32px var(--font-display)' }}>{v}</p><p className="small muted">{l}</p></div>
        ))}
      </div>
      <section className="card stack">
        <h3>Миний мэдээлэл</h3>
        <label className="label" htmlFor="nm">Нэр</label>
        <input id="nm" className="input" value={s.name} onChange={(e) => setState({ name: e.target.value })} />
        <label className="label" htmlFor="cl">Анги</label>
        <input id="cl" className="input" value={s.className} onChange={(e) => setState({ className: e.target.value })} />
      </section>
      <section className="card stack">
        <h3>Тохиргоо</h3>
        <div className="spread">
          <span>Өнгө</span>
          <div className="seg" role="tablist" aria-label="Өнгө">
            <button role="tab" aria-selected={s.theme === 'light'} onClick={() => setState({ theme: 'light' })}>Өдөр</button>
            <button role="tab" aria-selected={s.theme === 'dark'} onClick={() => setState({ theme: 'dark' })}>Орой</button>
          </div>
        </div>
        <div className="hr" />
        <div className="spread"><span>Таних загвар</span><span className="small muted">{RECOGNIZER_KIND === 'model' ? 'Утсан дээр ажилладаг загвар' : 'Үзүүлэн горим (жинхэнэ загвар удахгүй)'}</span></div>
        <div className="hr" />
        <button className="btn ghost" onClick={() => go('')}>Нүүр хуудас үзэх</button>
        <a className="small" href="#/cookies">Cookie-ийн бодлого, тохиргоо</a>
      </section>
    </div>
  );
}
