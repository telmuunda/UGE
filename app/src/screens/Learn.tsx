import { useState } from 'react';
import { go } from '../lib/router';
import { didToday, localDate, setState, useStore } from '../lib/store';
import { ALL, UNITS, nextLesson, previewGlyph } from '../lib/content';
import { Bichig, Icon, Progress } from '../components/ui';
import { MATES } from './Leaders';

export function DayGrid() {
  const s = useStore(); const doneToday = didToday(); const count = Math.min(21, s.days.length);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="spread"><h3>21 хоногийн сорил</h3><span className="label">{count}/21</span></div>
      <Progress value={count / 21} />
      <div className="days" aria-label={`21 хоногоос ${count} нь дууссан`}>
        {Array.from({ length: 21 }, (_, i) => <span key={i} className={'day' + (i < count ? ' done' : '') + (!doneToday && i === count ? ' today' : '')}>{i + 1}</span>)}
      </div>
      <p className="small muted">{doneToday ? `Өнөөдөр (${localDate().slice(5)}) тэмдэглэгдлээ. Маргааш уулзъя.` : `Өнөөдөр нэг хичээл хийвэл ${count + 1} дэх өдөр болно.`}</p>
    </div>
  );
}

function Welcome() {
  const s = useStore(); const [name, setName] = useState(''); const [cls, setCls] = useState('');
  if (s.onboarded) return null;
  return (
    <form className="card stack" style={{ marginBottom: 32 }} onSubmit={(e) => { e.preventDefault(); setState({ onboarded: true, name: name.trim() || s.name, className: cls.trim() || s.className }); }}>
      <div><h2>Сайн уу! Чамайг хэн гэдэг вэ?</h2><p className="muted">Нэр, ангиа бичвэл ангийнхантайгаа жагсаалтад харагдана. Алгасаж ч болно.</p></div>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="stack" style={{ gap: 6, flex: '2 1 200px' }}><span className="label">Нэр</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={s.name} autoComplete="given-name" /></label>
        <label className="stack" style={{ gap: 6, flex: '1 1 100px' }}><span className="label">Анги</span><input className="input" value={cls} onChange={(e) => setCls(e.target.value)} placeholder="11б" /></label>
        <button className="btn" type="submit">Хадгалах</button>
        <button className="btn ghost" type="button" onClick={() => setState({ onboarded: true })}>Алгасах</button>
      </div>
    </form>
  );
}

export default function Learn() {
  const s = useStore(); const next = nextLesson(s.done);
  const top = [...MATES.map(([n, xp]) => ({ n, xp, me: false })), { n: s.name, xp: s.xp, me: true }].sort((a, b) => b.xp - a.xp);
  const myRank = top.findIndex((r) => r.me) + 1;
  return (
    <div>
      <div className="pagehead"><div className="stack" style={{ gap: 6 }}><h1>{s.onboarded ? `Сайн уу, ${s.name}` : 'Хичээл'}</h1><p className="muted">{s.done.length}/{ALL.length} хичээл дууссан. Өдөрт 5 минут.</p></div>
        <span className="chip saffron" aria-label={`${s.streak} хоног дараалан`}><Icon.flame />{s.streak} хоног дараалан</span></div>
      <Welcome />
      <div className="learn">
        <div className="stack-24" style={{ gap: 48 }}>
          {UNITS.map((u, ui) => (
            <section key={u.id} className="unit" aria-labelledby={u.id}>
              <div className="unithead">
                <span className="avatar" style={{ width: 48, height: 48, fontSize: 18 }}>{ui + 1}</span>
                <div><h2 id={u.id}>{u.title}</h2><p className="muted">{u.subtitle}</p></div>
              </div>
              <ol className="lessons">
                {u.lessons.map((l, li) => {
                  const done = s.done.includes(l.id), cur = l.id === next.id; const exam = l.exercises[0]?.type === 'write_page';
                  return (
                    <li key={l.id}>
                      <button className={'lnode vfh' + (done ? ' done' : '') + (cur ? ' cur on' : '')} onClick={() => go('app/lesson/' + l.id)} aria-label={`${l.title}${done ? ', дууссан' : cur ? ', дараагийн хичээл' : ''}`}>
                        <span className="gl">{exam ? <span style={{ width: 40, height: 40, display: 'block' }}><Icon.camera /></span> : <Bichig text={previewGlyph(l)} size={36} style={{ maxHeight: 72, overflow: 'hidden' }} />}</span>
                        <span className="label">{l.title}</span>
                        <span className="state">{done ? 'Дууссан' : cur ? 'Одоо эхлэх' : `${li + 1}-р хичээл`}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
        <aside className="stack-24">
          <section className="card stack" style={{ background: 'var(--pine)', color: 'var(--on-pine)' }}>
            <p className="label" style={{ opacity: .85 }}>Дараагийн хичээл</p>
            <h2>{next.title}</h2>
            <p style={{ opacity: .85 }}>{next.unit.title}</p>
            <button className="btn onpine big" onClick={() => go('app/lesson/' + next.id)} autoFocus>{s.done.length ? 'Үргэлжлүүлэх' : 'Эхлэх'}</button>
            <p className="small khint" style={{ opacity: .8 }}>Хичээл дотор <kbd style={{ color: 'inherit' }}>1</kbd>–<kbd style={{ color: 'inherit' }}>4</kbd> сонгоно, <kbd style={{ color: 'inherit' }}>Enter</kbd> үргэлжлүүлнэ.</p>
          </section>
          <section className="card"><DayGrid /></section>
          <section className="card stack" style={{ gap: 8 }}>
            <div className="spread"><h3>{s.className} анги</h3><span className="small muted">Чи {myRank}-р байрт</span></div>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {top.slice(0, 5).map((r, i) => (
                <li key={r.n} className="spread" style={{ padding: '6px 8px', borderRadius: 12, background: r.me ? 'color-mix(in srgb, var(--pine) 12%, transparent)' : undefined }}>
                  <span className="row" style={{ gap: 10 }}><span className="label muted" style={{ width: 16 }}>{i + 1}</span>{r.n}{r.me && ' (чи)'}</span><span className="label">{r.xp} XP</span>
                </li>
              ))}
            </ol>
            <button className="btn ghost sm" onClick={() => go('app/leaders')}>Бүх жагсаалт</button>
          </section>
        </aside>
      </div>
    </div>
  );
}
