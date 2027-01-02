// Copies shared/lexicon.csv + passages.csv (MODEL agent) into public/data, else placeholders. Also vendors tesseract for offline OCR.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { gzipSync } from 'node:zlib';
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
// Gzip the big binaries ourselves: the CDN does not compress files over 10 MB or .onnx. core.ts unpacks them on the device.
// Named .gz.bin because servers and the Android packager treat .gz specially.
const mdir = path.join(app, 'public/models');
const names = () => (fs.existsSync(mdir) ? fs.readdirSync(mdir).filter((f) => !f.startsWith('.')).sort() : []);
for (const f of names()) if (/\.(onnx|wasm)$/.test(f)) fs.writeFileSync(path.join(mdir, f + '.gz.bin'), gzipSync(fs.readFileSync(path.join(mdir, f)), { level: 9 }));
// ?v=<content hash> makes each model URL immutable. vite.config.ts reads this list.
const versions = Object.fromEntries(names().map((f) => [f, createHash('sha256').update(fs.readFileSync(path.join(mdir, f))).digest('hex').slice(0, 10)]));
fs.writeFileSync(path.join(app, 'model-versions.json'), JSON.stringify(versions));
// Service worker precache: small files only. Models and OCR data are cached when a screen first needs them.
const small = ['charset.json', 'lexicon.json', 'ort-wasm-simd-threaded.mjs'].filter((f) => versions[f]).map((f) => `models/${f}?v=${versions[f]}`);
fs.writeFileSync(path.join(app, 'public/precache.json'), JSON.stringify(['data/lexicon.csv', 'data/passages.csv', 'demo/sample-page.jpg', ...small]));
