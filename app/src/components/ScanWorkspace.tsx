import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RECOGNIZER_KIND, recognizePage, type PageResult, type Word } from '../recognizer';
import { setMockHint } from '../recognizer/mock';
import { fileToCanvas, urlToCanvas, videoToCanvas } from '../lib/image';
import { data, demoPassage, loadConverter, passageById, passageTokens } from '../lib/data';
import { constrainPage, diffWords } from '../lib/diff';
import { useStore } from '../lib/store';
import { Bichig, Galig, Icon, MockBadge, Viewfinder, readability } from './ui';

type Phase = 'empty' | 'camera' | 'busy' | 'result';
const STEPS = ['Хуудсыг олж байна', 'Баганыг хайж байна', 'Үгсийг таньж байна'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const lexToks = () => data.lexicon.map((l) => ({ cyrillic: l.cyrillic, trad: l.trad }));

export function useCamera(enabled: boolean) {
  const ref = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let stream: MediaStream | undefined; let dead = false;
    if (!navigator.mediaDevices?.getUserMedia) { setError('Энэ төхөөрөмж камер нээж чадсангүй. Зураг сонгоод үргэлжлүүлээрэй.'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false })
      .then((s) => { if (dead) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; if (ref.current) { ref.current.srcObject = s; ref.current.play().catch(() => {}); } setLive(true); setError(''); })
      .catch(() => setError('Камер нээгдсэнгүй. Хөтчийн зөвшөөрлийг шалгах эсвэл зураг сонгоорой.'));
    return () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); setLive(false); };
  }, [enabled]);
  return { ref, error, live };
}

/** Corner brackets around a box, in page pixel space (drawn inside the overlay SVG). */
function BoxCorners({ b, pad }: { b: Word['bbox']; pad: number }) {
  const x0 = b.x - pad, y0 = b.y - pad, x1 = b.x + b.w + pad, y1 = b.y + b.h + pad;
  // Short arms (about a fifth of the narrow side) so the four corners stay clearly apart on thin word boxes.
  const l = Math.min(b.w, b.h) * 0.2 + pad * 0.5;
  const d = `M${x0} ${y0 + l}V${y0}H${x0 + l} M${x1 - l} ${y0}H${x1}V${y0 + l} M${x1} ${y1 - l}V${y1}H${x1 - l} M${x0 + l} ${y1}H${x0}V${y1 - l}`;
  return <path d={d} fill="none" stroke="var(--saffron)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />;
}

export default function ScanWorkspace({ variant = 'app', mode = 'read', passageId, onDone }: { variant?: 'app' | 'landing' | 'lesson'; mode?: 'read' | 'check'; passageId?: string; onDone?: () => void }) {
  const s = useStore();
  const [phase, setPhase] = useState<Phase>('empty');
  const [photo, setPhoto] = useState<string>('');
  const [res, setRes] = useState<PageResult | null>(null);
  const [pageUrl, setPageUrl] = useState('');
  const [sel, setSel] = useState<number | undefined>();
  const [hov, setHov] = useState<number | undefined>();
  const [step, setStep] = useState(0);
  const [err, setErr] = useState('');
  const [converterReady, setConverterReady] = useState(!!data.converter);
  const [drag, setDrag] = useState(false);
  const [pid, setPid] = useState(() => passageId ?? demoPassage()?.id ?? '');
  const file = useRef<HTMLInputElement>(null);
  const cam = useCamera(phase === 'camera');
  const passage = mode === 'check' ? passageById(pid) : demoPassage();
  const toks = useMemo(() => converterReady ? passageTokens(passage) : [], [passage, converterReady]);
  const words = res?.columns.flatMap((c) => c.words) ?? [];
  const colOf = useMemo(() => { const m: number[] = []; res?.columns.forEach((c, ci) => c.words.forEach(() => m.push(ci))); return m; }, [res]);
  const ops = res && mode === 'check' ? diffWords(toks.map((t) => t.cyrillic), words.map((w) => w.cyrillic)) : [];
  const bad = new Set(ops.filter((o) => o.kind !== 'ok' && o.gotIndex !== undefined).map((o) => o.gotIndex));

  const run = useCallback(async (src: HTMLCanvasElement) => {
    setErr(''); setSel(undefined); setHov(undefined); setRes(null);
    setMockHint({ passage: toks, lexicon: lexToks() });
    setPhoto(src.toDataURL('image/jpeg', 0.85)); setPhase('busy'); setStep(0);
    const t1 = setTimeout(() => setStep(1), 600), t2 = setTimeout(() => setStep(2), 1200);
    try {
      const [r] = await Promise.all([recognizePage(src), sleep(1900)]);
      const out = s.demo && mode === 'read' ? constrainPage(r, toks) : r;
      setPageUrl(out.pageImage.toDataURL('image/jpeg', 0.85)); setRes(out); setPhase('result');
    } catch (e) {
      console.error(e); setPhase('empty');
      setErr('Зургийг уншиж чадсангүй. Хуудсаа гэрэлтэй газар, яг дээрээс нь дахин аваарай.');
    } finally { clearTimeout(t1); clearTimeout(t2); }
  }, [toks, s.demo, mode]);
  const pick = async (f?: File | null) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { setErr('Зөвхөн зураг (JPG, PNG) оруулна уу.'); return; }
    try { run(await fileToCanvas(f)); } catch { setErr('Энэ зургийг нээж чадсангүй. Өөр зураг сонгоорой.'); }
  };
  const sample = async () => run(await urlToCanvas(import.meta.env.BASE_URL + 'demo/sample-page.jpg'));
  const reset = () => { setPhase('empty'); setRes(null); setSel(undefined); setPhoto(''); setErr(''); };
  const shoot = () => { const v = cam.ref.current; if (v && v.videoWidth) run(videoToCanvas(v)); };

  // keyboard + paste (app only)
  useEffect(() => {
    if (variant === 'landing') return;
    const typing = (e: Event) => { const t = e.target as HTMLElement; return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'; };
    const k = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (phase === 'empty' && e.key.toLowerCase() === 'o') { e.preventDefault(); file.current?.click(); }
      if (phase === 'empty' && e.key.toLowerCase() === 'j') { e.preventDefault(); sample(); }
      if (phase === 'result' && words.length) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setSel((i) => Math.min(words.length - 1, (i ?? -1) + 1)); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => Math.max(0, (i ?? 1) - 1)); }
        if (e.key === 'Escape') setSel(undefined);
        if (e.key.toLowerCase() === 'r') reset();
      }
    };
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) pick(f); };
    addEventListener('keydown', k); addEventListener('paste', paste);
    return () => { removeEventListener('keydown', k); removeEventListener('paste', paste); };
  });

  const active = hov ?? sel;
  const pw = res?.pageImage.width ?? 1, ph = res?.pageImage.height ?? 1;
  const selWord = sel !== undefined ? words[sel] : undefined;
  const selOp = sel !== undefined ? ops.find((o) => o.gotIndex === sel) : undefined;
  const expected = selOp && selOp.kind !== 'ok' && selOp.expected ? toks.find((t) => t.cyrillic === selOp.expected!.toLowerCase()) : undefined;
  const lowCount = words.filter((w) => w.confidence < 0.6).length;
  const compact = variant === 'landing';
  useEffect(() => {
    if (converterReady) return;
    let active = true;
    loadConverter().then(() => { if (active) setConverterReady(true); }).catch((e: unknown) => {
      console.error(e);
      if (active) setErr('Толь бичгийг ачаалж чадсангүй. Хуудсаа дахин ачаална уу.');
    });
    return () => { active = false; };
  }, [converterReady]);

  const stage = (
    <div className={'stage' + (drag ? ' drag' : '')}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
      style={compact ? { minHeight: 380 } : undefined}>
      {phase === 'empty' && (
        <Viewfinder className={drag ? '' : 'sm'} style={{ position: 'absolute', inset: drag ? 28 : 16, transition: 'inset .3s', pointerEvents: 'none' }} />
      )}
      {phase === 'empty' && (
        <div className="drop">
          <span className="glyph"><Icon.upload /></span>
          <div className="stack" style={{ gap: 6 }}>
            <h2>{drag ? 'Энд тавь' : mode === 'check' ? 'Бичсэн хуудсаа энд чирж тавь' : 'Гараар бичсэн хуудсаа энд чирж тавь'}</h2>
            <p className="muted">{mode === 'check' ? 'Сонгосон эхтэй үг бүрийг харьцуулж, нэг засвар өгнө.' : 'Монгол бичгээр бичсэн хуудсыг дээрээс нь, гэрэлтэй газар авсан зураг.'}</p>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            <button className="btn" onClick={sample}><Icon.image />Жишээ хуудас</button>
            <button className="btn ghost" onClick={() => file.current?.click()}><Icon.upload />Зураг сонгох</button>
            {!compact && <button className="btn ghost" onClick={() => setPhase('camera')}><Icon.camera />Камер</button>}
          </div>
          {!compact && <p className="small muted khint">Товч: <kbd>J</kbd> жишээ, <kbd>O</kbd> зураг сонгох, эсвэл <kbd>Ctrl</kbd>+<kbd>V</kbd> зураг буулгах</p>}
          {err && <p className="ember label" role="alert">{err}</p>}
        </div>
      )}
      {phase === 'camera' && (
        <div className="stack" style={{ alignItems: 'center', width: '100%' }}>
          <Viewfinder className="sm" style={{ width: '100%', aspectRatio: '3/4', maxHeight: '62vh', borderRadius: 20, background: '#0B2022', overflow: 'hidden' }}>
            <video ref={cam.ref} playsInline muted style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: 20 }} />
            {!cam.live && <p style={{ color: '#EEF5EF', padding: 32, textAlign: 'center', position: 'relative' }}>{cam.error || 'Камер нээж байна…'}</p>}
          </Viewfinder>
          <div className="row">
            <button className="btn ghost" onClick={reset}>Болих</button>
            <button className="shutter" onClick={shoot} disabled={!cam.live} aria-label="Зураг авах" />
            <button className="btn ghost" onClick={() => file.current?.click()}>Зураг сонгох</button>
          </div>
        </div>
      )}
      {(phase === 'busy' || phase === 'result') && (
        <div className="stack" style={{ alignItems: 'center', width: '100%' }}>
          <div className="pagewrap">
            <img src={phase === 'result' ? pageUrl : photo} alt={phase === 'result' ? 'Тэгшилсэн хуудас, үгс нь хүрээлэгдсэн' : 'Оруулсан зураг'} style={compact ? { maxHeight: 460 } : undefined} />
            {phase === 'busy' && <div className="sweep" aria-hidden="true" />}
            {phase === 'result' && res && (
              <svg viewBox={`0 0 ${pw} ${ph}`} preserveAspectRatio="none" role="group" aria-label="Хуудсан дээрх үгс">
                {words.map((w, i) => {
                  const low = w.confidence < 0.6 && !(mode === 'check' && !bad.has(i)), isBad = bad.has(i) || (mode === 'read' && low);
                  const on = active === i;
                  return (
                    <rect key={i} className="wbox" x={w.bbox.x} y={w.bbox.y} width={w.bbox.w} height={w.bbox.h} rx={Math.min(w.bbox.w, w.bbox.h) * 0.14}
                      fill={sel === i ? 'rgb(244 166 33 / .5)' : on ? 'rgb(244 166 33 / .28)' : isBad ? 'rgb(154 67 8 / .10)' : 'rgb(15 92 85 / .08)'}
                      stroke={isBad ? 'var(--ember)' : 'var(--pine)'} strokeWidth={sel === i ? 0 : 2.5} strokeDasharray={isBad ? '8 5' : undefined} vectorEffect="non-scaling-stroke"
                      style={{ animation: `fade .35s ${0.08 + colOf[i] * 0.16}s both` }}
                      role="button" tabIndex={compact ? -1 : 0} aria-label={w.cyrillic}
                      onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(undefined)} onClick={() => setSel(i)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(i); } }} />
                  );
                })}
                {active !== undefined && words[active] && <BoxCorners b={words[active].bbox} pad={Math.max(8, pw * 0.012)} />}
              </svg>
            )}
          </div>
          {phase === 'busy' && (
            <div className="stack" style={{ gap: 8, width: 'min(100%, 360px)' }} role="status" aria-live="polite">
              <div className="stepline" aria-hidden="true">{STEPS.map((_, i) => <span key={i} className={i <= step ? 'on' : ''} />)}</div>
              <p className="label" style={{ textAlign: 'center' }}>{STEPS[step]}…</p>
            </div>
          )}
          {phase === 'result' && <div className="row"><button className="btn ghost sm" onClick={reset}>Өөр хуудас{!compact && <kbd style={{ marginLeft: 4 }}>R</kbd>}</button></div>}
        </div>
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} data-testid="file" />
    </div>
  );

  // ----- right panel -----
  let panel;
  if (phase !== 'result' || !res) {
    panel = (
      <section className="panel" aria-label="Тайлбар">
        {mode === 'check' && variant !== 'lesson' && phase !== 'empty' && (
          <div className="stack" style={{ gap: 8 }}>
            <label className="label" htmlFor="psg">Аль эхийг бичсэн бэ?</label>
            <select id="psg" className="input" value={pid} onChange={(e) => setPid(e.target.value)}>
              {data.passages.map((x) => <option key={x.id} value={x.id}>{x.cyrillic.slice(0, 52)}{x.cyrillic.length > 52 ? '…' : ''}</option>)}
            </select>
            <p className="small muted" translate="no" style={{ lineHeight: '22px' }}>{passage?.cyrillic}</p>
          </div>
        )}
        <div className="stack" style={{ gap: 12 }}>
          <h3>{phase === 'busy' ? 'Багана бүрийг зүүнээс баруун тийш уншиж байна' : 'Юу гарах вэ?'}</h3>
          <ol className="stack" style={{ gap: 10, margin: 0, paddingLeft: 20 }}>
            <li>Зүүн талд хуудас чинь үг бүрээрээ хүрээлэгдэнэ.</li>
            <li>Баруун талд кирилл бичвэр гарна.</li>
            <li>Үг дээр очиход хоёр талд зэрэг тодорно. Дарвал босоо бичиг, кирилл уншлага, өөр хувилбарууд нь гарна.</li>
          </ol>
        </div>
        <MockBadge kind={RECOGNIZER_KIND} />
      </section>
    );
  } else {
    const okCount = ops.filter((o) => o.kind === 'ok').length;
    const fix = ops.find((o) => o.kind !== 'ok');
    const fixTok = fix?.expected ? toks.find((t) => t.cyrillic === fix.expected!.toLowerCase()) : undefined;
    panel = (
      <section className="panel" aria-label={mode === 'check' ? 'Шалгалтын дүн' : 'Кирилл бичвэр'}>
        <div className="spread" style={{ flexWrap: 'wrap' }}>
          <h2>{mode === 'check' ? 'Дүн' : 'Кирилл'}</h2>
          <span className="chip line">{mode === 'check' ? `${okCount}/${toks.length} үг таарлаа` : `${words.length} үг`}</span>
        </div>
        <MockBadge kind={RECOGNIZER_KIND} />
        <p className="wordline" aria-label="Кирилл бичвэр" translate="no">
          {words.map((w, i) => {
            const op = ops.find((o) => o.gotIndex === i);
            const low = mode === 'check' ? bad.has(i) : w.confidence < 0.6;
            return <button key={i} className={'wtok' + (low ? ' low' : '') + (sel === i ? ' sel' : hov === i ? ' hov' : '')}
              onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(undefined)} onFocus={() => setHov(i)} onBlur={() => setHov(undefined)} onClick={() => setSel(i)}>
              {mode === 'check' && op && op.kind === 'sub' ? op.got : w.cyrillic}</button>;
          })}
        </p>
        {mode === 'check' ? (
          fix ? (
            <div className="fix">
              {fixTok && <Bichig text={fixTok.trad} size={44} />}
              <div className="stack" style={{ gap: 4 }}>
                <h3>Нэг засвар</h3>
                <p>{fix.kind === 'miss' ? <>«{fix.expected}» гэдэг үг алга байна. Нэмээд бичээрэй.</> : fix.kind === 'extra' ? <>«{fix.got}» гэдэг үг илүү байна.</> : <>«{fix.expected}» гэж бичих байсан, «{fix.got}» гэж уншигдлаа. Үгийн төгсгөлийг тод бич.</>}</p>
                {fix.gotIndex !== undefined && <button className="btn quiet sm" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={() => setSel(fix.gotIndex)}>Хуудсан дээр харах</button>}
              </div>
            </div>
          ) : <p className="label" style={{ color: 'var(--pine)' }}>Бүх үг таарлаа. Сайн байна!</p>
        ) : (lowCount > 0 && <p className="small"><span className="ember label">{lowCount} үг бүдэг байна.</span> Тасархай зураастай үгийг дарж хувилбаруудыг нь хар.</p>)}
        {selWord ? (
          <div className="worddetail" aria-live="polite">
            <div className="stack" style={{ alignItems: 'center', gap: 6, minWidth: 72 }}>
              <Bichig text={selWord.trad || '—'} size={52} />
              {variant === 'lesson' && selWord.trad && selWord.cyrillic && <Galig text={selWord.cyrillic} style={{ textAlign: 'center' }} />}
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <p translate="no" style={{ font: '800 30px/36px var(--font-display)' }}>{selWord.cyrillic || '—'}</p>
              <p className="small">Уншигдах байдал: <b className={selWord.confidence < 0.6 ? 'ember' : ''}>{readability(selWord.confidence, RECOGNIZER_KIND)}</b> <span className="muted">(тооцоо)</span></p>
              {expected && <p className="small">Энд «<b translate="no">{expected.cyrillic}</b>» байх ёстой.</p>}
              <div className="stack" style={{ gap: 2 }}>
                <p className="small muted">Магадгүй:</p>
                {selWord.candidates.slice(0, 3).map((c, j) => (
                  <div key={j} className="cand"><Bichig text={c.trad} size={24} style={{ maxHeight: 56 }} />{variant === 'lesson' && c.cyrillic && <span className="label" lang="mn" translate="no">{c.cyrillic}</span>}</div>
                ))}
              </div>
            </div>
          </div>
        ) : <p className="small muted">Үг дээр дарж<span className="khint"> эсвэл <kbd>←</kbd> <kbd>→</kbd> товчоор</span> үг бүрийг босоо бичгээр нь хар.</p>}
        {variant === 'lesson' && onDone && <button className="btn block big" onClick={onDone}>Дуусгах</button>}
      </section>
    );
  }
  if (!converterReady) return <p className={err ? 'ember label' : 'small muted'} role={err ? 'alert' : 'status'}>{err || 'Толь бичгийг ачаалж байна…'}</p>;
  return <div className="ws">{stage}{panel}</div>;
}
