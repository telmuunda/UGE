// Classical page pipeline (port of model/pipeline/layout.py). Plain typed-array ops, worker-safe (no DOM).
// flatten (largest bright quad -> A5) -> Sauvola -> word components -> chained into slanted columns -> left->right.

export type Gray = { w: number; h: number; d: Float32Array }; // 0..255
export type ColBox = { x0: number; x1: number; y0: number; y1: number; slope: number };
export type Pt = [number, number];

export const A5 = { w: 1240, h: 1748 };

export function rgbaToGray(rgba: Uint8ClampedArray, w: number, h: number): Gray {
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return { w, h, d };
}

/** area-average resize (downscale) / bilinear (upscale) */
export function resize(g: Gray, nw: number, nh: number): Gray {
  const out = new Float32Array(nw * nh);
  const sx = g.w / nw, sy = g.h / nh;
  if (sx >= 1 && sy >= 1) {
    for (let y = 0; y < nh; y++) {
      const fy0 = y * sy, fy1 = fy0 + sy;
      for (let x = 0; x < nw; x++) {
        const fx0 = x * sx, fx1 = fx0 + sx;
        let s = 0, a = 0;
        for (let yy = Math.floor(fy0); yy < Math.min(g.h, Math.ceil(fy1)); yy++) {
          const wy = Math.min(fy1, yy + 1) - Math.max(fy0, yy);
          const row = yy * g.w;
          for (let xx = Math.floor(fx0); xx < Math.min(g.w, Math.ceil(fx1)); xx++) {
            const wx = Math.min(fx1, xx + 1) - Math.max(fx0, xx);
            s += g.d[row + xx] * wx * wy; a += wx * wy;
          }
        }
        out[y * nw + x] = a > 0 ? s / a : 0;
      }
    }
  } else {
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) out[y * nw + x] = bilinear(g, (x + 0.5) * sx - 0.5, (y + 0.5) * sy - 0.5);
  }
  return { w: nw, h: nh, d: out };
}

export function bilinear(g: Gray, x: number, y: number): number {
  x = Math.min(Math.max(x, 0), g.w - 1); y = Math.min(Math.max(y, 0), g.h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, g.w - 1), y1 = Math.min(y0 + 1, g.h - 1);
  const fx = x - x0, fy = y - y0, d = g.d, w = g.w;
  return (d[y0 * w + x0] * (1 - fx) + d[y0 * w + x1] * fx) * (1 - fy) + (d[y1 * w + x0] * (1 - fx) + d[y1 * w + x1] * fx) * fy;
}

/** separable max (or min) filter, odd window k, edge clamped */
export function maxFilter(src: Float32Array, w: number, h: number, kx: number, ky: number, useMin = false): Float32Array {
  const rx = kx >> 1, ry = ky >> 1, tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  const f = useMin ? Math.min : Math.max;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let m = src[row + x];
      for (let i = -rx; i <= rx; i++) { const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i; m = f(m, src[row + xx]); }
      tmp[row + x] = m;
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = tmp[y * w + x];
    for (let i = -ry; i <= ry; i++) { const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i; m = f(m, tmp[yy * w + x]); }
    out[y * w + x] = m;
  }
  return out;
}

/** box blur, odd window k, edge clamped (matches model/synth/render.py boxblur) */
export function boxBlur(src: Float32Array, w: number, h: number, k: number): Float32Array {
  const r = k >> 1, tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i; s += src[row + xx]; }
      tmp[row + x] = s / k;
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) { const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i; s += tmp[yy * w + x]; }
    out[y * w + x] = s / k;
  }
  return out;
}

function otsu(d: Float32Array): number {
  const hist = new Float64Array(256);
  for (let i = 0; i < d.length; i++) hist[Math.max(0, Math.min(255, d[i] | 0))]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, thr = 128; const n = d.length;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF; const v = wB * wF * (mB - mF) ** 2;
    if (v > best) { best = v; thr = t; }
  }
  return thr;
}

/** connected components (8-conn) on a binary mask; returns label image + per-label bbox/area */
export function labelComponents(mask: Uint8Array, w: number, h: number) {
  const lab = new Int32Array(w * h), parent: number[] = [0];
  const find = (a: number) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const unite = (a: number, b: number) => { a = find(a); b = find(b); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    let m = 0;
    const a = x > 0 ? lab[i - 1] : 0, b = y > 0 ? lab[i - w] : 0, c = y > 0 && x > 0 ? lab[i - w - 1] : 0, d = y > 0 && x < w - 1 ? lab[i - w + 1] : 0;
    if (a) m = a; if (b && (!m || b < m)) m = b; if (c && (!m || c < m)) m = c; if (d && (!m || d < m)) m = d;
    if (!m) { m = parent.length; parent.push(m); lab[i] = m; continue; }
    lab[i] = m;
    if (a && a !== m) unite(m, a); if (b && b !== m) unite(m, b); if (c && c !== m) unite(m, c); if (d && d !== m) unite(m, d);
  }
  const stats = new Map<number, { x0: number; x1: number; y0: number; y1: number; area: number }>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!lab[i]) continue;
    const r = find(lab[i]); lab[i] = r;
    const s = stats.get(r);
    if (!s) stats.set(r, { x0: x, x1: x + 1, y0: y, y1: y + 1, area: 1 });
    else { if (x < s.x0) s.x0 = x; if (x + 1 > s.x1) s.x1 = x + 1; if (y + 1 > s.y1) s.y1 = y + 1; s.area++; }
  }
  return { lab, stats };
}

function quadArea(q: Pt[]): number {
  let a = 0; for (let i = 0; i < 4; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % 4]; a += x0 * y1 - x1 * y0; } return Math.abs(a) / 2;
}

/** largest bright quadrilateral (paper on a darker background), in input coords; null if none.
 * Tries Otsu, then lower thresholds (half-shadowed paper). */
export function findPageQuad(g: Gray): Pt[] | null {
  const sc = 600 / Math.max(g.w, g.h);
  const s = resize(g, Math.max(1, Math.round(g.w * sc)), Math.max(1, Math.round(g.h * sc)));
  const bl = boxBlur(s.d, s.w, s.h, 5);
  const t0 = otsu(bl), n = s.w * s.h;
  for (let k = 0; k < 8; k++) {
    const t = t0 - 15 * k; if (t < 30) break;
    const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = bl[i] > t ? 1 : 0;
    const closed = maxFilter(maxFilter(b, s.w, s.h, 15, 15), s.w, s.h, 15, 15, true);
    const mask = new Uint8Array(n); for (let i = 0; i < n; i++) mask[i] = closed[i] > 0.5 ? 1 : 0;
    const { lab, stats } = labelComponents(mask, s.w, s.h);
    let best = -1, ba = 0; for (const [key, v] of stats) if (v.area > ba) { ba = v.area; best = key; }
    if (best < 0 || ba < 0.25 * n || ba > 0.97 * n) continue;
    let tl: Pt = [0, 0], tr: Pt = [0, 0], br: Pt = [0, 0], bL: Pt = [0, 0];
    let mnS = 1e9, mxS = -1e9, mnD = 1e9, mxD = -1e9;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      if (lab[y * s.w + x] !== best) continue;
      const sum = x + y, dif = y - x;
      if (sum < mnS) { mnS = sum; tl = [x, y]; } if (sum > mxS) { mxS = sum; br = [x + 1, y + 1]; }
      if (dif < mnD) { mnD = dif; tr = [x + 1, y]; } if (dif > mxD) { mxD = dif; bL = [x, y + 1]; }
    }
    const q: Pt[] = [tl, tr, br, bL];
    if (ba / Math.max(quadArea(q), 1) < 0.85) continue;
    return q.map(([x, y]) => [x / sc, y / sc] as Pt);
  }
  return null;
}

/** homography mapping 4 src points to 4 dst points (returns 3x3 row-major) */
export function homography(src: Pt[], dst: Pt[]): number[] {
  const A: number[][] = [], bv: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); bv.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); bv.push(v);
  }
  // gaussian elimination
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [bv[c], bv[p]] = [bv[p], bv[c]];
    for (let r = 0; r < 8; r++) if (r !== c) {
      const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; bv[r] -= f * bv[c];
    }
  }
  const h = bv.map((v, i) => v / A[i][i]); return [...h, 1];
}

export function warpToA5(g: Gray, quad: Pt[]): Gray {
  const W = A5.w, H = A5.h;
  const Hm = homography([[0, 0], [W, 0], [W, H], [0, H]], quad); // dst(A5) -> src(photo)
  const out = new Float32Array(W * H);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const z = Hm[6] * u + Hm[7] * v + Hm[8];
    out[v * W + u] = bilinear(g, (Hm[0] * u + Hm[1] * v + Hm[2]) / z, (Hm[3] * u + Hm[4] * v + Hm[5]) / z);
  }
  return { w: W, h: H, d: out };
}

/** flatten a photo to an A5 page; falls back to resizing the whole photo to A5 width */
export function flatten(g: Gray): { page: Gray; quad: Pt[] | null } {
  const q = findPageQuad(g);
  if (q) return { page: warpToA5(g, q), quad: q };
  const sc = A5.w / g.w;
  return { page: resize(g, A5.w, Math.round(g.h * sc)), quad: null };
}

/** Sauvola binarisation via integral images. ink = 1 */
export function sauvola(g: Gray, win = 41, k = 0.2, R = 128): Uint8Array {
  const { w, h, d } = g, W1 = w + 1;
  const I = new Float64Array(W1 * (h + 1)), I2 = new Float64Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) {
    let s = 0, s2 = 0;
    for (let x = 0; x < w; x++) {
      const v = d[y * w + x]; s += v; s2 += v * v;
      I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + s; I2[(y + 1) * W1 + x + 1] = I2[y * W1 + x + 1] + s2;
    }
  }
  const r = win >> 1, out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), n = (y1 - y0) * (x1 - x0);
      const s = I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0];
      const s2 = I2[y1 * W1 + x1] - I2[y0 * W1 + x1] - I2[y1 * W1 + x0] + I2[y0 * W1 + x0];
      const m = s / n, sd = Math.sqrt(Math.max(s2 / n - m * m, 0));
      const v = d[y * w + x];
      out[y * w + x] = v < m * (1 + k * (sd / R - 1)) && v < m - 8 ? 1 : 0;
    }
  }
  return out;
}

/** erase ruled-paper lines from the ink mask: long horizontal runs (> 12% width) and very long vertical runs (> 30% height) */
export function removeLines(ink: Uint8Array, w: number, h: number): Uint8Array {
  const out = ink.slice(), Lh = Math.max(120, Math.round(0.12 * w)), Lv = Math.round(0.3 * h);
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      if (!ink[y * w + x]) { x++; continue; }
      let e = x; while (e < w && ink[y * w + e]) e++;
      if (e - x >= Lh) for (let k = x; k < e; k++) out[y * w + k] = 0;
      x = e;
    }
  }
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (!ink[y * w + x]) { y++; continue; }
      let e = y; while (e < h && ink[e * w + x]) e++;
      if (e - y >= Lv) for (let k = y; k < e; k++) out[k * w + x] = 0;
      y = e;
    }
  }
  return out;
}

type Comp = [number, number, number, number]; // x0,x1,y0,y1

function components(ink: Uint8Array, w: number, h: number, vk: number, hk = 3): Comp[] {
  const f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = ink[i];
  const dil = maxFilter(f, w, h, hk, vk | 1);
  const m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = dil[i] > 0 ? 1 : 0;
  const { stats } = labelComponents(m, w, h);
  const out: Comp[] = [];
  for (const s of stats.values()) {
    const cw = s.x1 - s.x0, ch = s.y1 - s.y0;
    if (s.area < 40 || ch < 8) continue;
    if (s.x0 <= 2 || s.x1 >= w - 2 || s.y0 <= 2 || s.y1 >= h - 2) { if (cw < 0.02 * w || ch > 0.9 * h) continue; }
    out.push([s.x0, s.x1, s.y0, s.y1]);
  }
  return out;
}

/** word-level components chained into columns by a running line fit; split chains merged. left->right */
export function segmentColumns(ink0: Uint8Array, w: number, h: number): ColBox[] {
  // ignore a thin border (page edge / flatten artefacts)
  const ink = ink0.slice(), bx = Math.round(0.015 * w), by = Math.round(0.01 * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < bx || x >= w - bx || y < by || y >= h - by) ink[y * w + x] = 0;
  const comps = components(ink, w, h, Math.max(9, Math.floor(h / 70)));
  if (!comps.length) return [];
  const widths = comps.map((c) => c[1] - c[0]).sort((a, b) => a - b); const mw = widths[widths.length >> 1];
  const wide = comps.filter((c) => c[1] - c[0] <= 4 * mw); comps.length = 0; comps.push(...wide); // shadows / page edges
  comps.sort((a, b) => (b[3] - b[2]) - (a[3] - a[2]));
  type Ch = { m: Comp[]; a: number; b: number };
  let cols: Ch[] = [];
  for (const c of comps) {
    const cx = (c[0] + c[1]) / 2, cy = (c[2] + c[3]) / 2;
    let best: Ch | null = null, bd = 1e9;
    for (const col of cols) { const dd = Math.abs(col.a * cy + col.b - cx); if (dd < 0.8 * mw && dd < bd) { best = col; bd = dd; } }
    if (!best) { cols.push({ m: [c], a: 0, b: cx }); continue; }
    best.m.push(c);
    const m = best.m;
    if (m.length >= 3) {
      let sw = 0, sy = 0, sx = 0; for (const q of m) { const wt = q[3] - q[2]; sw += wt; sy += wt * (q[2] + q[3]) / 2; sx += wt * (q[0] + q[1]) / 2; }
      const ym = sy / sw, xm = sx / sw; let num = 0, den = 0;
      for (const q of m) { const wt = q[3] - q[2], dy = (q[2] + q[3]) / 2 - ym; num += wt * dy * ((q[0] + q[1]) / 2 - xm); den += wt * dy * dy; }
      const a = den > 0 ? Math.max(-0.15, Math.min(0.15, num / den)) : 0; best.a = a; best.b = xm - a * ym;
    } else best.b = m.reduce((s, q) => s + (q[0] + q[1]) / 2, 0) / m.length;
  }
  const stats = (m: Comp[]) => {
    let sh = 0, sx = 0, sy = 0; for (const q of m) { const hh = q[3] - q[2]; sh += hh; sx += hh * (q[0] + q[1]) / 2; sy += hh * (q[2] + q[3]) / 2; }
    const ws = m.map((q) => q[1] - q[0]).sort((a, b) => a - b);
    const med = ws.length % 2 ? ws[ws.length >> 1] : (ws[ws.length / 2 - 1] + ws[ws.length / 2]) / 2;
    return { x: sx / sh, y: sy / sh, w: med };
  };
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
      const A = stats(cols[i].m), B = stats(cols[j].m), a = (cols[i].a + cols[j].a) / 2;
      if (Math.abs((A.x - a * A.y) - (B.x - a * B.y)) < 0.45 * Math.max(A.w, B.w)) {
        cols[i].m = cols[i].m.concat(cols[j].m); cols.splice(j, 1); changed = true; break outer;
      }
    }
  }
  let out: ColBox[] = [];
  for (const col of cols) {
    const m = col.m;
    const x0 = Math.min(...m.map((q) => q[0])), x1 = Math.max(...m.map((q) => q[1]));
    const y0 = Math.min(...m.map((q) => q[2])), y1 = Math.max(...m.map((q) => q[3]));
    if (y1 - y0 < h * 0.04 && m.length < 2) continue;
    // final slant: weighted LSQ of member centres, only with >=4 members, clipped to +-0.08 (~4.5 deg)
    let slope = 0;
    if (m.length >= 4) {
      let sw = 0, sy = 0, sx = 0; for (const q of m) { const wt = q[3] - q[2]; sw += wt; sy += wt * (q[2] + q[3]) / 2; sx += wt * (q[0] + q[1]) / 2; }
      const ym = sy / sw, xm = sx / sw; let num = 0, den = 0;
      for (const q of m) { const wt = q[3] - q[2], dy = (q[2] + q[3]) / 2 - ym; num += wt * dy * ((q[0] + q[1]) / 2 - xm); den += wt * dy * dy; }
      slope = den > 0 ? Math.max(-0.08, Math.min(0.08, num / den)) : 0;
    }
    out.push({ x0, x1, y0, y1, slope });
  }
  // stacked pieces of one column (same x band, disjoint y) -> merge
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) {
      const A = out[i], B = out[j];
      const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0), oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
      if (ox >= 0.5 * Math.min(A.x1 - A.x0, B.x1 - B.x0) && oy <= 0.1 * Math.min(A.y1 - A.y0, B.y1 - B.y0)) {
        const la = A.y1 - A.y0, lb = B.y1 - B.y0;
        out[i] = { x0: Math.min(A.x0, B.x0), x1: Math.max(A.x1, B.x1), y0: Math.min(A.y0, B.y0), y1: Math.max(A.y1, B.y1), slope: (A.slope * la + B.slope * lb) / (la + lb) };
        out.splice(j, 1); again = true;
      }
    }
  }
  if (out.length) {
    const lens = out.map((c) => c.y1 - c.y0).sort((a, b) => a - b); const med = lens[lens.length >> 1];
    const cw = out.map((c) => c.x1 - c.x0).sort((a, b) => a - b); const medW = cw[cw.length >> 1];
    out = out.filter((c) => c.y1 - c.y0 >= 0.12 * med && c.x1 - c.x0 <= 3 * medW);
  }
  out.sort((a, b) => (a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2);
  return out;
}

/** deskewed vertical strip along the column's centre line. Also returns its geometry for mapping back. */
export function cropColumn(g: Gray, c: ColBox, pad = 6) {
  const w = c.x1 - c.x0 + 2 * pad;
  let wEff = Math.round(w - Math.abs(c.slope) * (c.y1 - c.y0)); wEff = Math.max(wEff, Math.round(w * 0.5));
  const ym = (c.y0 + c.y1) / 2, cx = (c.x0 + c.x1) / 2, ystart = c.y0 - pad, hh = c.y1 - c.y0 + 2 * pad;
  const d = new Float32Array(wEff * hh);
  for (let r = 0; r < hh; r++) {
    const y = ystart + r, xc = cx + c.slope * (y - ym);
    for (let k = 0; k < wEff; k++) d[r * wEff + k] = bilinear(g, xc + k - wEff / 2, y);
  }
  return { strip: { w: wEff, h: hh, d } as Gray, ystart, cx, ym, slope: c.slope, wEff };
}

/** vertical strip -> model input: rotate 90deg CCW (column top -> left), H=64, ink=1 (same as render.py to_model_input) */
export function stripToModelInput(strip: Gray, H = 64, maxW = 2048): { data: Float32Array; W: number; scale: number } {
  // rotate CCW: new (row = w-1-c, col = r); size h_new = strip.w, w_new = strip.h
  const rw = strip.h, rh = strip.w, rd = new Float32Array(rw * rh);
  for (let r = 0; r < strip.h; r++) for (let c = 0; c < strip.w; c++) rd[(strip.w - 1 - c) * rw + r] = strip.d[r * strip.w + c];
  const rot: Gray = { w: rw, h: rh, d: rd };
  const nw = Math.min(maxW, Math.max(8, Math.round(rw * H / rh)));
  const g = resize(rot, nw, H);
  const bg = boxBlur(maxFilter(g.d, nw, H, 15, 15), nw, H, 15);
  const ink = new Float32Array(nw * H);
  for (let i = 0; i < ink.length; i++) ink[i] = Math.min(1, Math.max(0, 1 - g.d[i] / Math.max(bg[i], 1)));
  const hi = Math.max(percentile(ink, 99), 0.15);
  const Wp = Math.min(maxW, Math.ceil(nw / 32) * 32), data = new Float32Array(H * Wp); // pad to multiple of 32 with 0 (=paper)
  for (let y = 0; y < H; y++) for (let x = 0; x < nw; x++) data[y * Wp + x] = Math.min(1, ink[y * nw + x] / hi);
  return { data, W: Wp, scale: nw / rw };
}

export function percentile(a: Float32Array, p: number): number {
  const s = Float32Array.from(a).sort(); const pos = (s.length - 1) * p / 100, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** split a column into word segments by vertical gaps in the ink mask (along the slanted centre line).
 * returns [y0,y1) page-row ranges, top->bottom */
export function wordSegments(ink: Uint8Array, w: number, _h: number, c: ColBox, wEff: number): [number, number][] {
  const ym = (c.y0 + c.y1) / 2, cx = (c.x0 + c.x1) / 2, half = wEff / 2;
  const prof: number[] = [];
  for (let y = c.y0; y < c.y1; y++) {
    const xc = cx + c.slope * (y - ym); let n = 0;
    for (let x = Math.max(0, Math.round(xc - half)); x < Math.min(w, Math.round(xc + half)); x++) n += ink[y * w + x];
    prof.push(n);
  }
  const minGap = Math.max(6, Math.round(0.22 * wEff)), segs: [number, number][] = [];
  let start = -1, lastInk = -1e9;
  for (let i = 0; i < prof.length; i++) {
    if (prof[i] > 1) {
      if (start < 0) start = i;
      else if (i - lastInk > minGap) { segs.push([start, lastInk + 1]); start = i; }
      lastInk = i;
    }
  }
  if (start >= 0) segs.push([start, lastInk + 1]);
  return segs.filter(([a, b]) => b - a >= 4).map(([a, b]) => [a + c.y0, b + c.y0] as [number, number]);
}
