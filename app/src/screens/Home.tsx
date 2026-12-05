import { go } from '../lib/router';
import { didToday, localDate, useStore } from '../lib/store';
import { nextLesson, previewGlyph } from '../lib/content';
import { Bichig, Icon, Progress, Viewfinder } from '../components/ui';

export default function Home() {
  const s = useStore();
  const l = nextLesson(s.done);
  const doneToday = didToday();
  const count = Math.min(21, s.days.length);
  const idx = l.unit.lessons.findIndex((x) => x.id === l.id);
  return (
    <div className="stack-24">
      <div>
        <h1>Сайн уу, {s.name}</h1>
        <p className="muted">{doneToday ? 'Өнөөдрийн хичээл хийгдсэн. Маргааш уулзъя.' : 'Өнөөдөр 5 минут гаргаад нэг хичээл хийе.'}</p>
      </div>
      <div className="grid2">
        <section className="card stack-24" aria-labelledby="today">
          <div className="spread">
            <div>
              <h2 id="today">Өнөөдрийн хичээл</h2>
              <p className="muted">{l.unit.title}, {idx + 1}-р хичээл: {l.title}</p>
            </div>
          </div>
          <Viewfinder style={{ height: 220, margin: '0 24px' }}>
            <Bichig text={previewGlyph(l)} size={80} />
          </Viewfinder>
          <button className="btn block big" onClick={() => go('lesson/' + l.id)}>{s.done.length ? 'Үргэлжлүүлэх' : 'Эхлэх'}</button>
        </section>
        <div className="stack-24">
          <button className="card" onClick={() => go('scan')} style={{ border: 0, cursor: 'pointer', textAlign: 'left', background: 'var(--pine)', color: 'var(--on-pine)', display: 'flex', gap: 16, alignItems: 'center' }}>
            <span style={{ width: 64, height: 64, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'color-mix(in srgb, var(--on-pine) 16%, transparent)', flex: 'none' }}>
              <span style={{ width: 32, height: 32, display: 'block' }}><Icon.camera /></span>
            </span>
            <span className="stack" style={{ gap: 2 }}>
              <span style={{ font: '800 20px/26px var(--font-display)' }}>Хуудсаа уншуулах</span>
              <span style={{ opacity: .85 }}>Гараар бичсэнээ зураг ав, кирилл болгоё</span>
            </span>
          </button>
          <section className="card stack" aria-labelledby="ch">
            <div className="spread">
              <h3 id="ch">21 хоногийн сорил</h3>
              <span className="label">{count}/21</span>
            </div>
            <Progress value={count / 21} />
            <div className="days" aria-hidden="true">
              {Array.from({ length: 21 }, (_, i) => {
                const done = i < count; const today = !doneToday && i === count;
                return <span key={i} className={'day' + (done ? ' done' : '') + (today ? ' today' : '')}>{i + 1}</span>;
              })}
            </div>
            <p className="small muted">{doneToday ? `Өнөөдөр (${localDate().slice(5)}) тэмдэглэгдлээ.` : `Өнөөдөр нэг хичээл хийвэл ${count + 1} дэх өдөр болно.`}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
