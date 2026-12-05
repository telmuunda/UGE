// Renders PWA icons and the demo sample page photo with headless Chrome.
import { chromium } from '@playwright/test'; import fs from 'node:fs'; import path from 'node:path';
const app = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const font = (f) => 'file://' + path.join(app, 'node_modules/@fontsource', f);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const pg = await b.newPage();
const setC = async (html) => { const f = '/tmp/uge-asset.html'; fs.writeFileSync(f, html); await pg.goto('file://' + f); };
const svg = fs.readFileSync(path.join(app, 'public/icon.svg'), 'utf8');
const css = `@font-face{font-family:Montserrat;font-weight:800;src:url(${font('montserrat/files/montserrat-cyrillic-800-normal.woff2')})}
@font-face{font-family:NSM;src:url(${font('noto-sans-mongolian/files/noto-sans-mongolian-mongolian-400-normal.woff2')})}`;
for (const [n, s, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 0.12]]) {
  await pg.setViewportSize({ width: s, height: s });
  await setC(`<style>${css}body{margin:0;background:#0F5C55}svg{display:block;width:${s * (1 - 2 * pad)}px;height:${s * (1 - 2 * pad)}px;margin:${s * pad}px}</style>${pad ? svg.replace('rx="12"', 'rx="0"') : svg}`);
  await pg.evaluate(() => document.fonts.ready); await pg.screenshot({ path: path.join(app, `public/${n}.png`), omitBackground: !pad });
}
const csv = fs.readFileSync(path.join(app, 'public/data/passages.csv'), 'utf8').split('\n')[1];
const row = csv.match(/,([\u1800-\u18AF\u202F\u180B-\u180F ᠃᠂]+),/); const trad = row ? row[1] : "ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ";
const words = trad.trim().split(/ +/);
let seed = 3; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const perCol = 5; const cols = [];
for (let i = 0; i < words.length; i += perCol) cols.push(words.slice(i, i + perCol));
const colHtml = cols.map((c) => `<div class="col">${c.map((w) => `<span style="transform:rotate(${(rnd() - 0.5) * 3}deg) translateX(${(rnd() - 0.5) * 8}px);font-size:${52 + rnd() * 8}px">${w}</span>`).join('')}</div>`).join('');
await pg.setViewportSize({ width: 1200, height: 1600 });
await setC(`<style>${css}body{margin:0;width:1200px;height:1600px;background:#4a4036;display:grid;place-items:center;overflow:hidden}
.paper{width:900px;height:1260px;background:#f7f4ea;transform:rotate(-1.6deg);box-shadow:0 30px 60px rgba(0,0,0,.35);display:flex;gap:44px;padding:110px 100px;
background-image:repeating-linear-gradient(90deg,transparent 0 118px,rgba(60,90,140,.13) 118px 120px)}
.col{writing-mode:vertical-lr;text-orientation:sideways;font-family:NSM;color:#1d2b4a;display:flex;gap:40px;-webkit-text-stroke:1.2px #1d2b4a;filter:blur(.35px)}
.col span{display:inline-block}</style><div class="paper">${colHtml}</div>`);
await pg.evaluate(() => document.fonts.ready);
fs.mkdirSync(path.join(app, 'public/demo'), { recursive: true });
await pg.screenshot({ path: path.join(app, 'public/demo/sample-page.jpg'), type: 'jpeg', quality: 88 });
await b.close(); console.log('assets ok', words.length, 'words');
