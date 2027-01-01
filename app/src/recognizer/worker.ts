// Web Worker: runs the whole recognizer off the main thread.
import { init, recognizePageCore, recognizeWordCore, type Hint, type Need } from './core';

type Req = { id: number; kind: 'init' | 'page' | 'word'; need: Need; base: string; rgba?: Uint8ClampedArray; w?: number; h?: number; hint?: Hint };
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);

self.onmessage = async (ev: MessageEvent<Req>) => {
  const q = ev.data;
  try {
    await init(q.base, q.need);
    if (q.kind === 'init') return post({ id: q.id, ok: true });
    if (q.kind === 'page') {
      const r = await recognizePageCore(q.rgba!, q.w!, q.h!, q.hint || {});
      const g = new Uint8ClampedArray(r.page.w * r.page.h); for (let i = 0; i < g.length; i++) g[i] = r.page.d[i];
      return post({ id: q.id, ok: true, res: { ...r, page: { w: r.page.w, h: r.page.h, g } } }, [g.buffer]);
    }
    const r = await recognizeWordCore(q.rgba!, q.w!, q.h!, q.hint || {});
    post({ id: q.id, ok: true, res: r });
  } catch (e) {
    post({ id: q.id, ok: false, err: String((e as Error)?.stack || e) });
  }
};
