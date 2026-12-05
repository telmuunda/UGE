// Collects every Cyrillic UI string in app/src into src/i18n/strings.json and fills src/i18n/mong.json
// (Cyrillic -> traditional script). Existing mong.json entries are kept (team corrections win);
// HAND entries (checked against the orthography rules, written in галиг) always apply.
// Run: npx tsx scripts/i18n-gen.ts
import fs from 'node:fs'; import path from 'node:path';
import { Converter, galigToScript, type LexEntry } from '../../converter/index';
const app = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const files: string[] = [];
const walk = (d: string) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(tsx|ts)$/.test(f)) files.push(p); } };
walk(path.join(app, 'src'));
const set = new Set<string>();
for (const f of files) {
  if (f.includes('/i18n/')) continue;
  const src = fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of src.matchAll(/[«(]?[А-ЯЁӨҮа-яёөү][^<>{}'"`\n]*/g)) { const s = m[0].replace(/\$$/, '').trim(); if (s && /[А-Яа-яЁёӨөҮү]/.test(s)) set.add(s); }
}
const strings = [...set].sort();
const csv = fs.readFileSync(path.join(app, '../shared/lexicon.csv'), 'utf8').trim().split('\n').slice(1).map((l) => { const [id, cyrillic, trad] = l.split(','); return { id, cyrillic, trad } as LexEntry; });
const conv = new Converter(csv);
const HAND: Record<string, string> = {
  'Унших': 'ungsiqu', 'Хөрвүүлэх': 'körbegülkü', 'Хөрвүүлэгч': 'körbegülügči', 'Хичээл': 'kičiyel', 'Жагсаалт': 'ǰiγsaγalta', 'Би': 'bi',
  'Нүүр хуудас': 'niγur qaγudasu', 'хоног': 'qonuγ', 'Шалгах': 'silγaqu', 'Кирилл': 'kiril', 'Монгол бичиг': 'mongγul bičig', 'Цэс': 'čes',
  'Бич. Уншуул. Сур.': 'biči. ungsiγul. sur.', 'Өдрийн өнгө': 'edür-ün öngge', 'Оройн өнгө': 'orui-yin öngge', 'Хичээл эхлэх': 'kičiyel ekilekü',
  'Туршаад үз': 'turšiγad üǰe', 'Жишээ бичвэр': 'ǰiǰiγ-e bičibüri', 'Хуулах': 'qaγulqu', 'Арилгах': 'arilγaqu',
  'Апп нээх': 'app negekü', 'Кирилл зурагнаас': 'kiril ǰiruγ-ača', 'Чиглэлийг солих': 'čiγlel-i soliqu', 'Үндсэн хэсэг рүү': 'ündüsün kesig rüü', 'ноорог': 'noγuraγ',
};
const file = path.join(app, 'src/i18n/mong.json');
const old: Record<string, string> = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const out: Record<string, string> = {};
const standardizeBichig = (key: string, value: string) => /бичиг/i.test(key) ? value.replaceAll('\u1889', 'ᠭ') : value;
for (const s of strings) out[s] = standardizeBichig(s, HAND[s] ? galigToScript(HAND[s]) : old[s] ?? conv.cyrToTrad(s).text.replace(/\?/g, '?').replace(/:/g, '᠄'));
for (const [k, g] of Object.entries(HAND)) out[k] = standardizeBichig(k, galigToScript(g));
fs.writeFileSync(path.join(app, 'src/i18n/strings.json'), JSON.stringify(strings, null, 1));
fs.writeFileSync(file, JSON.stringify(out, null, 1));
console.log(strings.length, 'UI strings;', Object.keys(HAND).length, 'hand-checked');
