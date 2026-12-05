import { useEffect, useRef, useState, type ReactNode } from 'react';
import { recognizePage, recognizeWord, type PageResult, type Word } from '../recognizer';
import { cropCanvas, fileToCanvas, pageBounds, urlToCanvas, videoToCanvas } from '../lib/image';
import { useStore } from '../lib/store';
import { Icon, Viewfinder } from './ui';

type Phase = 'live' | 'snap' | 'close' | 'result';
type Rect = { x: number; y: number; w: number; h: number };
export type Mark = 'ok' | 'bad' | undefined;
const STEPS = ['Хуудсыг олж байна', 'Баганыг хайж байна', 'Үгсийг таньж байна'];

export function useCamera(enabled: boolean) {
  const ref = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let stream: MediaStream | undefined; let dead = false;
    if (!navigator.mediaDevices?.getUserMedia) { setError('Энэ төхөөрөмж камер нээж чадсангүй.'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false })
      .then((s) => { if (dead) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; if (ref.current) { ref.current.srcObject = s; ref.current.play().catch(() => {}); } setLive(true); setError(''); })
      .catch(() => setError('Камер нээгдсэнгүй. Зураг сонгоод үргэлжлүүлээрэй.'));
    return () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); setLive(false); };
  }, [enabled]);
  return { ref, error, live };
}

export default function ScanStage(props: {
  mode: 'page' | 'word';
  onPage?: (r: PageResult) => void; onWord?: (w: Word) => void; onReset?: () => void;
  onWordTap?: (w: Word, i: number) => void; selected?: number; marks?: (w: Word, i: number) => Mark;
  side?: ReactNode; hint?: ReactNode; beforeScan?: () => void;
}) {
  const { mode } = props;
  const s = useStore();
  const [phase, setPhase] = useState<Phase>('live');
  const [photo, setPhoto] = useState<{ url: string; ar: number } | null>(null);
  const [page, setPage] = useState<{ url: string; ar: number; r: PageResult } | null>(null);
  const [box, setBox] = useState<Rect>({ x: 0, y: 0, w: 1, h: 1 });
  const [step, setStep] = useState(0);
  const [err, setErr] = useState('');
  const cam = useCamera(phase === 'live');
  const file = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (f: () => void, ms: number) => timers.current.push(window.setTimeout(f, ms));

  async function run(src: HTMLCanvasElement) {
    setErr(''); props.beforeScan?.();
    if (mode === 'word') {
      const side = Math.min(src.width, src.height) * 0.6;
      src = cropCanvas(src, (src.width - side) / 2, (src.height - side) / 2, side, side);
    }
    setPhoto({ url: src.toDataURL('image/jpeg', 0.85), ar: src.width / src.height });
    setBox(mode === 'word' ? { x: 0.06, y: 0.06, w: 0.88, h: 0.88 } : { x: 0, y: 0, w: 1, h: 1 });
    setPhase('snap'); setStep(0);
    const pb = mode === 'page' ? pageBounds(src) : { x: 0.14, y: 0.14, w: 0.72, h: 0.72 };
    requestAnimationFrame(() => requestAnimationFrame(() => setBox(pb)));
    later(() => { setPhase('close'); setStep(1); setBox({ x: pb.x + pb.w * 0.025, y: pb.y + pb.h * 0.02, w: pb.w * 0.95, h: pb.h * 0.96 }); }, 700);
    later(() => setStep(2), 1300);
    const minWait = new Promise((r) => setTimeout(r, 1700));
    try {
      if (mode === 'page') {
        const [r] = await Promise.all([recognizePage(src), minWait]);
        setPage({ url: r.pageImage.toDataURL('image/jpeg', 0.85), ar: r.pageImage.width / r.pageImage.height, r });
        setBox({ x: 0, y: 0, w: 1, h: 1 }); setPhase('result'); props.onPage?.(r); peek();
      } else {
        const [w] = await Promise.all([recognizeWord(src), minWait]);
        setBox({ x: 0.04, y: 0.04, w: 0.92, h: 0.92 }); setPhase('result'); props.onWord?.(w); peek();
      }
    } catch (e) { console.error(e); setErr('Уншиж чадсангүй. Гэрэлтэй газар дахин зураг аваарай.'); reset(); }
  }
  function peek() { if (innerWidth < 960) later(() => document.querySelector('.panel')?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 900); }
  function reset() { timers.current.forEach(clearTimeout); setPhase('live'); setPhoto(null); setPage(null); setBox({ x: 0, y: 0, w: 1, h: 1 }); props.onReset?.(); }
  const shoot = () => { const v = cam.ref.current; if (v && v.videoWidth) run(videoToCanvas(v)); };
  const pick = async (f?: File) => { if (f) run(await fileToCanvas(f)); };
  const sample = async () => run(await urlToCanvas(import.meta.env.BASE_URL + 'demo/sample-page.jpg'));

  const ar = phase === 'result' && page ? page.ar : photo ? photo.ar : mode === 'word' ? 1 : 3 / 4;
  const inset = phase === 'live' ? (mode === 'word' ? 0.2 : 0.06) : 0;
  const b = phase === 'live' ? { x: inset, y: inset, w: 1 - 2 * inset, h: 1 - 2 * inset } : box;
  const corner = (i: number) => {
    const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
    const top = pct(b.y), left = pct(b.x), right = pct(1 - b.x - b.w), bottom = pct(1 - b.y - b.h);
    return [{ top, left }, { top, right }, { bottom, right }, { bottom, left }][i];
  };
  const words = page?.r.columns.flatMap((c) => c.words) ?? [];
  const pw = page?.r.pageImage.width ?? 1, ph = page?.r.pageImage.height ?? 1;
  const busy = phase === 'snap' || phase === 'close';

  const stage = (
    <div className="stack" style={{ alignItems: 'center' }}>
      <div style={{ width: '100%', maxWidth: `calc(${phase === 'result' ? 56 : innerWidth < 480 ? 44 : 52}vh * ${ar})`, margin: '0 auto' }}>
        <Viewfinder className="stage" style={{ aspectRatio: String(ar), width: '100%', borderRadius: 24, background: phase === 'live' ? '#0b2022' : 'var(--card)', overflow: 'visible' }} cornerStyle={corner}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 24, overflow: 'hidden' }}>
            {phase === 'live' && (<>
              <video ref={cam.ref} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: cam.live ? 'block' : 'none' }} />
              {!cam.live && (
                <div className="stack" style={{ position: 'absolute', inset: 0, placeItems: 'center', justifyContent: 'center', padding: 48, textAlign: 'center', color: '#EEF5EF' }}>
                  <p style={{ font: '600 18px/26px var(--font-display)' }}>{mode === 'word' ? 'Нэг үгээ жаазанд багтаа' : 'Хуудсаа жаазанд багтаа'}</p>
                  <p style={{ color: '#A6BFBB' }}>{cam.error || 'Камер нээж байна…'}</p>
                </div>
              )}
            </>)}
            {phase !== 'live' && phase !== 'result' && photo && <img src={photo.url} alt="Авсан зураг" style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block', filter: phase === 'close' ? 'saturate(.6)' : undefined, transition: 'filter .5s' }} />}
            {phase === 'result' && mode === 'word' && photo && <img src={photo.url} alt="Авсан үг" style={{ width: '100%', height: '100%', display: 'block' }} />}
            {phase === 'result' && page && (<>
              <img src={page.url} alt="Тэгшилсэн хуудас" style={{ width: '100%', height: '100%', display: 'block', animation: 'fade .4s' }} />
              <svg viewBox={`0 0 ${pw} ${ph}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                {words.map((w, i) => {
                  const low = w.confidence < 0.6, m = props.marks?.(w, i), sel = props.selected === i;
                  const stroke = m === 'bad' || (m === undefined && low) ? 'var(--ember)' : 'var(--pine)';
                  return (
                    <rect key={i} x={w.bbox.x} y={w.bbox.y} width={w.bbox.w} height={w.bbox.h} rx={Math.min(w.bbox.w, w.bbox.h) * 0.12}
                      fill={sel ? 'rgb(244 166 33 / .38)' : low || m === 'bad' ? 'rgb(154 67 8 / .08)' : 'rgb(15 92 85 / .10)'} stroke={stroke}
                      strokeWidth={low || m === 'bad' ? 4 : 3} strokeDasharray={low && m !== 'ok' ? '10 6' : undefined} vectorEffect="non-scaling-stroke"
                      style={{ cursor: 'pointer', animation: `fade .3s ${0.15 + i * 0.035}s both` }} onClick={() => props.onWordTap?.(w, i)}>
                      <title>{w.cyrillic}</title>
                    </rect>
                  );
                })}
              </svg>
              {words.map((w, i) => (w.confidence < 0.6 && props.marks?.(w, i) !== 'ok') ? (
                <button key={'l' + i} onClick={() => props.onWordTap?.(w, i)} style={{ position: 'absolute', left: `${(w.bbox.x / pw) * 100}%`, top: `${(w.bbox.y / ph) * 100}%`, transform: 'translateY(calc(-100% - 4px))',
                  background: 'var(--ember)', color: s.theme === 'dark' ? '#10292A' : '#fff', border: 0, borderRadius: 999, padding: '2px 8px', font: '700 12px/16px var(--font-body)', cursor: 'pointer', whiteSpace: 'nowrap', animation: `fade .3s ${0.2 + i * 0.035}s both` }}>
                  Тодорхойгүй
                </button>
              ) : null)}
            </>)}
          </div>
        </Viewfinder>
      </div>
      {busy && <div className="chip" role="status" aria-live="polite" style={{ gap: 10 }}><span className="spinner" />{STEPS[step]}…</div>}
      {err && <p className="ember label" role="alert">{err}</p>}
      {phase === 'live' && (
        <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn ghost" onClick={() => file.current?.click()}><Icon.image />Зураг сонгох</button>
          <button className="shutter" onClick={shoot} disabled={!cam.live} aria-label="Зураг авах" />
          {s.demo ? <button className="btn ghost" onClick={sample}>Жишээ хуудас</button> : <span style={{ width: 150 }} className="spacer-btn" />}
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} data-testid="file" />
        </div>
      )}
      {phase === 'result' && <button className="btn ghost" onClick={reset}>Дахин авах</button>}
    </div>
  );
  return (
    <div className="scan-layout">
      <div>{phase === 'live' && props.hint}{stage}</div>
      {phase === 'result' && props.side}
    </div>
  );
}
