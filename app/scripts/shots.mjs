// Screenshots of every main screen (phone + laptop, light + dark) and a Scan-flow video. Needs `vite preview` on :4173.
import { chromium } from '@playwright/test'; import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const app = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.resolve(app, '../pitch/shots'); fs.mkdirSync(out, { recursive: true });
const URL0 = 'http://localhost:4173/';
const sample = path.join(app, 'public/demo/sample-page.jpg');
const fake = '/tmp/uge-fake.mjpeg';
try { execSync(`ffmpeg -y -loglevel error -loop 1 -i ${sample} -t 3 -r 10 -vf scale=960:1280 -f mjpeg ${fake}`); } catch { /* no ffmpeg */ }
const only = process.argv[2]; // optional filter
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(fs.existsSync(fake) ? [`--use-file-for-fake-video-capture=${fake}`] : [])] });
const VP = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } };
const SHOTS = [
  ['01-onboarding-1', '?ob=0', '#/onboarding', null, true],
  ['02-onboarding-3', '?ob=2', '#/onboarding', null, true],
  ['03-home', '', '#/home'],
  ['04-path', '', '#/path'],
  ['05-lesson-pick', '', '#/lesson/u1l1'],
  ['06-lesson-script', '?ex=3', '#/lesson/u1l1'],
  ['07-lesson-build', '?ex=2', '#/lesson/u4l1', async (p) => { for (let i = 0; i < 3; i++) await p.locator('.opt').nth(i).click(); }],
  ['08-lesson-match', '?ex=3', '#/lesson/u4l1'],
  ['09-lesson-write', '?ex=6', '#/lesson/u1l1', async (p) => { const c = p.locator('canvas'); const bb = await c.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + 40); await p.mouse.down(); for (let i = 0; i < 20; i++) await p.mouse.move(bb.x + bb.width / 2 + Math.sin(i / 3) * 30, bb.y + 40 + i * 11); await p.mouse.up(); }],
  ['10-lesson-result', '?result=1', '#/lesson/u1l1'],
  ['11-scan-live', '', '#/scan'],
  ['12-scan-read-result', '', '#/scan', async (p) => { await p.setInputFiles('[data-testid=file]', sample); await p.waitForSelector('.panel', { timeout: 15000 }); await p.waitForTimeout(1800); }],
  ['13-scan-word-sheet', '', '#/scan', async (p) => { await p.setInputFiles('[data-testid=file]', sample); await p.waitForSelector('.panel'); await p.waitForTimeout(900); await p.locator('.wtok.low').first().click(); await p.waitForTimeout(500); }],
  ['14-scan-check', '', '#/scan?tab=check', async (p) => { await p.setInputFiles('[data-testid=file]', sample); await p.waitForSelector('.panel'); await p.waitForTimeout(1800); }],
  ['15-scan-word', '', '#/scan?tab=word', async (p) => { await p.setInputFiles('[data-testid=file]', sample); await p.waitForSelector('.panel'); await p.waitForTimeout(600); }],
  ['16-scan-cyr', '', '#/scan?tab=cyr', async (p) => { await p.getByRole('button', { name: 'Жишээ' }).click(); }],
  ['17-convert', '', '#/convert', async (p) => { await p.fill('#src', 'Би монгол бичиг сурна. Ногоон тал.'); }],
  ['18-leaders', '', '#/leaders'],
  ['19-profile', '', '#/profile'],
  ['20-exam-page', '', '#/lesson/u5l1', async (p) => { await p.setInputFiles('[data-testid=file]', sample); await p.waitForSelector('.panel'); await p.waitForTimeout(1800); }],
];
for (const dev of ['phone', 'laptop']) for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ ...VP[dev], permissions: ['camera'] });
  for (const [name, q, hash, act, fresh] of SHOTS) {
    if (only && !name.includes(only)) continue;
    const p = await ctx.newPage();
    const qs = (q ? q + '&' : '?') + `theme=${theme}` + (fresh ? '' : '&onboarded=1');
    if (fresh) await p.addInitScript(() => localStorage.clear());
    await p.goto(URL0 + qs + hash); await p.waitForTimeout(700);
    await p.evaluate(() => document.fonts.ready);
    if (act) await act(p);
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(out, `${dev}-${theme}-${name}.png`), fullPage: false });
    await p.close();
  }
  await ctx.close();
}
if (!only || only === 'video') {
  const vdir = '/tmp/uge-video'; fs.rmSync(vdir, { recursive: true, force: true });
  const ctx = await b.newContext({ ...VP.phone, deviceScaleFactor: 1, recordVideo: { dir: vdir, size: { width: 390, height: 844 } }, permissions: ['camera'] });
  const p = await ctx.newPage();
  await p.goto(URL0 + '?onboarded=1&theme=light#/home'); await p.waitForTimeout(1500);
  await p.getByText('Хуудсаа уншуулах').click(); await p.waitForTimeout(2000);
  const sh = p.locator('.shutter'); if (await sh.isEnabled()) await sh.click(); else await p.setInputFiles('[data-testid=file]', sample);
  await p.waitForSelector('.panel', { timeout: 15000 }); await p.waitForTimeout(2500);
  await p.locator('.panel').scrollIntoViewIfNeeded(); await p.waitForTimeout(1500);
  await p.locator('.wtok.low').first().click(); await p.waitForTimeout(3000);
  await p.getByRole('button', { name: 'Ойлголоо' }).click(); await p.waitForTimeout(800);
  await p.getByRole('tab', { name: 'Шалгах' }).click(); await p.waitForTimeout(1000);
  await p.setInputFiles('[data-testid=file]', sample); await p.waitForSelector('.panel'); await p.waitForTimeout(2000);
  await p.locator('.panel').scrollIntoViewIfNeeded(); await p.waitForTimeout(2500);
  const v = p.video(); await ctx.close();
  const src = await v.path(); const dst = path.join(out, 'scan-flow.webm'); fs.copyFileSync(src, dst);
  try { execSync(`ffmpeg -y -loglevel error -i ${dst} -c:v libx264 -pix_fmt yuv420p -movflags +faststart ${path.join(out, 'scan-flow.mp4')}`); } catch { /* keep webm */ }
}
await b.close(); console.log('shots done');
