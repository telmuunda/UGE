export function fileToCanvas(file: Blob): Promise<HTMLCanvasElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { const s = Math.min(1, 2400 / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c); };
    img.onerror = rej; img.src = url;
  });
}
export async function urlToCanvas(url: string) { const b = await (await fetch(url)).blob(); return fileToCanvas(b); }
export function videoToCanvas(v: HTMLVideoElement) { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d')!.drawImage(v, 0, 0); return c; }
export function cropCanvas(src: HTMLCanvasElement, x: number, y: number, w: number, h: number) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); c.getContext('2d')!.drawImage(src, x, y, w, h, 0, 0, c.width, c.height); return c; }
/** Rough page bounds in fractions (0..1) — bright paper on darker background. */
export function pageBounds(src: HTMLCanvasElement) {
  const s = 160 / Math.max(src.width, src.height); const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data; const col = new Float32Array(w), row = new Float32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const v = (d[i] + d[i + 1] + d[i + 2]) / 765; col[x] += v / h; row[y] += v / w; }
  const span = (p: Float32Array) => { let mn = 1, mx = 0; for (const v of p) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    const n = p.length; if (mx - mn < 0.12) return [0.03, 0.97]; const t = mn + (mx - mn) * 0.55; let a = 0, b = n - 1; while (a < n && p[a] < t) a++; while (b > 0 && p[b] < t) b--;
    return b - a < n * 0.3 ? [0.03, 0.97] : [a / n, (b + 1) / n]; };
  const [x0, x1] = span(col), [y0, y1] = span(row); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
