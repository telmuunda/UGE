import { useState } from 'react';
import { go } from '../lib/router';
import { didToday, localDate, setState, useStore } from '../lib/store';
import { ALL, LEVELS, UNITS, nextLesson, previewGlyph, unitUnlocked } from '../lib/content';
import { Bichig, Icon, Progress } from '../components/ui';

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
      <div><h2>Сайн уу! Чамайг хэн гэдэг вэ?</h2><p className="muted">Нэр, ангиа бичвэл энэ төхөөрөмж дээр хадгална. Алгасаж ч болно.</p></div>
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
  return (
    <div>
      <div className="pagehead"><div className="stack" style={{ gap: 6 }}><h1>{s.onboarded ? `Сайн уу, ${s.name}` : 'Хичээл'}</h1><p className="muted">{s.done.length}/{ALL.length} хичээл дууссан. Өдөрт 5 минут.</p></div>
        <span className="chip saffron" aria-label={`${s.streak} хоног дараалан`}><Icon.flame />{s.streak} хоног дараалан</span></div>
      <Welcome />
      <div className="learn">
        <div className="stack-24" style={{ gap: 48 }}>
          {UNITS.map((u, ui) => {
            const open = unitUnlocked(ui, s.done, s.demo); const lvStart = ui === 0 || UNITS[ui - 1].level !== u.level;
            const lvUnits = UNITS.filter((x) => x.level === u.level && !x.kind); const lvDone = lvUnits.filter((x) => s.done.includes(x.lessons[x.lessons.length - 1].id)).length;
            const num = UNITS.slice(0, ui + 1).filter((x) => !x.kind).length;
            return (
            <section key={u.id} className={'unit' + (open ? '' : ' locked')} aria-labelledby={u.id} style={open ? undefined : { opacity: .55 }}>
              {lvStart && <div className="spread" style={{ marginBottom: 24, paddingBottom: 12, borderBottom: '2px solid var(--line)' }}>
                <h2 style={{ font: 'var(--text-h1)' }}>{u.level}. {LEVELS[u.level]}</h2>
                <span className="chip line">{lvDone}/{lvUnits.length} бүлэг</span>
              </div>}
              <div className="unithead">
                <span className="avatar" style={{ width: 48, height: 48, fontSize: 18 }}>{open ? (u.kind ? <span style={{ width: 24, height: 24, display: "block" }}><Icon.trophy /></span> : num) : <Icon.lock />}</span>
                <div><h2 id={u.id}>{u.title}</h2><p className="muted">{open ? u.subtitle : u.kind ? 'Түвшний бүх бүлгийг давбал нээгдэнэ' : 'Өмнөх бүлгийн шалгах цэгийг давбал нээгдэнэ'}</p></div>
              </div>
              <ol className="lessons">
                {u.lessons.map((l, li) => {
                  const done = s.done.includes(l.id), cur = open && l.id === next.id; const page = l.exercises.some((e) => e.type === 'write_page'); const q = !!l.kind;
                  return (
                    <li key={l.id}>
                      <button className={'lnode vfh' + (done ? ' done' : '') + (cur ? ' cur on' : '')} disabled={!open} onClick={() => go('app/lesson/' + l.id)} aria-label={`${l.title}${!open ? ', түгжээтэй' : done ? ', дууссан' : cur ? ', дараагийн хичээл' : ''}`}>
                        <span className="gl">{q ? <span style={{ width: 40, height: 40, display: 'block' }}>{l.kind === 'exam' ? <Icon.trophy /> : <Icon.star />}</span> : page ? <span style={{ width: 40, height: 40, display: 'block' }}><Icon.camera /></span> : <Bichig text={previewGlyph(l)} size={36} />}</span>
                        <span className="label">{l.title}</span>
                        <span className="state">{!open ? 'Түгжээтэй' : done ? (q ? 'Давсан' : 'Дууссан') : cur ? 'Одоо эхлэх' : q ? `${l.exercises.length} асуулт · 80%` : `${li + 1}-р хичээл`}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
            );
          })}
        </div>
        <aside className="stack-24">
          <section className="card stack" style={{ background: 'var(--pine)', color: 'var(--on-pine)' }}>
            <p className="label" style={{ opacity: .85 }}>Дараагийн хичээл</p>
            <h2>{next.title}</h2>
            <p style={{ opacity: .85 }}>{next.unit.title}</p>
            <button className="btn onpine big" onClick={() => go('app/lesson/' + next.id)}>{s.done.length ? 'Үргэлжлүүлэх' : 'Эхлэх'}</button>
            <p className="small khint" style={{ opacity: .8 }}>Хичээл дотор <kbd style={{ color: 'inherit' }}>1</kbd>–<kbd style={{ color: 'inherit' }}>4</kbd> сонгоно, <kbd style={{ color: 'inherit' }}>Enter</kbd> үргэлжлүүлнэ.</p>
          </section>
          <section className="card"><DayGrid /></section>
          <section className="card stack" style={{ gap: 8 }}>
            <div className="spread"><h3>Миний ахиц</h3><span className="label">{s.xp} XP</span></div>
            <p className="small muted">{s.name} · {s.streak} хоног дараалан</p>
            <button className="btn ghost sm" onClick={() => go('app/leaders')}>Ахиц харах</button>
          </section>
        </aside>
      </div>
    </div>
  );
}
