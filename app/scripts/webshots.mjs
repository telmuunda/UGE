// Screenshots of the website: node scripts/webshots.mjs <baseURL> <outDir> [filter]
import { chromium } from '@playwright/test';
const [base = 'http://localhost:4173/', out = '/home/claude/uge/pitch/shots/web', filter = ''] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const errors = [];
const shots = [
  ['landing', '#/', null, true],
  ['scan-empty', '#/app/scan', null],
  ['scan-result', '#/app/scan', async (p) => { await p.getByRole('button', { name: 'Жишээ хуудас' }).first().click(); await p.waitForSelector('.wbox', { timeout: 20000 }); await p.waitForTimeout(1200); const bx = p.locator('.wbox').nth(6); await bx.click(); await p.locator('.wbox').nth(9).hover(); await p.waitForTimeout(300); }],
  ['scan-check', '#/app/scan?mode=check', async (p) => { await p.getByRole('button', { name: 'Жишээ хуудас' }).first().click(); await p.waitForSelector('.wbox', { timeout: 20000 }); await p.waitForTimeout(1200); }],
  ['convert', '#/app/convert?t=' + encodeURIComponent('Монгол бичиг бол манай үндэсний бичиг. Би сурна.'), null],
  ['learn', '#/app/learn', null],
  ['lesson', '#/app/lesson/u1l1', null],
  ['leaders', '#/app/leaders', null],
  ['profile', '#/app/profile', null],
];
for (const [vw, vh, dev] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dev === 'phone' ? 2 : 1, reducedMotion: 'reduce' });
  for (const [name, hash, act, full] of shots) {
    if (filter && !name.includes(filter)) continue;
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(name + ': ' + e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(name + ' console: ' + m.text()));
    await p.goto(base + '?theme=' + theme + hash); await p.waitForLoadState('networkidle'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
    if (act) await act(p);
    await p.screenshot({ path: `${out}/${dev}-${theme}-${name}.png`, fullPage: !!full });
    await p.close();
  }
  await ctx.close();
}
console.log(errors.length ? errors.join('\n') : 'no errors'); await b.close();
