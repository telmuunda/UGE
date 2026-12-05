// Mock recognizer: finds real ink columns/words on the photo (projection profiles) and labels them
// with the hinted passage/word. Lets the whole UI run before the model exists.
import type { Box, Candidate, Column, PageResult, Word } from '../types/recognizer';
import { setHint } from './onnx';

type Tok = { cyrillic: string; trad: string };
let hintPassage: Tok[] = [];
let hintWord: Tok | null = null;
let distractors: Tok[] = [];
/** App-side hint (mock only; the real model ignores it). */
export function setMockHint(h: { passage?: Tok[]; word?: Tok | null; lexicon?: Tok[] }) {
  setHint({ passage: h.passage, word: h.word }); // forward to the real recognizer (prior only)
  if (h.passage) hintPassage = h.passage;
  if (h.word !== undefined) hintWord = h.word;
  if (h.lexicon) distractors = h.lexicon;
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function toGray(src: HTMLCanvasElement, maxSide = 1100) {
  const s = Math.min(1, maxSide / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data; const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
  return { c, g, w, h, s };
}
function runs(p: Float32Array | number[], thr: number, minGap: number, minLen: number) {
  const out: [number, number][] = []; let start = -1, lastOn = -1e9;
  for (let i = 0; i < p.length; i++) {
    if (p[i] > thr) { if (start < 0 || i - lastOn > minGap) { if (start >= 0) out.push([start, lastOn]); start = i; } lastOn = i; }
  }
  if (start >= 0) out.push([start, lastOn]);
  return out.filter(([a, b]) => b - a >= minLen);
}
/** Page bounds: the bright paper against a darker desk (falls back to a small inset). */
export function findPage(g: Float32Array, w: number, h: number): Box {
  const col = new Float32Array(w), row = new Float32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = g[y * w + x]; col[x] += v / h; row[y] += v / w; }
  const span = (p: Float32Array, n: number) => {
    let mn = 1, mx = 0; for (const v of p) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    if (mx - mn < 0.12) return [Math.round(n * 0.03), Math.round(n * 0.97)];
    const t = mn + (mx - mn) * 0.55; let a = 0, b = n - 1;
    while (a < n && p[a] < t) a++; while (b > 0 && p[b] < t) b--;
    return b - a < n * 0.3 ? [Math.round(n * 0.03), Math.round(n * 0.97)] : [a, b];
  };
  const [x0, x1] = span(col, w), [y0, y1] = span(row, h);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function hash(s: string) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295; }
function mutate(t: Tok): Tok { const c = t.cyrillic; return { cyrillic: c.length > 3 ? c.slice(0, -2) + c.slice(-1) : c + 'н', trad: t.trad.length > 2 ? t.trad.slice(0, -1) : t.trad }; }
function cands(t: Tok, conf: number): Candidate[] {
  const others = distractors.filter((d) => d.cyrillic !== t.cyrillic && d.cyrillic[0] === t.cyrillic[0]).slice(0, 2);
  const pool = others.length < 2 ? [...others, mutate(t)] : others;
  return [{ ...t, score: conf }, ...pool.slice(0, 2).map((p, i) => ({ ...p, score: +(conf * (0.4 - i * 0.15)).toFixed(2) }))];
}

export async function recognizePage(photo: HTMLCanvasElement): Promise<PageResult> {
  const t0 = performance.now();
  const { c, g, w, h, s } = toGray(photo); await tick();
  const pb = findPage(g, w, h);
  // flattened page: crop to page, boost contrast
  const page = document.createElement('canvas'); page.width = Math.round(pb.w / s); page.height = Math.round(pb.h / s);
  const pctx = page.getContext('2d')!; pctx.filter = 'grayscale(1) contrast(1.35) brightness(1.06)';
  pctx.drawImage(photo, pb.x / s, pb.y / s, pb.w / s, pb.h / s, 0, 0, page.width, page.height); await tick();
  // ink mask inside page
  let mean = 0; for (let y = pb.y; y < pb.y + pb.h; y++) for (let x = pb.x; x < pb.x + pb.w; x++) mean += g[y * w + x];
  mean /= pb.w * pb.h; const thr = mean - 0.22;
  const mx = Math.round(pb.w * 0.06), my = Math.round(pb.h * 0.04);
  const colP = new Float32Array(pb.w);
  for (let y = my; y < pb.h - my; y++) for (let x = mx; x < pb.w - mx; x++) if (g[(pb.y + y) * w + pb.x + x] < thr) colP[x]++;
  for (let i = 0; i < colP.length; i++) colP[i] /= pb.h; await tick();
  const cols = runs(colP, 0.004, Math.round(pb.w * 0.015), Math.round(pb.w * 0.012));
  const toks = hintPassage.length ? hintPassage : [{ cyrillic: 'монгол', trad: 'ᠮᠣᠩᠭᠣᠯ' }];
  type Seg = { x0: number; x1: number; y0: number; y1: number; col: number };
  let segs: Seg[] = [];
  cols.forEach(([x0, x1], ci) => {
    const rowP = new Float32Array(pb.h);
    for (let y = my; y < pb.h - my; y++) for (let x = x0; x <= x1; x++) if (g[(pb.y + y) * w + pb.x + x] < thr) rowP[y]++;
    for (let i = 0; i < rowP.length; i++) rowP[i] /= x1 - x0 + 1;
    const gap = Math.max(Math.round(pb.h * 0.008), Math.round((x1 - x0) * 0.28));
    for (const [y0, y1] of runs(rowP, 0.03, gap, Math.round(pb.h * 0.012))) segs.push({ x0, x1, y0, y1, col: ci });
  });
  await tick();
  if (!segs.length) { // fallback grid
    const n = toks.length, per = 3, nc = Math.ceil(n / per);
    for (let i = 0; i < n; i++) { const ci = Math.floor(i / per), ri = i % per; const cw = pb.w / (nc + 1);
      segs.push({ col: ci, x0: Math.round(cw * (ci + 0.7)), x1: Math.round(cw * (ci + 1.2)), y0: Math.round(pb.h * (0.1 + ri * 0.27)), y1: Math.round(pb.h * (0.1 + ri * 0.27 + 0.2)) }); }
  }
  // match segment count to token count: merge the closest neighbours in a column, or split the tallest
  while (segs.length > toks.length) {
    let bi = -1, bg = 1e9;
    for (let i = 0; i < segs.length - 1; i++) if (segs[i].col === segs[i + 1].col) { const gp = segs[i + 1].y0 - segs[i].y1; if (gp < bg) { bg = gp; bi = i; } }
    if (bi < 0) { let si = 0; segs.forEach((q, i) => { if (q.y1 - q.y0 < segs[si].y1 - segs[si].y0) si = i; }); segs.splice(si, 1); continue; }
    const a = segs[bi], b = segs[bi + 1]; segs.splice(bi, 2, { col: a.col, x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: a.y0, y1: b.y1 });
  }
  while (segs.length < toks.length && segs.length) {
    let bi = 0; segs.forEach((q, i) => { if (q.y1 - q.y0 > segs[bi].y1 - segs[bi].y0) bi = i; });
    const a = segs[bi], m = Math.round((a.y0 + a.y1) / 2); segs.splice(bi, 1, { ...a, y1: m - 3 }, { ...a, y0: m + 3 });
  }
  segs.sort((a, b) => (a.col !== b.col ? a.col - b.col : a.y0 - b.y0));
  const k = 1 / s, pad = 6;
  const lowIdx = toks.length > 3 ? Math.min(3, toks.length - 1) : -1;
  const words: Word[] = segs.map((sg, i) => {
    const t = toks[i % toks.length];
    const low = i === lowIdx;
    const conf = low ? 0.46 : +(0.8 + hash(t.cyrillic + i) * 0.17).toFixed(2);
    const top = low ? mutate(t) : t;
    const cl = cands(t, conf);
    return { bbox: { x: (sg.x0 - pad) * k, y: (sg.y0 - pad) * k, w: (sg.x1 - sg.x0 + 2 * pad) * k, h: (sg.y1 - sg.y0 + 2 * pad) * k }, trad: top.trad, cyrillic: top.cyrillic, confidence: conf,
      candidates: low ? [{ ...top, score: conf }, { ...t, score: +(conf - 0.05).toFixed(2) }, cl[1]] : cl };
  });
  const columns: Column[] = [];
  for (const wd of words) {
    const last = columns[columns.length - 1];
    if (last && last.bbox.x + last.bbox.w > wd.bbox.x + 2 && wd.bbox.x + wd.bbox.w > last.bbox.x + 2) { last.words.push(wd); const b = last.bbox; const y1 = Math.max(b.y + b.h, wd.bbox.y + wd.bbox.h); b.x = Math.min(b.x, wd.bbox.x); b.w = Math.max(b.w, wd.bbox.w); b.h = y1 - b.y; }
    else columns.push({ bbox: { ...wd.bbox }, trad: '', cyrillic: '', words: [wd] });
  }
  for (const col of columns) { col.trad = col.words.map((x) => x.trad).join(' '); col.cyrillic = col.words.map((x) => x.cyrillic).join(' '); }
  const elapsed = performance.now() - t0; if (elapsed < 900) await sleep(900 - elapsed);
  const confidence = words.reduce((a, b) => a + b.confidence, 0) / Math.max(1, words.length);
  void c;
  return { pageImage: page, columns, trad: columns.map((x) => x.trad).join(' '), cyrillic: columns.map((x) => x.cyrillic).join(' '), confidence, ms: Math.round(performance.now() - t0) };
}

export async function recognizeWord(crop: HTMLCanvasElement): Promise<Word> {
  const { g, w, h } = toGray(crop, 256); await sleep(350);
  let ink = 0; for (const v of g) if (v < 0.5) ink++;
  const cov = ink / (w * h);
  const t = hintWord ?? { cyrillic: 'монгол', trad: 'ᠮᠣᠩᠭᠣᠯ' };
  const bbox = { x: 0, y: 0, w: crop.width, h: crop.height };
  if (cov < 0.004) return { bbox, trad: '', cyrillic: '', confidence: 0.05, candidates: [] };
  const conf = cov > 0.35 ? 0.42 : +(0.72 + hash(t.cyrillic + ink) * 0.22).toFixed(2);
  return { bbox, trad: t.trad, cyrillic: t.cyrillic, confidence: conf, candidates: cands(t, conf) };
}
