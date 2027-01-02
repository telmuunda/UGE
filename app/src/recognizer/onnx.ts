// Real recognizer (main-thread API). Runs core.ts inside a Web Worker; falls back to the main thread.
import type { Column, PageResult, Word } from '../types/recognizer';
import type { Hint, Need, Tok } from './core';

const MAX_SIDE = 1600; // photos are downscaled before layout
let hint: Hint = {};
/** optional context from the app (passage being practised / expected word). Used as a prior only. */
export function setHint(h: { passage?: Tok[]; word?: Tok | null; mode?: 'auto' | 'lexicon' }) {
  if (h.mode !== undefined) hint = { ...hint, mode: h.mode };
  if (h.passage !== undefined) hint = { ...hint, passage: h.passage };
  if (h.word !== undefined) hint = { ...hint, word: h.word };
}

const base = () => new URL(import.meta.env.BASE_URL + 'models/', location.href).href;
let worker: Worker | null = null, seq = 0;
const pending = new Map<number, { res: (v: any) => void; rej: (e: Error) => void }>();
let useWorker = typeof Worker !== 'undefined';

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (ev) => { const p = pending.get(ev.data.id); if (!p) return; pending.delete(ev.data.id); ev.data.ok ? p.res(ev.data.res) : p.rej(new Error(ev.data.err)); };
  worker.onerror = (e) => { console.warn('recognizer worker failed, using main thread', e); useWorker = false; for (const p of pending.values()) p.rej(new Error('worker error')); pending.clear(); worker = null; };
  return worker;
}

async function call(kind: 'init' | 'page' | 'word', need: Need, img?: ImageData): Promise<any> {
  if (useWorker) {
    try {
      const w = getWorker(), id = ++seq;
      return await new Promise((res, rej) => {
        pending.set(id, { res, rej });
        const rgba = img ? img.data : undefined;
        w.postMessage({ id, kind, need, base: base(), rgba, w: img?.width, h: img?.height, hint }); // copied, not transferred: the main-thread fallback still needs the pixels
      });
    } catch (e) { if (useWorker) throw e; }
  }
  const core = await import('./core');
  await core.init(base(), need);
  if (kind === 'init') return true;
  if (kind === 'page') return core.recognizePageCore(img!.data, img!.width, img!.height, hint).then((r) => {
    const g = new Uint8ClampedArray(r.page.w * r.page.h); for (let i = 0; i < g.length; i++) g[i] = r.page.d[i];
    return { ...r, page: { w: r.page.w, h: r.page.h, g } };
  });
  return core.recognizeWordCore(img!.data, img!.width, img!.height, hint);
}

/** load the runtime and the model this task needs */
export function preload(need: Need): Promise<unknown> { return call('init', need); }

function toImageData(src: HTMLCanvasElement, maxSide: number): ImageData {
  const s = Math.min(1, maxSide / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(src, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

export let lastDebug: { mode?: string; ms?: number; layoutMs?: number; raw?: string[][]; dens?: number[][] } = {};

export async function recognizePage(photo: HTMLCanvasElement): Promise<PageResult> {
  const t0 = performance.now();
  const r = await call('page', 'page', toImageData(photo, MAX_SIDE));
  const pageImage = document.createElement('canvas'); pageImage.width = r.page.w; pageImage.height = r.page.h;
  const ctx = pageImage.getContext('2d')!; const id = ctx.createImageData(r.page.w, r.page.h);
  for (let i = 0; i < r.page.g.length; i++) { const v = r.page.g[i]; id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  ctx.putImageData(id, 0, 0);
  lastDebug = { mode: r.mode, ms: r.ms, layoutMs: r.layoutMs, raw: r.raw, dens: r.dens };
  return { pageImage, columns: r.columns as Column[], trad: r.trad, cyrillic: r.cyrillic, confidence: r.confidence, ms: Math.round(performance.now() - t0) };
}

export async function recognizeWord(crop: HTMLCanvasElement): Promise<Word> {
  const r = await call('word', 'word', toImageData(crop, 800));
  return r.word as Word;
}
