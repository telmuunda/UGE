// Copies shared/lexicon.csv + passages.csv (MODEL agent) into public/data, else placeholders. Also vendors tesseract for offline OCR.
import fs from 'node:fs'; import path from 'node:path';
const app = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const shared = path.resolve(app, '../shared');
fs.mkdirSync(path.join(app, 'public/data'), { recursive: true });
for (const f of ['lexicon.csv', 'passages.csv']) {
  const src = fs.existsSync(path.join(shared, f)) ? path.join(shared, f) : path.join(app, 'scripts/placeholder', f);
  fs.copyFileSync(src, path.join(app, 'public/data', f));
  console.log('data', f, '<-', path.relative(app, src));
}
const tdir = path.join(app, 'public/tesseract'); fs.mkdirSync(tdir, { recursive: true });
fs.copyFileSync(path.join(app, 'node_modules/tesseract.js/dist/worker.min.js'), path.join(tdir, 'worker.min.js'));
for (const f of fs.readdirSync(path.join(app, 'node_modules/tesseract.js-core'))) {
  if (/^tesseract-core.*\.(js|wasm)$/.test(f) && f.includes('lstm')) fs.copyFileSync(path.join(app, 'node_modules/tesseract.js-core', f), path.join(tdir, f));
}
// onnxruntime-web wasm (gitignored): copy from node_modules so the repo stays small
{ const md = path.join(app, 'public/models'); fs.mkdirSync(md, { recursive: true });
  for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) { const s = path.join(app, 'node_modules/onnxruntime-web/dist', f); if (fs.existsSync(s)) fs.copyFileSync(s, path.join(md, f)); } }
// list model files for the service worker precache
const models = fs.existsSync(path.join(app, 'public/models')) ? fs.readdirSync(path.join(app, 'public/models')).map((f) => 'models/' + f) : [];
fs.writeFileSync(path.join(app, 'public/precache.json'), JSON.stringify(['data/lexicon.csv', 'data/passages.csv', 'demo/sample-page.jpg', 'tessdata/mon.traineddata', ...models]));
