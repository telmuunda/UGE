import fs from 'fs';
import { flatten, rgbaToGray, sauvola, removeLines, segmentColumns, wordSegments, estimateShear, shearGray } from '/home/claude/uge/app/src/recognizer/layout.ts';
for (const name of process.argv.slice(2)) {
  const { w, h } = JSON.parse(fs.readFileSync(`lay/${name}.json`, 'utf8'));
  const rgba = new Uint8ClampedArray(fs.readFileSync(`lay/${name}.rgba`));
  const t = Date.now();
  const fl = flatten(rgbaToGray(rgba, w, h)); let page = fl.page; const quad = fl.quad;
  let ink = removeLines(sauvola(page), page.w, page.h);
  const sh = estimateShear(ink, page.w, page.h); console.log(name, 'shear', sh.toFixed(3));
  if (Math.abs(sh) > 0.04) { page = shearGray(page, sh); ink = removeLines(sauvola(page), page.w, page.h); }
  const cols: any[] = segmentColumns(ink, page.w, page.h);
  for (const c of cols) { const wE = Math.max(Math.round(c.x1 - c.x0 + 12 - Math.abs(c.slope) * (c.y1 - c.y0)), Math.round((c.x1 - c.x0 + 12) * 0.5)); c.words = wordSegments(ink, page.w, page.h, c, wE).map(([a, b]) => { const xc = (c.x0 + c.x1) / 2 + c.slope * ((a + b) / 2 - (c.y0 + c.y1) / 2); return { x: xc - wE / 2, y: a, w: wE, h: b - a }; }); }
  fs.writeFileSync(`lay/${name}.page`, Buffer.from(Uint8Array.from(page.d)));
  fs.writeFileSync(`lay/${name}.out.json`, JSON.stringify({ pw: page.w, ph: page.h, quad, cols, ms: Date.now() - t }));
  console.log(name, cols.length, 'cols', Date.now() - t, 'ms', quad ? 'quad' : 'noquad');
}
