// Word-level alignment (Levenshtein) between expected passage and recognized words.
export type DiffOp = { kind: 'ok' | 'sub' | 'miss' | 'extra'; expected?: string; got?: string; gotIndex?: number };
const n = (s: string) => s.toLowerCase().replace(/[^а-яёөү]/g, '');
export function diffWords(expected: string[], got: string[]): DiffOp[] {
  const a = expected.map(n), b = got.map(n), m = a.length, k = b.length;
  const D = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: k + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= k; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const ops: DiffOp[] = []; let i = m, j = k;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { ops.push({ kind: a[i - 1] === b[j - 1] ? 'ok' : 'sub', expected: expected[i - 1], got: got[j - 1], gotIndex: j - 1 }); i--; j--; }
    else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { ops.push({ kind: 'miss', expected: expected[i - 1] }); i--; }
    else { ops.push({ kind: 'extra', got: got[j - 1], gotIndex: j - 1 }); j--; }
  }
  return ops.reverse();
}
import type { PageResult, Word } from '../types/recognizer';
export function lev(a: string, b: string) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
  return d[b.length];
}
/** Demo mode: snap each recognized word to the nearest passage word (edit distance <= 2). Confidence is kept. */
export function constrainPage(r: PageResult, toks: { cyrillic: string; trad: string }[]): PageResult {
  if (!toks.length) return r;
  const snap = (w: Word): Word => {
    let best = toks[0], bd = 1e9; for (const t of toks) { const d = lev(n(w.cyrillic), n(t.cyrillic)); if (d < bd) { bd = d; best = t; } }
    if (bd === 0 || bd > 2) return w;
    return { ...w, cyrillic: best.cyrillic, trad: best.trad, candidates: [{ ...best, score: w.confidence }, ...w.candidates.filter((c) => c.cyrillic !== best.cyrillic)].slice(0, 3) };
  };
  const columns = r.columns.map((c) => { const words = c.words.map(snap); return { ...c, words, cyrillic: words.map((x) => x.cyrillic).join(' '), trad: words.map((x) => x.trad).join(' ') }; });
  return { ...r, columns, cyrillic: columns.map((c) => c.cyrillic).join(' '), trad: columns.map((c) => c.trad).join(' ') };
}
