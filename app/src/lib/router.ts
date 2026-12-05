import { useSyncExternalStore } from 'react';
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
const LEGACY: Record<string, string> = { home: 'app/learn', path: 'app/learn', scan: 'app/scan', convert: 'app/convert', leaders: 'app/leaders', profile: 'app/profile', onboarding: 'app/learn' };
const isNative = () => !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
/** Route segments, e.g. [] for landing, ['app','scan'], ['app','lesson','u1l1']. Legacy routes are rewritten. */
export function useRoute() {
  const h = useSyncExternalStore(sub, () => location.hash);
  let p = h.replace(/^#\/?/, '').split('?')[0];
  if (!p && isNative()) p = 'app/learn';
  const seg = p.split('/').filter(Boolean);
  if (seg[0] && LEGACY[seg[0]]) return LEGACY[seg[0]].split('/');
  if (seg[0] === 'lesson') return ['app', ...seg];
  return seg;
}
export const query = () => new URLSearchParams(location.hash.split('?')[1] ?? '');
export const go = (path: string) => { location.hash = '/' + path.replace(/^\//, ''); scrollTo(0, 0); };
