// Recognition core: layout -> CRNN (onnxruntime-web) -> CTC decode -> lexicon / passage snapping.
// Worker-safe: no DOM. Used by worker.ts (preferred) or directly on the main thread (fallback).
import * as ort from 'onnxruntime-web/wasm';
import { cropColumn, flatten, rgbaToGray, sauvola, stripToModelInput, wordSegments, layoutPage, type Gray } from './layout';
import { alignToPassage, decodeColumn, lev, normTrad, snapWord, type Charset, type LexEntry, type RawWord } from './decode';
import type { Box, Column, Word } from '../types/recognizer';

export type Tok = { cyrillic: string; trad: string };
export type Hint = { passage?: Tok[]; word?: Tok | null; mode?: 'auto' | 'lexicon' };
type PassageJ = { id: string; words: LexEntry[] };
type LexJ = { words: LexEntry[]; passages: PassageJ[] };

/** file name -> content hash (vite.config.ts): a changed model gets a new URL, an unchanged one is never re-downloaded */
declare const __MODEL_VERSIONS__: Record<string, string>;

let session: ort.InferenceSession | null = null;
let wordSession: ort.InferenceSession | null = null; // step-5000 model: better on isolated word crops (EVAL.md §5)
let charset: Charset | null = null;
let lexicon: LexJ | null = null;
export type Need = 'page' | 'word';

const MODEL_CACHE = 'uge-v3'; // same cache as public/sw.js, which serves and cleans up these URLs
/** Fetch through Cache Storage, so a file loaded before the service worker takes over is not downloaded again. */
async function load(url: string): Promise<Response> {
  let cache: Cache | null = null;
  if (url.includes('?v=')) try { cache = await caches.open(MODEL_CACHE); } catch { /* no Cache Storage here */ }
  const hit = await cache?.match(url); if (hit) return hit;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  try { await cache?.put(url, res.clone()); } catch { /* storage full: still usable */ }
  return res;
}
/** Model binary: the gzip copy made by scripts/copy-data.mjs when the browser can unpack it, else the plain file. */
async function loadBinary(baseUrl: string, f: string): Promise<Uint8Array> {
  const gz = f + '.gz.bin';
  const packed = !!__MODEL_VERSIONS__[gz] && typeof DecompressionStream !== 'undefined';
  const buf = new Uint8Array(await (await load(versioned(baseUrl, packed ? gz : f))).arrayBuffer());
  if (buf[0] !== 0x1f || buf[1] !== 0x8b) return buf; // plain file, or a server already unpacked it
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
const versioned = (baseUrl: string, f: string) => baseUrl + f + (__MODEL_VERSIONS__[f] ? '?v=' + __MODEL_VERSIONS__[f] : '');

/** run a loader once; a failed attempt is forgotten so the next call retries */
function once(fn: (baseUrl: string) => Promise<void>) {
  let p: Promise<void> | null = null;
  return (baseUrl: string) => { if (!p) { p = fn(baseUrl); p.catch(() => { p = null; }); } return p; };
}
const createSession = async (baseUrl: string, f: string) => ort.InferenceSession.create(await loadBinary(baseUrl, f), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
const initCommon = once(async (baseUrl) => {
  ort.env.wasm.wasmPaths = { mjs: versioned(baseUrl, 'ort-wasm-simd-threaded.mjs') };
  ort.env.wasm.numThreads = (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated ? 2 : 1;
  [charset, lexicon, ort.env.wasm.wasmBinary] = await Promise.all([
    load(versioned(baseUrl, 'charset.json')).then((r) => r.json()),
    load(versioned(baseUrl, 'lexicon.json')).then((r) => r.json()),
    loadBinary(baseUrl, 'ort-wasm-simd-threaded.wasm'),
  ]);
});
const initPage = once(async (baseUrl) => { await initCommon(baseUrl); session = await createSession(baseUrl, 'rec.onnx'); });
const initWord = once(async (baseUrl) => {
  await initCommon(baseUrl);
  try { wordSession = await createSession(baseUrl, 'rec_word.onnx'); }
  catch { await initPage(baseUrl); } // the page model also reads single words, a little less well
});
/** Load only what the task needs: full pages and single words use different models. */
export const init = (baseUrl: string, need: Need): Promise<void> => (need === 'word' ? initWord : initPage)(baseUrl);

async function runModel(data: Float32Array, W: number, sess: ort.InferenceSession = session!): Promise<{ logits: Float32Array; T: number; C: number }> {
  const out = await sess.run({ image: new ort.Tensor('float32', data, [1, 1, 64, W]) });
  const l = out.logits; const [T, , C] = l.dims as number[];
  return { logits: l.data as Float32Array, T, C };
}

const cleanTok = (s: string) => normTrad(s).replace(/[᠂᠃.,!?]/g, '').trim();

export type ColResult = { bbox: Box; raw: RawWord[]; boxes: Box[]; dens: number[] };

export async function recognizePageCore(rgba: Uint8ClampedArray, w: number, h: number, hint: Hint) {
  const t0 = performance.now();
  const photo = rgbaToGray(rgba, w, h);
  const fl = flatten(photo); let page = fl.page; const quad = fl.quad;
  const lp = layoutPage(page); page = lp.page; const ink = lp.ink, cols = lp.cols; // grid-aware ink threshold + deskew
  const layoutMs = Math.round(performance.now() - t0);
  const colRes: ColResult[] = [];
  for (const c of cols) {
    const cr = cropColumn(page, c);
    const mi = stripToModelInput(cr.strip);
    const { logits, T, C } = await runModel(mi.data, mi.W);
    const raw = decodeColumn(logits, T, C, charset!);
    mergeSuffixes(raw);
    const segs = wordSegments(ink, page.w, page.h, c, cr.wEff);
    const boxes = raw.map((r) => {
      let ya = cr.ystart + (r.f0 * 4) / mi.scale, yb = cr.ystart + (r.f1 * 4) / mi.scale;
      // snap the CTC span to the ink segments (vertical gaps) it overlaps
      const ov = segs.filter(([a, b]) => Math.min(b, yb) - Math.max(a, ya) > 0.3 * (b - a));
      if (ov.length) { ya = Math.min(...ov.map((q) => q[0])); yb = Math.max(...ov.map((q) => q[1])); }
      const xa = cr.cx + cr.slope * (ya - cr.ym), xb = cr.cx + cr.slope * (yb - cr.ym);
      const x0 = Math.min(xa, xb) - cr.wEff / 2, x1 = Math.max(xa, xb) + cr.wEff / 2;
      return { x: Math.round(x0), y: Math.round(ya), w: Math.round(x1 - x0), h: Math.max(4, Math.round(yb - ya)) };
    });
    const dens = boxes.map((b) => inkDensity(ink, page.w, page.h, b));
    colRes.push({ dens, bbox: { x: c.x0, y: c.y0, w: c.x1 - c.x0, h: c.y1 - c.y0 }, raw, boxes });
  }
  const columns = snapPage(colRes, hint);
  const words = columns.flatMap((c) => c.words);
  const confidence = words.length ? words.reduce((s, x) => s + x.confidence, 0) / words.length : 0;
  return {
    page, quad, columns,
    trad: columns.map((c) => c.trad).join(' '), cyrillic: columns.map((c) => c.cyrillic).join(' '),
    confidence, ms: Math.round(performance.now() - t0), mode: lastMode, layoutMs, raw: colRes.map((c) => c.raw.map((r) => r.text)), dens: colRes.map((c) => c.dens.map((d) => +d.toFixed(3))),
  };
}

let lastMode = 'lexicon';
export const STRUCK_DENSITY = 0.16;
/** fraction of ink pixels inside a word box (scribbled-out words are much denser than writing) */
function inkDensity(ink: Uint8Array, w: number, h: number, b: Box): number {
  let n = 0, t = 0;
  for (let y = Math.max(0, b.y); y < Math.min(h, b.y + b.h); y++) for (let x = Math.max(0, b.x); x < Math.min(w, b.x + b.w); x++) { t++; n += ink[y * w + x]; }
  return t ? n / t : 0;
}

const SUFFIXES = new Set(['ᠦ', 'ᠤ', 'ᠢ', 'ᠶᠢ', 'ᠢᠶᠡᠷ', 'ᠢᠶᠠᠷ', 'ᠳᠤ', 'ᠳᠦ', 'ᠲᠤ', 'ᠲᠦ', 'ᠤᠨ', 'ᠦᠨ', 'ᠶᠢᠨ', 'ᠡᠴᠡ', 'ᠠᠴᠠ', 'ᠪᠠᠷ', 'ᠪᠡᠷ', 'ᠪᠠᠨ', 'ᠪᠡᠨ', 'ᠢᠶᠡᠨ', 'ᠢᠶᠠᠨ', 'ᠳᠤᠷ', 'ᠳᠦᠷ', 'ᠲᠠᠢ', 'ᠲᠡᠢ']);
/** a suffix written detached (NNBSP gap) is often decoded as a separate word: re-attach when the joined form is a lexicon word or the piece is a bare suffix */
function mergeSuffixes(raw: RawWord[]) {
  const lex = lexicon!.words;
  for (let i = raw.length - 1; i > 0; i--) {
    const a = cleanTok(raw[i - 1].text), b = cleanTok(raw[i].text);
    if (!a || !b || /[᠂᠃]$/.test(raw[i - 1].text)) continue;
    const joined = a + '\u202f' + b;
    const inLex = lex.some((e) => lev(joined, e.t, 1) <= 1);
    const isSuf = SUFFIXES.has(b) || ([...b].length >= 3 && [...SUFFIXES].some((x) => [...x].length >= 3 && lev(b, x, 1) <= 1));
    if (isSuf || inLex) {
      raw[i - 1] = { text: raw[i - 1].text + '\u202f' + raw[i].text, f0: raw[i - 1].f0, f1: raw[i].f1, conf: Math.min(raw[i - 1].conf, raw[i].conf) };
      raw.splice(i, 1);
    }
  }
}

/** snap all words: passage-constrained if a passage is hinted or clearly matches, else per-word lexicon */
function snapPage(colRes: ColResult[], hint: Hint): Column[] {
  const lx = lexicon!;
  const flat: { ci: number; wi: number; raw: RawWord }[] = [];
  colRes.forEach((c, ci) => c.raw.forEach((raw, wi) => flat.push({ ci, wi, raw })));
  const recT = flat.map((f) => cleanTok(f.raw.text));
  // candidate passages: hinted one, else all known passages
  let passages: PassageJ[] = lx.passages;
  if (hint.passage && hint.passage.length) {
    passages = [{ id: 'hint', words: hint.passage.map((t) => ({ t: cleanTok(t.trad), tf: t.trad.replace(/[᠂᠃]/g, ''), c: t.cyrillic.replace(/[.,!?]/g, '') })).filter((e) => e.t) }];
  }
  let best: { p: PassageJ; map: number[]; cost: number } | null = null;
  if (recT.length >= 3 && hint.mode !== 'lexicon') for (const p of passages) {
    const r = alignToPassage(recT, p.words.map((e) => e.t));
    if (!best || r.cost < best.cost) best = { p, ...r };
  }
  const usePassage = best && (best.p.id === 'hint' ? best.cost < 0.75 : best.cost < 0.45);
  lastMode = usePassage ? `passage:${best!.p.id}` : 'lexicon';
  const prefer = new Set((hint.passage || []).map((t) => cleanTok(t.trad)));
  const lexSet = new Set(lx.words.map((e) => e.t));
  const allD = colRes.flatMap((c) => c.dens).filter((d) => d > 0.03).sort((a, b) => a - b), medDens = allD.length ? allD[allD.length >> 1] : 0.1;
  const out: Column[] = colRes.map((c) => ({ bbox: c.bbox, trad: '', cyrillic: '', words: [] as Word[] }));
  flat.forEach((f, k) => {
    let s = snapWord(f.raw.text, f.raw.conf, lx.words, prefer);
    if (usePassage) {
      const j = best!.map[k];
      if (j >= 0) {
        const e = best!.p.words[j], d = lev(recT[k], e.t), L = Math.max([...e.t].length, 1);
        if (d / L <= 0.6) {
          const conf = f.raw.conf * Math.max(0.3, 1 - d / L);
          const others = s.candidates.filter((x) => cleanTok(x.trad) !== e.t).slice(0, 2);
          const pu = (f.raw.text.match(/[᠂᠃]/g) || []).join(''), pc = pu.replace(/᠂/g, ',').replace(/᠃/g, '.');
          s = { trad: e.tf + pu, cyrillic: e.c + pc, confidence: conf, candidates: [{ trad: e.tf + pu, cyrillic: e.c + pc, score: +conf.toFixed(3) }, ...others] };
        }
      }
    }
    const col = out[f.ci], dens = colRes[f.ci].dens[f.wi];
    const snapped = lexSet.has(cleanTok(s.trad));
    // user rule: a scribbled / crossed-out word is NOT converted; it is returned flagged as struck
    if (dens > Math.max(STRUCK_DENSITY, 1.6 * medDens) && (!snapped || s.confidence < 0.8)) {
      col.words.push({ bbox: colRes[f.ci].boxes[f.wi], trad: '', cyrillic: '', confidence: 0, candidates: [], struck: true });
      return;
    }
    col.words.push({ bbox: colRes[f.ci].boxes[f.wi], trad: s.trad, cyrillic: s.cyrillic, confidence: +s.confidence.toFixed(3), candidates: s.candidates, ...(snapped || usePassage ? {} : { unknown: true }) });
  });
  // junk columns (grid remnants, specks): nothing snapped to a known word and nothing struck -> drop
  for (let i = out.length - 1; i >= 0; i--) {
    const ws = out[i].words as (Word & { unknown?: boolean })[];
    const cd = colRes[i].dens.length ? colRes[i].dens.reduce((q, d) => q + d, 0) / colRes[i].dens.length : 0;
    if (ws.length && ws.every((w) => w.unknown) && (cd < 0.03 || ws.reduce((q, w) => q + w.confidence, 0) / ws.length < 0.45)) out.splice(i, 1);
  }
  for (const w of out.flatMap((c) => c.words) as (Word & { unknown?: boolean })[]) delete w.unknown;
  for (const c of out) { c.trad = c.words.map((w) => w.trad).join(' '); c.cyrillic = c.words.map((w) => w.cyrillic).join(' '); }
  return out;
}

/** single word crop (vertical writing). Whole crop treated as one column. */
export async function recognizeWordCore(rgba: Uint8ClampedArray, w: number, h: number, hint: Hint) {
  const g: Gray = rgbaToGray(rgba, w, h);
  // trim to ink with Sauvola bbox (+margin)
  const ink = sauvola(g, Math.max(15, (Math.min(w, h) / 4) | 1));
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
  // test-time variants: several margins around the ink (single crops are framed differently from page columns); keep the most confident snap
  const lex = lexicon!.words.slice();
  const prefer = new Set<string>();
  if (hint.word) { const t = cleanTok(hint.word.trad); prefer.add(t); if (!lex.some((e) => e.t === t)) lex.push({ t, tf: hint.word.trad, c: hint.word.cyrillic }); }
  const ix0 = x0, ix1 = x1, iy0 = y0, iy1 = y1;
  let best: { s: ReturnType<typeof snapWord>; text: string; box: Box } | null = null;
  for (const mf of [0.04, 0.12, 0.25]) {
    const m = Math.round(mf * Math.max(ix1 - ix0, 10));
    const a0 = Math.max(0, ix0 - m), a1 = Math.min(w - 1, ix1 + m), b0 = Math.max(0, iy0 - m), b1 = Math.min(h - 1, iy1 + m);
    const sw = a1 - a0 + 1, sh = b1 - b0 + 1, d = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) d[y * sw + x] = g.d[(y + b0) * w + x + a0];
    const mi = stripToModelInput({ w: sw, h: sh, d });
    for (const sess of [wordSession ?? session!]) {
      const { logits, T, C } = await runModel(mi.data, mi.W, sess);
      const raw = decodeColumn(logits, T, C, charset!);
      const text = raw.map((r) => r.text).join(' ').trim();
      const conf = raw.length ? raw.reduce((q, r) => q + r.conf, 0) / raw.length : 0;
      const s = snapWord(text.replace(/ /g, '\u202f'), conf, lex, prefer);
      if (!best || s.confidence > best.s.confidence) best = { s, text, box: { x: a0, y: b0, w: sw, h: sh } };
    }
  }
  const s = best!.s, text = best!.text;
  const word: Word = { bbox: best!.box, trad: s.trad, cyrillic: s.cyrillic, confidence: +s.confidence.toFixed(3), candidates: s.candidates };
  return { word, raw: text };
}
