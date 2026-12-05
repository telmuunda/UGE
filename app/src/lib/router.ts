import { useSyncExternalStore } from 'react';
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export function useRoute() { const h = useSyncExternalStore(sub, () => location.hash); return (h.replace(/^#\/?/, '') || 'home').split('?')[0].split('/'); }
export const go = (path: string) => { location.hash = '/' + path; scrollTo(0, 0); };
