import { useEffect, type ReactNode, type CSSProperties } from 'react';
import { RECOGNIZER_KIND } from '../recognizer';
import { data } from '../lib/data';

export function Viewfinder({ children, className = '', style, cornerStyle }: { children?: ReactNode; className?: string; style?: CSSProperties; cornerStyle?: (i: number) => CSSProperties }) {
  return (
    <div className={'vf ' + className} style={style}>
      {children}
      {['c-tl', 'c-tr', 'c-br', 'c-bl'].map((c, i) => <i key={c} className={'corner ' + c} style={cornerStyle?.(i)} />)}
    </div>
  );
}
export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open, onClose]);
  if (!open) return null;
  return (<>
    <div className="sheet-backdrop" onClick={onClose} />
    <div className="sheet" role="dialog" aria-label={label}><div className="grab" />{children}</div>
  </>);
}
/** Digits inside vertical script stay upright: a run of digits (with spaces between them) is set as one
 *  horizontal, left-to-right group, the way Mongolian numbers are written, instead of being turned on its side. */
const DIGIT_RUN = /[᠐-᠙0-9]+(?:[ \u00a0]+[᠐-᠙0-9]+)*/g;
export function mnum(text: string): ReactNode {
  if (!text || !/[᠐-᠙0-9]/.test(text)) return text;
  const out: ReactNode[] = []; let last = 0;
  for (const m of text.matchAll(DIGIT_RUN)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(<span key={m.index} className="mnum">{m[0]}</span>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
/** Script (letters or digits) inside a Cyrillic sentence: draw it in the script font, not the body font's fallback,
 *  where Mongolian ᠑ (one) can look like a Latin 9. */
export function inlineMong(text: string): ReactNode {
  if (!text || !/[᠀-᢯]/.test(text)) return text;
  return text.split(/([᠀-᢯]+(?:[ \u00a0]+[᠀-᢯]+)*)/).map((p, i) => i % 2 ? <span key={i} className="mg-inline" lang="mn-Mong">{p}</span> : p);
}
export function Bichig({ text, size = 40, style }: { text: string; size?: number; style?: CSSProperties }) {
  return <span className="bichig" lang="mn-Mong" style={{ fontSize: size, lineHeight: 1.35, ...style }}>{mnum(text)}</span>;
}
/** Mongolian Galig under a script word: small muted Cyrillic text */
export function Galig({ text, style }: { text: string; style?: CSSProperties }) {
  return <span className="small muted" lang="mn" translate="no" style={{ display: 'block', fontStyle: 'italic', letterSpacing: 0.2, ...style }}>{text}</span>;
}
export function Progress({ value, label = "Явц" }: { value: number; label?: string }) {
  return <div className="track" role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>;
}
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const Icon = {
  home: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></svg>,
  path: () => <svg viewBox="0 0 24 24" {...P}><circle cx="7" cy="5" r="2" /><circle cx="17" cy="12" r="2" /><circle cx="7" cy="19" r="2" /><path d="M9 6l6 5M15 13l-6 5" /></svg>,
  camera: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  swap: () => <svg viewBox="0 0 24 24" {...P}><path d="M7 4v16M7 4L4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3" /></svg>,
  trophy: () => <svg viewBox="0 0 24 24" {...P}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" /></svg>,
  user: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>,
  flame: () => <svg viewBox="0 0 24 24" width="18" height="18" {...P}><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z" /></svg>,
  close: () => <svg viewBox="0 0 24 24" width="24" height="24" {...P}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  back: () => <svg viewBox="0 0 24 24" width="24" height="24" {...P}><path d="M15 5l-7 7 7 7" /></svg>,
  image: () => <svg viewBox="0 0 24 24" width="22" height="22" {...P}><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M20 16l-5-5-8 8" /></svg>,
  check: () => <svg viewBox="0 0 24 24" width="22" height="22" {...P} strokeWidth={3}><path d="M5 12l5 5 9-10" /></svg>,
  lock: () => <svg viewBox="0 0 24 24" width="22" height="22" {...P}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
  upload: () => <svg viewBox="0 0 24 24" {...P}><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>,
  copy: () => <svg viewBox="0 0 24 24" {...P}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>,
  sun: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  moon: () => <svg viewBox="0 0 24 24" {...P}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>,
  read: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" /><path d="M10 8v8M14 8v8" /></svg>,
  book: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 5a1 1 0 0 1 1-1h5a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 5a1 1 0 0 0-1-1h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z" /></svg>,
  install: () => <svg viewBox="0 0 24 24" {...P}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>,
  arrow: () => <svg viewBox="0 0 24 24" {...P}><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  star: () => <svg viewBox="0 0 24 24" width="22" height="22" {...P}><path d="M12 4l2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 16.2 7 19l1.2-5.6L4 9.6 9.6 9z" /></svg>,
};

/** Honesty rule: shown on every recognizer result while the recognizer is the mock. */
export function MockBadge() {
  if (RECOGNIZER_KIND !== 'mock') return null;
  return <span className="mockbadge" role="note">Үзүүлэн горим — жинхэнэ загвар удахгүй</span>;
}
/** Readability label. Real numbers only when the real model runs. */
export function readability(conf: number) {
  const word = conf >= 0.8 ? 'Тод' : conf >= 0.6 ? 'Дунд зэрэг' : 'Бүдэг';
  return RECOGNIZER_KIND === 'model' ? `${word}, ${Math.round(conf * 100)}%` : word;
}
/** Manuscript margin: a section word in vertical script. Uses lexicon spelling only. */
export function Margin({ cyr }: { cyr: string }) {
  const e = data.lexicon.find((l) => l.cyrillic === cyr);
  if (!e) return <div className="margin" aria-hidden="true" />;
  return (
    <div className="margin" aria-hidden="true">
      <span className="bichig" lang="mn-Mong">{mnum(e.trad)}</span>
    </div>
  );
}
