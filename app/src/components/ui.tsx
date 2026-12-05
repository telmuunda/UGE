import { scriptToGalig } from '../../../converter/index';
import { useEffect, useRef, type ReactNode, type CSSProperties } from 'react';

export function LogoIcon({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#0F5C55" />
      <g fill="none" stroke="#F4A621" strokeWidth="4" strokeLinecap="round">
        <path d="M10 18v-5a3 3 0 0 1 3-3h5M30 10h5a3 3 0 0 1 3 3v5M38 30v5a3 3 0 0 1-3 3h-5M18 38h-5a3 3 0 0 1-3-3v-5" />
      </g>
      <text x="24" y="29.5" textAnchor="middle" fontFamily="Montserrat" fontWeight="800" fontSize="12" fill="#fff">ҮГЭ</text>
    </svg>
  );
}
export function Logo({ onLongPress }: { onLongPress?: () => void }) {
  const t = useRef<number | undefined>(undefined);
  const start = () => { t.current = window.setTimeout(() => onLongPress?.(), 700); };
  const stop = () => clearTimeout(t.current);
  return (
    <button className="row logo-btn" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', gap: 10, userSelect: 'none', WebkitTouchCallout: 'none' }}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()} aria-label="ҮГЭ">
      <LogoIcon /><span style={{ font: '800 22px/1 var(--font-display)', letterSpacing: '.02em', color: 'var(--ink)' }}>ҮГЭ</span>
    </button>
  );
}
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
export function Bichig({ text, size = 40, style }: { text: string; size?: number; style?: CSSProperties }) {
  return <span className="bichig" lang="mn-Mong" style={{ fontSize: size, lineHeight: 1.35, ...style }}>{text}</span>;
}
/** galig (letter-by-letter Latin) under a script word: small muted text */
export function Galig({ text, style }: { text: string; style?: CSSProperties }) {
  return <span className="small muted" style={{ display: 'block', fontStyle: 'italic', letterSpacing: 0.2, ...style }}>{scriptToGalig(text)}</span>;
}
export function Progress({ value }: { value: number }) {
  return <div className="track" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>;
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
  star: () => <svg viewBox="0 0 24 24" width="22" height="22" {...P}><path d="M12 4l2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 16.2 7 19l1.2-5.6L4 9.6 9.6 9z" /></svg>,
};
