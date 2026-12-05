import { convert } from '@gege-mn/gege-converter';
import fs from 'fs';
const src = fs.readFileSync('node_modules/@gege-mn/gege-converter/dist/data/harvested-lexicon.js','utf8');
const keys = [...new Set([...src.matchAll(/['"]([а-яөүё]{3,12})['"]/g)].map(m=>m[1]))];
const out = [];
for (const k of keys.slice(0, 6000)) { try { const s = convert(k); if (s && !/[a-zA-Zа-я]/.test(s)) out.push(s); } catch {} }
fs.writeFileSync('/home/claude/uge/model/lex/extra_trad.txt', out.join('\n'));
console.log(keys.length, out.length);
