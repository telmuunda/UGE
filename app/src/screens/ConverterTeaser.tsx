import { useEffect, useState } from 'react';
import { data, loadConverter } from '../lib/data';
import ScriptView from '../components/ScriptView';

export default function ConverterTeaser() {
  const [text, setText] = useState('Монгол бичиг бол манай үндэсний бичиг');
  const [ready, setReady] = useState(!!data.converter);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    loadConverter().then(() => { if (active) setReady(true); }).catch((e: unknown) => {
      console.error(e);
      if (active) setError('Хөрвүүлэгчийг ачаалж чадсангүй. Хуудсаа дахин ачаална уу.');
    });
    return () => { active = false; };
  }, []);
  const r = text.trim() && data.converter ? data.converter.cyrToTrad(text) : null;
  return (
    <div className="convteaser">
      <div className="card stack" style={{ background: 'var(--mist)' }}>
        <label className="label" htmlFor="teaser">Кириллээр бич</label>
        <textarea id="teaser" className="input" value={text} onChange={(e) => setText(e.target.value)} style={{ minHeight: 120, fontSize: 18 }} />
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {r && (r.draft ? <span className="badge-draft" title="Зарим үгийг дүрмээр хөрвүүлсэн">ноорог</span> : <span className="chip line">толь бичгээс</span>)}
          <a className="btn quiet sm" href={'#/app/convert?t=' + encodeURIComponent(text)}>Хөрвүүлэгчид нээх</a>
        </div>
        {!ready && !error && <p className="small muted" role="status">Хөрвүүлэгчийг ачаалж байна…</p>}
        {error && <p className="small ember" role="alert">{error}</p>}
      </div>
      <div className="scriptbox" style={{ background: 'var(--mist)', minHeight: 280 }} aria-live="polite">
        {r ? <ScriptView words={r.words} size={36} /> : <p className="muted" style={{ margin: 'auto' }}>Бичихэд энд босоо гарна.</p>}
      </div>
    </div>
  );
}
