import { scriptToCyrillic, fromMongDigits } from '../../../converter/index';
// CTC beam search (width 10) + lexicon snapping (edit distance <= 2) + optional passage-constrained alignment.
// Worker-safe (no DOM).

export type LexEntry = { t: string; tf: string; c: string; d?: number }; // t = normalised trad, tf = full trad, c = cyrillic
export type Charset = { chars: string[] };
export type RawWord = { text: string; f0: number; f1: number; conf: number }; // frames [f0,f1)

const NNBSP = ' ', MVS = '᠎';
/** same normalisation as model labels: MVS->NNBSP, FVS/ZWJ/ZWNJ removed */
export function normTrad(s: string): string {
  return s.replace(/\u1889/g, '\u182d').replace(/\u1888/g, '\u182c').replace(new RegExp(MVS, 'g'), NNBSP).replace(/[᠋-᠍‌‍]/g, '');
}

function logSoftmaxRows(logits: Float32Array, T: number, C: number): Float32Array {
  const out = new Float32Array(T * C);
  for (let t = 0; t < T; t++) {
    let m = -Infinity; for (let c = 0; c < C; c++) m = Math.max(m, logits[t * C + c]);
    let s = 0; for (let c = 0; c < C; c++) s += Math.exp(logits[t * C + c] - m);
    const l = m + Math.log(s); for (let c = 0; c < C; c++) out[t * C + c] = logits[t * C + c] - l;
  }
  return out;
}
const lse = (a: number, b: number) => (a === -Infinity ? b : b === -Infinity ? a : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b))));

/** CTC prefix beam search; returns best label sequence (indices, 1-based chars) */
export function beamSearch(lp: Float32Array, T: number, C: number, width = 10): number[] {
  type B = { pb: number; pnb: number };
  let beams = new Map<string, B>([['', { pb: 0, pnb: -Infinity }]]);
  for (let t = 0; t < T; t++) {
    const row = t * C, next = new Map<string, B>();
    const get = (k: string) => { let v = next.get(k); if (!v) { v = { pb: -Infinity, pnb: -Infinity }; next.set(k, v); } return v; };
    // prune characters per frame
    const cand: number[] = []; for (let c = 1; c < C; c++) if (lp[row + c] > -8) cand.push(c);
    for (const [k, { pb, pnb }] of beams) {
      const tot = lse(pb, pnb), seq = k ? k.split(',').map(Number) : [], last = seq.length ? seq[seq.length - 1] : -1;
      const nb = get(k); nb.pb = lse(nb.pb, tot + lp[row]);
      if (last > 0) nb.pnb = lse(nb.pnb, pnb + lp[row + last]);
      for (const c of cand) {
        const nk = k ? k + ',' + c : String(c), e = get(nk), p = lp[row + c];
        e.pnb = lse(e.pnb, c === last ? pb + p : tot + p);
      }
    }
    beams = new Map([...next.entries()].sort((a, b) => lse(b[1].pb, b[1].pnb) - lse(a[1].pb, a[1].pnb)).slice(0, width));
  }
  const best = [...beams.keys()][0];
  return best ? best.split(',').map(Number) : [];
}

/** decode one column's logits [T,1,C] into raw words with frame spans + confidences */
export function decodeColumn(logits: Float32Array, T: number, C: number, cs: Charset): RawWord[] {
  const lp = logSoftmaxRows(logits, T, C);
  const spaceIdx = cs.chars.indexOf(' ') + 1;
  // greedy path for alignment
  const path: number[] = [], pmax: number[] = [];
  for (let t = 0; t < T; t++) { let b = 0; for (let c = 1; c < C; c++) if (lp[t * C + c] > lp[t * C + b]) b = c; path.push(b); pmax.push(lp[t * C + b]); }
  const greedyWords: RawWord[] = []; let cur = '', f0 = -1, f1 = -1, prev = 0, conf = 0, nconf = 0;
  const flush = () => { if (cur.trim()) greedyWords.push({ text: cur, f0, f1: f1 + 1, conf: Math.exp(conf / Math.max(1, nconf)) }); cur = ''; f0 = -1; conf = 0; nconf = 0; };
  for (let t = 0; t < T; t++) {
    const k = path[t];
    if (k !== 0 && k !== spaceIdx) { if (f0 < 0) f0 = t; f1 = t; conf += pmax[t]; nconf++; if (k !== prev) cur += cs.chars[k - 1]; }
    else if (k === spaceIdx && k !== prev) flush();
    else if (k === 0 && f0 >= 0) { conf += pmax[t]; nconf++; }
    prev = k;
  }
  flush();
  // beam text; reuse greedy spans when word counts agree
  const seq = beamSearch(lp, T, C, 10);
  const beamWords = seq.map((k) => cs.chars[k - 1]).join('').split(' ').filter((w) => w.length);
  if (beamWords.length === greedyWords.length) return greedyWords.map((g, i) => ({ ...g, text: beamWords[i] }));
  return greedyWords;
}

export function lev(a: string, b: string, cap = 99): number {
  const A = [...a], B = [...b]; if (Math.abs(A.length - B.length) > cap) return cap + 1;
  let d = Array.from({ length: B.length + 1 }, (_, i) => i);
  for (let i = 1; i <= A.length; i++) {
    const nd = [i]; let mn = i;
    for (let j = 1; j <= B.length; j++) { nd[j] = Math.min(d[j] + 1, nd[j - 1] + 1, d[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)); mn = Math.min(mn, nd[j]); }
    if (mn > cap) return cap + 1; d = nd;
  }
  return d[B.length];
}

// crude letter-level transliteration for words not in the lexicon (marked low confidence)
const TR: Record<string, string> = { 'ᠠ': 'а', 'ᠡ': 'э', 'ᠢ': 'и', 'ᠣ': 'о', 'ᠤ': 'у', 'ᠥ': 'ө', 'ᠦ': 'ү', 'ᠧ': 'э', 'ᠨ': 'н', 'ᠩ': 'н', 'ᠪ': 'б', 'ᠫ': 'п', 'ᠬ': 'х', 'ᠭ': 'г', 'ᠮ': 'м', 'ᠯ': 'л', 'ᠰ': 'с', 'ᠱ': 'ш', 'ᠲ': 'т', 'ᠳ': 'д', 'ᠴ': 'ч', 'ᠵ': 'ж', 'ᠶ': 'й', 'ᠷ': 'р', 'ᠸ': 'в', 'ᠹ': 'ф', 'ᠺ': 'к', 'ᠻ': 'к', 'ᠼ': 'ц', 'ᠽ': 'з', '᠂': ',', '᠃': '.', [NNBSP]: '' };
// lexicon misses: classical reading -> modern spelling via the converter's orthography rules (converter/RULES.md)
export function roughCyrillic(trad: string): string {
  try { const r = scriptToCyrillic(trad); if (r) return r; } catch { /* fall back */ }
  return fromMongDigits([...trad].map((c) => TR[c] ?? c).join(''));
}

const PUNCT = /[᠂᠃]/g;
export type Snapped = { trad: string; cyrillic: string; confidence: number; candidates: { trad: string; cyrillic: string; score: number }[] };

/** snap a raw recognised word to the lexicon (edit distance <= 2; <=1 for short words); raw kept as candidate */
export function snapWord(raw: string, conf: number, lex: LexEntry[], prefer?: Set<string>): Snapped {
  const punct = (raw.match(PUNCT) || []).join('');
  const core = raw.replace(PUNCT, '');
  const scored: { e: LexEntry; d: number }[] = [];
  const L = [...core].length, maxD = L <= 3 ? 1 : L <= 7 ? 2 : 3; // long words: <=3
  for (const e of lex) { const d = lev(core, e.t, maxD); if (d <= maxD) scored.push({ e, d: d - (prefer?.has(e.t) ? 0.5 : 0) }); }
  scored.sort((a, b) => a.d - b.d);
  const rawCand = { trad: core + punct, cyrillic: roughCyrillic(core) + (punct ? roughCyrillic(punct) : ''), score: +(conf * 0.5).toFixed(3) };
  if (!scored.length) return { trad: rawCand.trad, cyrillic: rawCand.cyrillic, confidence: conf * 0.5, candidates: [rawCand] };
  const pen = (d: number) => (d <= 0 ? 1 : d <= 1 ? 0.85 : 0.7);
  const seen = new Set<string>(); const cands: Snapped['candidates'] = [];
  for (const s of scored) { if (seen.has(s.e.t) || cands.length >= 3) continue; seen.add(s.e.t); cands.push({ trad: s.e.tf + punct, cyrillic: s.e.c + roughCyrillic(punct), score: +(conf * pen(s.d)).toFixed(3) }); }
  if (!seen.has(core)) cands.push(rawCand);
  const top = cands[0];
  return { trad: top.trad, cyrillic: top.cyrillic, confidence: top.score, candidates: cands };
}

/** Align a recognised word sequence to a known passage (Needleman-Wunsch, edit-distance costs).
 * Returns per-recognised-word the passage word index or -1. Used when the app gives a passage hint
 * or when one passage clearly matches (see recognizer README / EVAL.md). */
export function alignToPassage(rec: string[], pas: string[]): { map: number[]; cost: number } {
  const n = rec.length, m = pas.length, INF = 1e9;
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(INF));
  const P = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
  D[0][0] = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (i === 0 && j === 0) continue;
    let best = INF, bp = 0;
    if (i > 0 && j > 0) { const a = [...rec[i - 1]].length, b = [...pas[j - 1]].length; const c = D[i - 1][j - 1] + lev(rec[i - 1], pas[j - 1]) / Math.max(a, b, 1); if (c < best) { best = c; bp = 1; } }
    if (i > 0) { const c = D[i - 1][j] + 1; if (c < best) { best = c; bp = 2; } }      // extra recognised word
    if (j > 0) { const c = D[i][j - 1] + 0.8; if (c < best) { best = c; bp = 3; } }    // passage word missed
    D[i][j] = best; P[i][j] = bp;
  }
  // allow the page to cover only a prefix of the passage: free end gap on passage side
  let bj = m; for (let j = 0; j <= m; j++) if (D[n][j] < D[n][bj]) bj = j;
  const map = new Array(n).fill(-1); let i = n, j = bj;
  while (i > 0 || j > 0) { const bp = P[i][j]; if (bp === 1) { map[i - 1] = j - 1; i--; j--; } else if (bp === 2) i--; else j--; if (bp === 0) break; }
  return { map, cost: D[n][bj] / Math.max(1, n) };
}
