// Generates the "Дүрэм: тийн ялгал" unit (id d1) and inserts it into app/src/content/units.json
// right after unit u16 (Нөхцөл залгах). Idempotent: re-running replaces the old d1.
// Run: node scripts/gen-durem.mjs   (gen-curriculum.mjs also calls it at the end)
//
// Rules (confirmed by the team, 2026-12-06), decided by how the word is WRITTEN in the script:
//   Харьяалах   after a vowel ᠶᠢᠨ; after н ᠤ/ᠦ; after other consonants ᠤᠨ/ᠦᠨ
//   Заах        after a vowel ᠶᠢ; after a consonant ᠢ
//   Өгөх-орших  ᠳᠤ/ᠳᠦ after vowels and н, м, л, ң; ᠲᠤ/ᠲᠦ after б, г, р, с, д
//   Гарах       ᠠᠴᠠ / ᠡᠴᠡ
//   Үйлдэх      after a vowel ᠪᠠᠷ/ᠪᠡᠷ; after a consonant ᠢᠶᠠᠷ/ᠢᠶᠡᠷ
//   Хамтрах     ᠲᠠᠢ / ᠲᠡᠢ
//   Every suffix is written apart from the word, joined by the narrow no-break space (U+202F).
// Practice words come from shared/lexicon.csv (user-typed, verified) and are limited to words whose
// written ending matches the spoken one (so no hidden-н or silent final-vowel words like ус = ᠤᠰᠤ).
import fs from 'node:fs';
import path from 'node:path';
import { normTrad } from './norm-trad.mjs';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const UNITS = path.join(APP, 'src/content/units.json');
const LEX = path.join(APP, '../shared/lexicon.csv');

// ---------- data ----------
const parse = (t) => { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; } else cur += c; } if (cur || row.length) { row.push(cur); rows.push(row); } const [h, ...b] = rows; return b.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] ?? '').trim()]))); };
let seed = 20261206; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);

const VOW = 'ᠠᠡᠢᠣᠤᠥᠦ';
const strip = (t) => t.replace(/[᠋-᠏]/g, '');
const lastLetter = (t) => strip(t).slice(-1);
const back = (t) => /[ᠠᠣᠤ]/.test(t); // ᠢ-only words count as front
const CONS = { н: 'ᠨ', м: 'ᠮ', л: 'ᠯ', б: 'ᠪ', г: 'ᠭᢉ', р: 'ᠷ', с: 'ᠰ', д: 'ᠳ' };
const CYR_V = 'аэиоуөүяеёю';

// Cases are taught on nouns: only words from the noun themes of shared/user_trad.csv, no loan-word letters.
const NOUN_THEMES = /^(01|02|06|07|08|09|10|11|18|19|21|22|23|24|25) /;
const NOT_NOUN = new Set(['эрүүл', 'анхны', 'олон', 'цөөн', 'бүх', 'хагас']);
const nouns = new Set(parse(fs.readFileSync(path.join(APP, '../shared/user_trad.csv'), 'utf8')).filter((r) => NOUN_THEMES.test(r.theme)).map((r) => r.cyrillic.toLowerCase()));
const words = [];
for (const r of parse(fs.readFileSync(LEX, 'utf8'))) {
  const c = r.cyrillic.toLowerCase(), t = r.trad;
  if (!nouns.has(c) || NOT_NOUN.has(c) || /[ᠫᠻᠧᠸᠹᠽᠼᠾᠿᡀᡁᡂ]/.test(t)) continue;
  if (r.source !== 'user' || /[\s -]/.test(c) || /[\s ]/.test(t) || c.length < 2 || c.length > 8) continue;
  const lc = c.slice(-1), lt = lastLetter(t);
  let end;
  if (c.endsWith('нг') && lt === 'ᠩ') end = 'ң';
  else if (CYR_V.includes(lc) && VOW.includes(lt)) end = 'V';
  else if ('ьй'.includes(lc) && lt === 'ᠢ') end = 'V'; // морь = ᠮᠣᠷᠢ, сургууль = ᠰᠤᠷᠭᠠᠭᠤᠯᠢ: written with a final vowel
  else if (CONS[lc] && CONS[lc].includes(lt)) end = lc;
  else continue;
  words.push({ c, t, end, back: back(t) });
}

// ---------- suffixes ----------
const S = {
  gen: (w) => (w.end === 'V' ? 'ᠶᠢᠨ' : w.end === 'н' ? (w.back ? 'ᠤ' : 'ᠦ') : w.back ? 'ᠤᠨ' : 'ᠦᠨ'),
  acc: (w) => (w.end === 'V' ? 'ᠶᠢ' : 'ᠢ'),
  dat: (w) => ('Vнмлң'.includes(w.end) ? (w.back ? 'ᠳᠤ' : 'ᠳᠦ') : w.back ? 'ᠲᠤ' : 'ᠲᠦ'),
  abl: (w) => (w.back ? 'ᠠᠴᠠ' : 'ᠡᠴᠡ'),
  ins: (w) => (w.end === 'V' ? (w.back ? 'ᠪᠠᠷ' : 'ᠪᠡᠷ') : w.back ? 'ᠢᠶᠠᠷ' : 'ᠢᠶᠡᠷ'),
  com: (w) => (w.back ? 'ᠲᠠᠢ' : 'ᠲᠡᠢ'),
};
// Ерөнхийлөн хамаатуулах (textbook XIX): ᠪᠠᠨ/ᠪᠡᠨ after a vowel, ᠢᠶᠠᠨ/ᠢᠶᠡᠨ after a consonant, written apart.
const POSS = (w) => (w.end === 'V' ? (w.back ? 'ᠪᠠᠨ' : 'ᠪᠡᠨ') : w.back ? 'ᠢᠶᠠᠨ' : 'ᠢᠶᠡᠨ');
const possForm = (w) => w.t + '\u202F' + POSS(w);
const possQ = (w) => ({ type: 'suffix_choice', word: w.c, stemTrad: w.t, answer: POSS(w), options: shuffle(['ᠪᠠᠨ', 'ᠪᠡᠨ', 'ᠢᠶᠠᠨ', 'ᠢᠶᠡᠨ']),
  q: `«${w.c}» + ерөнхийлөн хамаатуулах (-аа, -ээ, -оо, -өө). Аль нөхцөлийг залгах вэ?`,
  tip: 'Ерөнхийлөн хамаатуулах: эгшгээр төгссөн үгэнд ᠪᠠᠨ/ᠪᠡᠨ, гийгүүлэгчээр төгссөн үгэнд ᠢᠶᠠᠨ/ᠢᠶᠡᠨ. Үгээс тусад нь бичнэ.' });
const NAME = { gen: 'Харьяалах', acc: 'Заах', dat: 'Өгөх-орших', abl: 'Гарах', ins: 'Үйлдэх', com: 'Хамтрах' };
const ENDING = { gen: '-ын, -ийн, -ы, -ий', acc: '-ыг, -ийг, -г', dat: '-д, -т', abl: '-аас, -ээс, -оос, -өөс', ins: '-аар, -ээр, -оор, -өөр', com: '-тай, -тэй, -той' };
// Options never offer both of ᠤ/ᠦ forms (they look the same after the narrow space): use the word's own harmony.
const OPTS = {
  gen: (w) => [S.gen({ ...w, end: 'V' }), S.gen({ ...w, end: 'н' }), S.gen({ ...w, end: 'x' }), 'ᠢ'],
  acc: (w) => ['ᠶᠢ', 'ᠢ', 'ᠶᠢᠨ', w.back ? 'ᠤᠨ' : 'ᠦᠨ'],
  dat: (w) => [w.back ? 'ᠳᠤ' : 'ᠳᠦ', w.back ? 'ᠲᠤ' : 'ᠲᠦ', w.back ? 'ᠠᠴᠠ' : 'ᠡᠴᠡ', 'ᠶᠢ'],
  abl: (w) => ['ᠠᠴᠠ', 'ᠡᠴᠡ', w.back ? 'ᠳᠤ' : 'ᠳᠦ', w.back ? 'ᠲᠠᠢ' : 'ᠲᠡᠢ'],
  ins: () => ['ᠪᠠᠷ', 'ᠪᠡᠷ', 'ᠢᠶᠠᠷ', 'ᠢᠶᠡᠷ'],
  com: (w) => ['ᠲᠠᠢ', 'ᠲᠡᠢ', w.back ? 'ᠲᠤ' : 'ᠲᠦ', w.back ? 'ᠠᠴᠠ' : 'ᠡᠴᠡ'],
};
const withSuffix = (w, suf) => normTrad(w.t + ' ' + suf); // normTrad turns the space into U+202F (+FVS where needed)
const suffixQ = (w, cs) => ({
  type: 'suffix_choice', word: w.c, stemTrad: w.t, answer: S[cs](w), options: shuffle(OPTS[cs](w)),
  q: `«${w.c}» + ${NAME[cs].toLowerCase()} тийн (${ENDING[cs]}). Аль нөхцөлийг залгах вэ?`,
  tip: `${NAME[cs]} тийн: ${RULE[cs]}`,
});
const RULE = {
  gen: 'эгшгийн ард ᠶᠢᠨ, н-ий ард ᠤ/ᠦ, бусад гийгүүлэгчийн ард ᠤᠨ/ᠦᠨ.',
  acc: 'эгшгийн ард ᠶᠢ, гийгүүлэгчийн ард ᠢ.',
  dat: 'эгшиг болон н, м, л, ң-ийн ард ᠳᠤ/ᠳᠦ; б, г, р, с, д-ийн ард ᠲᠤ/ᠲᠦ.',
  abl: 'эр үгэнд ᠠᠴᠠ, эм үгэнд ᠡᠴᠡ.',
  ins: 'эгшгийн ард ᠪᠠᠷ/ᠪᠡᠷ, гийгүүлэгчийн ард ᠢᠶᠠᠷ/ᠢᠶᠡᠷ.',
  com: 'эр үгэнд ᠲᠠᠢ, эм үгэнд ᠲᠡᠢ.',
};

// ---------- hand-checked examples for the intro cards (Cyrillic forms written by hand) ----------
const W = Object.fromEntries(words.map((w) => [w.c, w]));
const need = (c) => { if (!W[c]) throw new Error(`gen-durem: example word «${c}» missing or not usable in lexicon`); return W[c]; };
const EX = {
  gen: [['ном', 'номын'], ['хүн', 'хүний'], ['сургууль', 'сургуулийн']],
  acc: [['ном', 'номыг'], ['сургууль', 'сургуулийг']],
  dat: [['ном', 'номд'], ['гэр', 'гэрт'], ['сургууль', 'сургуульд']],
  abl: [['ном', 'номоос'], ['гэр', 'гэрээс']],
  ins: [['ном', 'номоор'], ['гэр', 'гэрээр'], ['эмээ', 'эмээгээр']],
  com: [['ном', 'номтой'], ['гэр', 'гэртэй']],
};
const intro = (cs, [c, form]) => { const w = need(c); return { type: 'intro', trad: withSuffix(w, S[cs](w)), cyrillic: `${c} → ${form}`, tip: `${NAME[cs]} тийн: ${RULE[cs]}` }; };
const ruleCard = (cs) => ({ ...intro(cs, EX[cs][0]), tip: `${NAME[cs]} тийн (${ENDING[cs]}): ${RULE[cs]} Нөхцөлийг үгээс тусад нь, нарийн зайгаар залгаж бичнэ.` });

// practice word pools per case
const pool = {
  gen: words, acc: words, abl: words, ins: words, com: words,
  dat: words.filter((w) => 'Vнмлңбгрсд'.includes(w.end)),
};
const qs = (cs, n) => { // spread over the rule's branches
  const by = {}; for (const w of pool[cs]) (by[S[cs](w)] ??= []).push(w);
  const keys = Object.keys(by); const out = []; let i = 0;
  while (out.length < n && keys.some((k) => by[k].length)) { const k = keys[i++ % keys.length]; if (by[k].length) out.push(by[k].splice(Math.floor(rnd() * by[k].length), 1)[0]); }
  return out.map((w) => suffixQ(w, cs));
};
const caseName = (cs) => { const w = pick(words.filter((x) => x.end !== 'V'), 1)[0]; return { type: 'pick_cyrillic', prompt: withSuffix(w, S[cs](w)), answer: `${NAME[cs]} тийн`, options: shuffle([NAME[cs], ...pick(Object.keys(NAME).filter((k) => k !== cs).map((k) => NAME[k]), 3)].map((x) => x + ' тийн')), q: `«${w.c}» ямар тийн ялгалаар хувирсан бэ?`, tip: `${NAME[cs]} тийн: ${RULE[cs]}` }; };
const spacing = ([c, form], cs) => { const w = need(c); const good = withSuffix(w, S[cs](w)); const joined = strip(w.t) + S[cs](w); return { type: 'pick_script', prompt: form, answer: good, options: shuffle([good, joined]), q: 'Аль нь зөв бичигдсэн бэ?', tip: 'Нөхцөлийг үгээс тусад нь, нарийн зайгаар залгаж бичнэ.' }; };

const unit = {
  id: 'd1', level: 2, title: 'Дүрэм: тийн ялгал', subtitle: 'Нөхцөлийг зөв сонгож, тусад нь бичих',
  lessons: [
    { id: 'd1l1', title: 'Харьяалах тийн', exercises: [ruleCard('gen'), intro('gen', EX.gen[1]), intro('gen', EX.gen[2]), ...qs('gen', 6), spacing(EX.gen[0], 'gen')] },
    { id: 'd1l2', title: 'Заах, өгөх-орших тийн', exercises: [ruleCard('acc'), intro('acc', EX.acc[1]), ...qs('acc', 4), ruleCard('dat'), intro('dat', EX.dat[1]), intro('dat', EX.dat[2]), ...qs('dat', 5)] },
    { id: 'd1l3', title: 'Гарах, үйлдэх, хамтрах тийн', exercises: [ruleCard('abl'), intro('abl', EX.abl[1]), ...qs('abl', 3), ruleCard('ins'), intro('ins', EX.ins[1]), intro('ins', EX.ins[2]), ...qs('ins', 4), ruleCard('com'), intro('com', EX.com[1]), ...qs('com', 3)] },
    { id: 'd1l4', title: 'Тийг таних', exercises: shuffle([...Object.keys(NAME).map(caseName), spacing(EX.dat[1], 'dat'), spacing(EX.abl[1], 'abl'), spacing(EX.ins[2], 'ins')]) },
    { id: 'd1l5', title: 'Ерөнхийлөн хамаатуулах', exercises: [
      { type: 'intro', trad: possForm(need('ном')), cyrillic: 'ном → номоо', tip: 'Ерөнхийлөн хамаатуулах нөхцөл: гийгүүлэгчээр төгссөн үгэнд ᠢᠶᠠᠨ/ᠢᠶᠡᠨ. Тийн ялгалын нөхцөлийн адил тусад нь бичнэ.' },
      { type: 'intro', trad: possForm({ c: 'ээж', t: 'ᠡᠵᠢ', end: 'V', back: false }), cyrillic: 'ээж → ээжээ', tip: 'Эгшгээр төгссөн үгэнд ᠪᠠᠨ/ᠪᠡᠨ. «Ээж» монгол бичигт ᠡᠵᠢ гэж эгшгээр төгсдөг.' },
      { type: 'intro', trad: possForm(need('гэр')), cyrillic: 'гэр → гэрээ', tip: 'Эм үгэнд ᠢᠶᠡᠨ, ᠪᠡᠨ.' },
      ...shuffle([...shuffle(words.filter((w) => w.end === 'V')).slice(0, 4), ...shuffle(words.filter((w) => w.end !== 'V')).slice(0, 4)]).map(possQ)] },
    { id: 'd1q', title: 'Шалгах цэг', kind: 'quiz', pass: 0.8, exercises: shuffle([...qs('gen', 2), ...qs('acc', 1), ...qs('dat', 2), ...qs('abl', 1), ...qs('ins', 2), ...qs('com', 1), caseName(pick(Object.keys(NAME), 1)[0])]) },
  ],
};

const units = JSON.parse(fs.readFileSync(UNITS, 'utf8')).filter((u) => u.id !== 'd1');
const at = units.findIndex((u) => u.id === 'u16');
units.splice(at + 1, 0, unit);
const orig = fs.readFileSync(UNITS, 'utf8');
fs.writeFileSync(UNITS, JSON.stringify(units, null, 1) + (orig.endsWith('\n') ? '\n' : ''));
console.log(`gen-durem: d1 written (${unit.lessons.map((l) => l.exercises.length).join('+')} exercises) from ${words.length} usable words`);
