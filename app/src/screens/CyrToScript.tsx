import { useRef, useState } from 'react';
import { data, demoPassage } from '../lib/data';
import { fileToCanvas } from '../lib/image';
import { ocrCyrillic } from '../lib/ocr';
import { Icon, Progress } from '../components/ui';
import ScriptOut from '../components/ScriptOut';

export default function CyrToScript() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const r = text.trim() ? data.converter.cyrToTrad(text) : null;
  async function pick(f?: File) {
    if (!f) return; setErr(''); setBusy(0);
    try { const t = await ocrCyrillic(await fileToCanvas(f), (p) => setBusy(p)); setText(t); if (!t) setErr('Кирилл бичвэр олдсонгүй. Илүү ойроос, тод зураг аваарай.'); }
    catch (e) { console.error(e); setErr('Зургийг уншиж чадсангүй. Текстээ бичиж оруулаарай.'); }
    finally { setBusy(null); }
  }
  return (
    <div className="scan-layout">
      <section className="card stack">
        <label className="label" htmlFor="cyr">Кирилл текст</label>
        <textarea id="cyr" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Жишээ нь: Би монгол бичиг сурна." />
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn ghost" onClick={() => file.current?.click()} disabled={busy !== null}><Icon.camera />Зургаас унших</button>
          <button className="btn quiet" onClick={() => setText(demoPassage()?.cyrillic ?? '')}>Жишээ</button>
          <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        {busy !== null && <div className="stack" style={{ gap: 6 }} role="status"><p className="small">Кирилл үсгийг таньж байна… {Math.round(busy * 100)}%</p><Progress value={busy} /></div>}
        {err && <p className="ember label" role="alert">{err}</p>}
      </section>
      <ScriptOut r={r} empty="Кирилл текст бичих эсвэл зураг оруулахад энд босоо бичгээр гарна." />
    </div>
  );
}
