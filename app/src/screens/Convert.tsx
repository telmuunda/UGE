import { useState } from 'react';
import { data, demoPassage } from '../lib/data';
import ScriptOut from '../components/ScriptOut';

export default function Convert() {
  const [dir, setDir] = useState<'c2t' | 't2c'>('c2t');
  const [text, setText] = useState('');
  const r = text.trim() ? (dir === 'c2t' ? data.converter.cyrToTrad(text) : data.converter.tradToCyr(text)) : null;
  const flip = () => { setDir(dir === 'c2t' ? 't2c' : 'c2t'); setText(r?.text ?? ''); };
  return (
    <div className="stack-24">
      <div>
        <h1>Хөрвүүлэгч</h1>
        <p className="muted">Албан бичгээ кирилл, монгол бичгийн хооронд хөрвүүлнэ үү. Эхлээд толь бичгээс хайж, олдохгүй бол дүрмээр хөрвүүлнэ.</p>
      </div>
      <div className="seg" role="tablist" aria-label="Чиглэл" style={{ maxWidth: 420 }}>
        <button role="tab" aria-selected={dir === 'c2t'} onClick={() => { setDir('c2t'); setText(''); }}>Кирилл → Бичиг</button>
        <button role="tab" aria-selected={dir === 't2c'} onClick={() => { setDir('t2c'); setText(''); }}>Бичиг → Кирилл</button>
      </div>
      <div className="scan-layout">
        <section className="card stack">
          <label className="label" htmlFor="src">{dir === 'c2t' ? 'Кирилл текст' : 'Монгол бичгийн текст'}</label>
          <textarea id="src" className="input" value={text} onChange={(e) => setText(e.target.value)} lang={dir === 'c2t' ? 'mn' : 'mn-Mong'}
            style={dir === 't2c' ? { fontFamily: 'var(--font-bichig)', fontSize: 22 } : undefined}
            placeholder={dir === 'c2t' ? 'Та текстээ энд бичнэ үү' : 'ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ'} />
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn quiet" onClick={() => setText(dir === 'c2t' ? demoPassage()?.cyrillic ?? '' : demoPassage()?.trad ?? '')}>Жишээ оруулах</button>
            {r && <button className="btn ghost" onClick={flip}>Эсрэгээр нь</button>}
          </div>
          <p className="small muted">Толь бичигт {data.converter.size} үг байна.</p>
        </section>
        {dir === 'c2t' ? <ScriptOut r={r} empty="Хөрвүүлсэн бичвэр энд босоо харагдана." /> : (
          <section className="card stack">
            <div className="spread"><h3>Кирилл</h3>{r && (r.draft ? <span className="badge-draft">ноорог</span> : <span className="chip line">толь бичгээс</span>)}</div>
            <p style={{ font: '400 22px/34px var(--font-body)', minHeight: 120 }}>{r?.text || <span className="muted">Хөрвүүлсэн текст энд гарна.</span>}</p>
            {r?.words.filter((w) => w.alts.length).slice(0, 4).map((w, i) => (
              <div key={i} className="row" style={{ flexWrap: 'wrap', gap: 8 }}><span style={{ fontFamily: 'var(--font-bichig)', fontSize: 20, minWidth: 80 }}>{w.src}</span>{[w.out, ...w.alts].map((a, j) => <span key={j} className={j ? 'chip line' : 'chip'}>{a}</span>)}</div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
