// Run: npx tsx --test converter/rules.test.ts  (from repo root)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { galigTextToModern } from './rules';
import { Converter, scriptToGalig, galigToModern, toMongDigits, fromMongDigits, cyrillicToScript, scriptToCyrillic, tradRules, cyrRules, modernToGalig, galigToScript } from './index';
const dir = path.dirname(new URL(import.meta.url).pathname);
const csv = (f: string) => { const [h, ...rows] = fs.readFileSync(path.join(dir, '../shared', f), 'utf8').trim().split('\n'); const k = h.split(',');
  return rows.map((r) => { const v: string[] = []; let cur = '', q = false; for (const ch of r) { if (ch === '"') q = !q; else if (ch === ',' && !q) { v.push(cur); cur = ''; } else cur += ch; } v.push(cur); return Object.fromEntries(k.map((x, i) => [x, v[i]])); }); };
const lex = csv('lexicon.csv'); const conv = new Converter(lex as any);
const strip = (s: string) => s.replace(/[᠋-᠏ ‍]/g, '');

test('every lexicon row: script -> Cyrillic (lexicon first)', () => {
  for (const r of lex) { const w = conv.tradToCyr(r.trad).words[0]; assert.ok([w.out, ...w.alts].includes(r.cyrillic.toLowerCase()), r.cyrillic); } // homographs (өвөө/өвөг) -> alts
});
test('DEMO passage: script -> Cyrillic', () => {
  const p = csv('passages.csv').find((x) => x.id === 'DEMO')!;
  const norm = (s: string) => s.toLowerCase().replace(/[.,]/g, '').split(/\s+/).filter(Boolean);
  assert.deepEqual(norm(scriptToCyrillic(p.trad, conv)), norm(p.cyrillic));
});
test('digits both ways', () => {
  assert.equal(toMongDigits('2026'), '᠒᠐᠒᠖'); assert.equal(fromMongDigits('᠑᠙'), '19');
  assert.equal(scriptToCyrillic('᠑᠒'), '12'); assert.equal(cyrillicToScript('21'), '᠒᠑');
});
test('commas and full stops use Mongolian punctuation in both conversion directions', () => {
  const cyrillic = 'монгол, бичиг.';
  const cyrillicPlain = 'монгол бичиг';
  const scriptPlain = conv.cyrToTrad(cyrillicPlain).text;
  const expectedScript = scriptPlain.replace(' ', '᠂ ') + '᠃';

  const converted = conv.cyrToTrad(cyrillic);
  assert.equal(converted.text, expectedScript);
  assert.deepEqual(converted.words.map((word) => word.out), conv.cyrToTrad(cyrillicPlain).words.map((word) => word.out));
  assert.equal(cyrillicToScript(cyrillic), cyrillicToScript(cyrillicPlain).replace(' ', '᠂ ') + '᠃');
  assert.equal(conv.tradToCyr(expectedScript).text, conv.tradToCyr(scriptPlain).text.replace(' ', ', ') + '.');
});
test('galig punctuation is converted even when a comma is inside a token', () => {
  assert.equal(galigToScript('a,b.'), 'ᠠ᠂ᠪ᠃');
});
test('бичиг keeps standard Mongolian GA in script rendering and lexicon conversions', () => {
  const trad = 'ᠪᠢᠴᠢᠭ';
  assert.equal(scriptToGalig(trad), 'bičig');
  assert.equal(cyrillicToScript('бичиг', conv), trad);
  assert.equal(conv.cyrToTrad('бичиг').text, trad);
});
test('rules: classical reading -> modern spelling (examples from RULES.md)', () => {
  const cases: [string, string][] = [['mongγul', 'монгол'], ['surudaγ', 'сурдаг'], ['qota-yin', 'хотын'], ['bičig-i', 'бичгийг'], ['surγaγuli-du', 'сургуульд'],
    ['deγer-e-eče', 'дээрээс'], ['ebüge', 'өвөг'], ['сүн', 'сүү'], ['сүн-ү', 'сүүний'], ['абуба', 'авав'], ['абулуг-а', 'авлаа'], ['орун-а', 'орно'], ['edür', 'өдөр'], ['yabuqu', 'явах'], ['ungsiǰu', 'уншиж'], ['baγsi', 'багш'], ['času-bar', 'цасаар'], ['qoyar', 'хоёр'], ['soyul-un', 'соёлын'], ['imaγ-a', 'ямаа'], ['qitad', 'хятад']];
  for (const [g, c] of cases) assert.equal(galigToModern(g), c, g);
});
test('accuracy report (rules only, no lexicon)', () => {
  let before = 0, after = 0, inv0 = 0, inv1 = 0;
  for (const r of lex) { const c = r.cyrillic.toLowerCase();
    if (tradRules(r.trad)[0] === c) before++; if (galigToModern(scriptToGalig(r.trad)) === c) after++;
    const g = scriptToGalig(strip(r.trad)); if (scriptToGalig(new Converter().cyrToTrad(c).text) === g) inv1++; if (scriptToGalig(cyrRules(c)[0]) === g) inv0++; }
  const pc = (n: number) => (100 * n / lex.length).toFixed(1) + '%';
  console.log(`script->Cyrillic rules exact: before ${pc(before)} after ${pc(after)} (n=${lex.length}); Cyrillic->script rules exact (галиг): before ${pc(inv0)} after ${pc(inv1)}`);
  assert.ok(after > before);
});

test('textbook Кирил галиг sentences (converter/data/textbook-pairs.tsv, from the team\'s rules-alphabet images)', () => {
  const rows = fs.readFileSync(path.join(dir, 'data/textbook-pairs.tsv'), 'utf8').trim().split('\n').filter((l) => !l.startsWith('#')).map((l) => l.split('\t'));
  let ok = 0, n = 0, sent = 0;
  for (const [g, c] of rows) { const o = galigTextToModern(g).split(' '), e = c.split(' '); n += e.length; e.forEach((x, i) => { if (o[i] === x) ok++; }); if (o.join(' ') === c) sent++; }
  console.log(`textbook words exact ${(100 * ok / n).toFixed(1)}% (${ok}/${n}), sentences ${sent}/${rows.length}`);
  assert.equal(galigTextToModern('сүн'), 'сүү');
  assert.ok(ok / n > 0.9);
});
