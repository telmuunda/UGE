import { go } from '../lib/router';
import { useStore } from '../lib/store';
import { ALL, UNITS, nextLesson } from '../lib/content';
import { Icon } from '../components/ui';

const X = [0, 56, 84, 56, 0, -56, -84, -56];
export default function PathScreen() {
  const s = useStore();
  const cur = nextLesson(s.done).id;
  let k = 0;
  return (
    <div className="stack-24">
      <div><h1>Хичээл</h1><p className="muted">{s.done.length}/{ALL.length} хичээл дууссан</p></div>
      {UNITS.map((u, ui) => (
        <section key={u.id} className="stack-24" aria-labelledby={u.id}>
          <div className="card" style={{ background: ui % 2 ? 'var(--card)' : 'var(--pine)', color: ui % 2 ? 'var(--ink)' : 'var(--on-pine)', padding: '16px 24px' }}>
            <p className="label" style={{ opacity: .8 }}>{ui + 1}-р бүлэг</p>
            <h2 id={u.id}>{u.title}</h2>
            <p style={{ opacity: .85 }}>{u.subtitle}</p>
          </div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
            {u.lessons.map((l) => {
              const done = s.done.includes(l.id), current = l.id === cur, x = X[k++ % X.length];
              const exam = l.exercises[0]?.type === 'write_page';
              return (
                <li key={l.id} style={{ transform: `translateX(${x}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <button onClick={() => go('lesson/' + l.id)} aria-label={`${l.title}${done ? ', дууссан' : current ? ', дараагийн хичээл' : ''}`}
                    style={{ width: current ? 84 : 72, height: current ? 84 : 72, borderRadius: 999, border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center',
                      background: done || current ? 'var(--pine)' : 'var(--card)', color: done || current ? 'var(--on-pine)' : 'var(--ink-muted)',
                      boxShadow: current ? '0 0 0 6px var(--mist), 0 0 0 9px var(--pine)' : 'inset 0 0 0 2px var(--line)' }}>
                    {done ? <Icon.check /> : exam ? <span style={{ width: 28, height: 28 }}><Icon.camera /></span> : current ? <Icon.star /> : <Icon.lock />}
                  </button>
                  <span className="label" style={{ color: current ? 'var(--pine)' : 'var(--ink-muted)', maxWidth: 160, textAlign: 'center' }}>{l.title}</span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
