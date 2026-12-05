import { useEffect, useRef, useState } from 'react';
import { data, demoPassage, loadConverter } from '../lib/data';
import { fileToCanvas } from '../lib/image';
import { ocrCyrillic } from '../lib/ocr';
import { query } from '../lib/router';
import { Icon, Progress } from '../components/ui';
import ScriptView from '../components/ScriptView';

export default function Convert() {
  const [dir, setDir] = useState<'c2t' | 't2c'>(() => (query().get('dir') === 't2c' ? 't2c' : 'c2t'));
  const [text, setText] = useState(() => query().get('t') ?? '');
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState('');
  const [hover, setHover] = useState<number | undefined>();
  const [converterReady, setConverterReady] = useState(!!data.converter);
  const file = useRef<HTMLInputElement>(null);
  const r = text.trim() && data.converter ? (dir === 'c2t' ? data.converter.cyrToTrad(text) : data.converter.tradToCyr(text)) : null;
  useEffect(() => {
    let active = true;
    loadConverter().then(() => { if (active) setConverterReady(true); }).catch((e: unknown) => {
      console.error(e);
      if (active) setErr('Хөрвүүлэгчийг ачаалж чадсангүй. Хуудсаа дахин ачаална уу.');
    });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(''), 1600); return () => clearTimeout(t); }, [copied]);
  const swap = () => { setText(r?.text ?? ''); setDir(dir === 'c2t' ? 't2c' : 'c2t'); };
  const copy = async (t: string, what: string) => { try { await navigator.clipboard.writeText(t); setCopied(what); } catch { setErr('Хуулж чадсангүй. Текстээ гараар сонгож хуулна уу.'); } };
  async function pick(f?: File) {
    if (!f) return; setErr(''); setBusy(0);
    try { const t = await ocrCyrillic(await fileToCanvas(f), (p) => setBusy(p)); setDir('c2t'); setText(t); if (!t) setErr('Зурган дээр кирилл бичвэр олдсонгүй. Илүү ойроос, тод зураг аваарай.'); }
    catch (e) { console.error(e); setErr('Зургийг уншиж чадсангүй. Текстээ бичиж оруулаарай.'); }
    finally { setBusy(null); }
  }
  const srcLabel = dir === 'c2t' ? 'Кирилл' : 'Монгол бичиг';
  const outLabel = dir === 'c2t' ? 'Монгол бичиг' : 'Кирилл';
  return (
    <div>
      <div className="pagehead">
        <div className="stack" style={{ gap: 6 }}>
          <h1>Хөрвүүлэгч</h1>
          <p className="muted">Бичих тусам хөрвөнө. Эхлээд толь бичгээс ({data.converter?.size ?? 0} үг) хайна, олдохгүй үгийг дүрмээр хөрвүүлж «ноорог» гэж тэмдэглэнэ.</p>
        </div>
      </div>
      <div className="conv">
        <section className="card stack" aria-label={srcLabel}>
          <div className="spread"><label className="label" htmlFor="src">{srcLabel}</label>
            {text && <button className="btn ghost sm" onClick={() => copy(text, 'src')}><Icon.copy />{copied === 'src' ? 'Хуулагдлаа' : 'Хуулах'}</button>}</div>
          <textarea id="src" className="input conv-in" value={text} onChange={(e) => setText(e.target.value)} lang={dir === 'c2t' ? 'mn' : 'mn-Mong'} autoFocus
            style={dir === 't2c' ? { fontFamily: 'var(--font-bichig)', fontSize: 24, lineHeight: '40px' } : { fontSize: 18 }}
            placeholder={dir === 'c2t' ? 'Энд кириллээр бич. Жишээ нь: Би монгол бичиг сурна.' : 'ᠮᠣᠩᠭᠤᠯ ᠪᠢᠴᠢᠭ'} />
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn quiet sm" onClick={() => setText(dir === 'c2t' ? demoPassage()?.cyrillic ?? '' : demoPassage()?.trad ?? '')}>Жишээ бичвэр</button>
            {dir === 'c2t' && <button className="btn ghost sm" onClick={() => file.current?.click()} disabled={busy !== null}><Icon.camera />Кирилл зурагнаас</button>}
            {text && <button className="btn ghost sm" onClick={() => setText('')}>Арилгах</button>}
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {busy !== null && <div className="stack" style={{ gap: 6 }} role="status"><p className="small">Кирилл үсгийг таньж байна… {Math.round(busy * 100)}%</p><Progress value={busy} /></div>}
          {err && <p className="ember label" role="alert">{err}</p>}
          {!converterReady && !err && <p className="small muted" role="status">Хөрвүүлэгчийг ачаалж байна…</p>}
        </section>
        <button className="iconbtn swap vfh" onClick={swap} aria-label="Чиглэлийг солих" title="Чиглэлийг солих" style={{ width: 56, height: 56 }}><Icon.swap /></button>
        <section className="stack" aria-label={outLabel} aria-live="polite">
          <div className="spread">
            <span className="row"><span className="label">{outLabel}</span>{r && (r.draft ? <span className="badge-draft" title="Зарим үгийг дүрмээр хөрвүүлсэн. Багшаар шалгуулаарай.">ноорог</span> : <span className="chip line">толь бичгээс</span>)}</span>
            {r && <button className="btn ghost sm" onClick={() => copy(r.text, 'out')}><Icon.copy />{copied === 'out' ? 'Хуулагдлаа' : 'Хуулах'}</button>}
          </div>
          {dir === 'c2t' ? (
            <div className="scriptbox">
              {r ? <ScriptView words={r.words} hover={hover} onHover={setHover} /> : <p className="muted" style={{ margin: 'auto', textAlign: 'center', maxWidth: 280 }}>Зүүн талд бичихэд энд босоо бичгээр гарна.</p>}
            </div>
          ) : (
            <div className="scriptbox" style={{ display: 'block' }}>
              {r ? <p translate="no" style={{ font: '400 22px/36px var(--font-body)' }}>{r.text}</p> : <p className="muted">Монгол бичгээр оруулахад энд кириллээр гарна.</p>}
            </div>
          )}
          {r && r.words.some((w) => w.alts.length || w.source === 'rules') && (
            <div className="card stack" style={{ gap: 10, padding: 20 }}>
              <p className="label">Шалгах үгс</p>
              {r.words.filter((w) => w.alts.length || w.source === 'rules').slice(0, 5).map((w, i) => (
                <div key={i} className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontWeight: 700, minWidth: 90 }}>{w.src}</span>
                  {[w.out, ...w.alts].map((a, j) => <span key={j} className={j ? 'chip line' : 'chip'} style={{ fontFamily: dir === 'c2t' ? 'var(--font-bichig)' : undefined, fontWeight: dir === 'c2t' ? 400 : 700, fontSize: dir === 'c2t' ? 18 : 14, background: j ? undefined : 'var(--mist)' }}>{a}</span>)}
                  {w.source === 'rules' && <span className="small muted">дүрмээр</span>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
