// Generates the "Дүрэм: гэдэс жийрэглэх" unit (id d2) and inserts it into app/src/content/units.json after d1.
// Idempotent. Run: node scripts/gen-durem-gedes.mjs  (gen-curriculum.mjs runs it after gen-durem.mjs)
//
// Rules, from the team's textbook (lessons XV, XVIII, XXI–XXIII), decided by the verb stem as WRITTEN in the script:
//   - A suffix that takes a vowel (эгшиг авхуулагч дагавар: -гсан/-гсэн, -аад/-ээд) attached to a verb stem that ends in a
//     consonant gets у/ү inserted between them: гэдэс жийрэглэх (сур- → ᠰᠤᠷᠤᠭᠰᠠᠨ, сур- → ᠰᠤᠷᠤᠭᠠᠳ).
//     After a stem that ends in a vowel nothing is inserted (яв- = ᠶᠠᠪᠤ → ᠶᠠᠪᠤᠭᠰᠠᠨ).
//   - -ж/-ч does not take a vowel, so it is attached straight to the stem: after a хатуу дэвсгэр (б, г, р, с, д —
//     «багарсад») ᠴᠤ/ᠴᠦ, otherwise ᠵᠤ/ᠵᠦ (сур- → ᠰᠤᠷᠴᠤ, ол- → ᠣᠯᠵᠤ, яв- → ᠶᠠᠪᠤᠵᠤ).
//   - ав-, хов-, жив-, өг- change differently and are left out.
import fs from 'node:fs';
import path from 'node:path';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const UNITS = path.join(APP, 'src/content/units.json');
const LEX = path.join(APP, '../shared/lexicon.csv');
const UT = path.join(APP, '../shared/user_trad.csv');
const parse = (t) => { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; } else cur += c; } if (cur || row.length) { row.push(cur); rows.push(row); } const [h, ...b] = rows; return b.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] ?? '').trim()]))); };
let seed = 20261207; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const VOW = 'ᠠᠡᠢᠣᠤᠥᠦ';
const HARD = 'ᠪᠭᢉᠷᠰᠳ'; // б, г (эр/эм), р, с, д — хатуу дэвсгэр «багарсад»
const strip = (t) => t.replace(/[᠋-᠏]/g, '');
const EXCLUDE = new Set(['авах', 'өгөх', 'ховлох', 'жиших']);
const VERB_THEMES = /^(12|13|14|26) /;
const verbsCyr = new Set(parse(fs.readFileSync(UT, 'utf8')).filter((r) => VERB_THEMES.test(r.theme)).map((r) => r.cyrillic.toLowerCase()));
const stemCyr = (c) => (/(аа|ээ|оо|өө|уу|үү|ий)х$/.test(c) ? c.slice(0, -1) : c.slice(0, -2)) + '-';

const verbs = [];
for (const r of parse(fs.readFileSync(LEX, 'utf8'))) {
  const c = r.cyrillic.toLowerCase();
  if (r.source !== 'user' || !verbsCyr.has(c) || EXCLUDE.has(c) || !c.endsWith('х') || /\s/.test(c) || /(^|\s)ав/.test(c)) continue;
  const m = strip(r.trad).match(/^(.+?)(ᠬᠤ|ᢈᠦ)$/); if (!m) continue;
  const s = m[1], last = s.slice(-1);
  const back = /[ᠠᠣᠤ]/.test(s);
  verbs.push({ c, t: strip(r.trad), stem: stemCyr(c), s, back, cons: !VOW.includes(last), hard: HARD.includes(last) });
}

const G = (v) => (v.cons ? (v.back ? 'ᠤ' : 'ᠦ') : ''); // гэдэс
const F = {
  san: (v) => v.s + G(v) + (v.back ? 'ᠭᠰᠠᠨ' : 'ᢉᠰᠡᠨ'),
  aad: (v) => v.s + G(v) + (v.back ? 'ᠭᠠᠳ' : 'ᢉᠡᠳ'),
  j: (v) => v.s + (v.hard ? (v.back ? 'ᠴᠤ' : 'ᠴᠦ') : v.back ? 'ᠵᠤ' : 'ᠵᠦ'),
};
const SUFNAME = { san: '-сан / -сэн', aad: '-аад / -ээд', j: '-ж / -ч' };
// wrong spellings to choose against
const WRONG = {
  san: (v) => (v.cons ? [v.s + (v.back ? 'ᠭᠰᠠᠨ' : 'ᢉᠰᠡᠨ'), v.s + (v.back ? 'ᠰᠠᠨ' : 'ᠰᠡᠨ')] : [v.s + (v.back ? 'ᠤᠭᠰᠠᠨ' : 'ᠦᢉᠰᠡᠨ'), v.s + (v.back ? 'ᠰᠠᠨ' : 'ᠰᠡᠨ')]),
  aad: (v) => (v.cons ? [v.s + (v.back ? 'ᠭᠠᠳ' : 'ᢉᠡᠳ'), v.s + (v.back ? 'ᠠᠳ' : 'ᠡᠳ')] : [v.s + (v.back ? 'ᠤᠭᠠᠳ' : 'ᠦᢉᠡᠳ'), v.s + (v.back ? 'ᠠᠳ' : 'ᠡᠳ')]),
  j: (v) => [v.s + G(v) + (v.hard ? (v.back ? 'ᠴᠤ' : 'ᠴᠦ') : v.back ? 'ᠵᠤ' : 'ᠵᠦ'), v.s + (v.hard ? (v.back ? 'ᠵᠤ' : 'ᠵᠦ') : v.back ? 'ᠴᠤ' : 'ᠴᠦ')].filter((x) => x !== F.j(v)),
};
const TIP = {
  san: 'Эгшиг авхуулагч дагавар: гийгүүлэгчээр төгссөн үйл үгийн үндсэнд залгахад у/ү буюу гэдэс жийрэглэнэ. Эгшгээр төгссөн үндсэнд шууд залгана.',
  aad: 'Эгшиг авхуулагч дагавар: гийгүүлэгчээр төгссөн үндсэнд у/ү буюу гэдэс жийрэглэнэ.',
  j: '-ж/-ч эгшиг авхуулдаггүй тул гийгүүлэгчээр төгссөн үндсэнд шууд залгана: хатуу дэвсгэр (б, г, р, с, д) — ᠴᠤ/ᠴᠦ, бусад үед ᠵᠤ/ᠵᠦ.',
};
const q = (v, k) => {
  const answer = F[k](v);
  const why = v.cons ? `Үндэс нь гийгүүлэгчээр төгсдөг (${v.s}).` : `Үндэс нь монгол бичигт эгшгээр төгсдөг (${v.s}).`;
  return { type: 'pick_script', prompt: `${v.c} + ${SUFNAME[k]}`, answer, options: shuffle([answer, ...WRONG[k](v)]), q: 'Аль нь зөв бичигдсэн бэ?', tip: `${why} ${TIP[k]}` };
};
const by = (k, cons) => verbs.filter((v) => v.cons === cons);
const take = (list, n) => shuffle(list).slice(0, n);
const mix = (k, nc, nv) => [...take(by(k, true), nc), ...take(by(k, false), nv)].map((v) => q(v, k));

// intro cards with hand-checked Cyrillic forms
const V = Object.fromEntries(verbs.map((v) => [v.c, v]));
const need = (c) => { if (!V[c]) throw new Error(`gen-durem-gedes: verb «${c}» missing from lexicon`); return V[c]; };
const intro = (c, k, form, tip) => ({ type: 'intro', trad: F[k](need(c)), cyrillic: `${need(c).stem} → ${form}`, tip });

const unit = {
  id: 'd2', level: 2, title: 'Дүрэм: гэдэс жийрэглэх', subtitle: 'Үйл үгийн үндсэнд дагавар залгах',
  lessons: [
    { id: 'd2l1', title: '-сан, -сэн', exercises: [
      intro('сурах', 'san', 'сурсан', 'Гэдэс жийрэглэх: «сур-» гийгүүлэгчээр төгссөн тул -гсан залгахад дунд нь у (гэдэс) нэмнэ.'),
      intro('гарах', 'san', 'гарсан', TIP.san),
      intro('явах', 'san', 'явсан', '«Яв-» монгол бичигт ᠶᠠᠪᠤ гэж эгшгээр төгсдөг тул гэдэс жийрэглэхгүй.'),
      ...shuffle(mix('san', 5, 3))] },
    { id: 'd2l2', title: '-аад, -ээд', exercises: [
      intro('сурах', 'aad', 'сураад', TIP.aad), intro('ирэх', 'aad', 'ирээд', '«Ир-» монгол бичигт ᠢᠷᠡ гэж эгшгээр төгсдөг тул гэдэс жийрэглэхгүй.'),
      ...shuffle(mix('aad', 5, 3))] },
    { id: 'd2l3', title: '-ж, -ч', exercises: [
      intro('сурах', 'j', 'сурч', TIP.j), intro('олох', 'j', 'олж', '«Л» хатуу дэвсгэр биш тул ᠵᠤ залгана.'), intro('явах', 'j', 'явж', 'Эгшгээр төгссөн үндсэнд ᠵᠤ/ᠵᠦ.'),
      ...shuffle(mix('j', 5, 3))] },
    { id: 'd2l4', title: 'Холимог', exercises: shuffle([...mix('san', 2, 1), ...mix('aad', 2, 1), ...mix('j', 2, 2)]) },
    { id: 'd2q', title: 'Шалгах цэг', kind: 'quiz', pass: 0.8, exercises: shuffle([...mix('san', 2, 1), ...mix('aad', 2, 1), ...mix('j', 2, 2)]) },
  ],
};

const units = JSON.parse(fs.readFileSync(UNITS, 'utf8')).filter((u) => u.id !== 'd2');
const at = units.findIndex((u) => u.id === 'd1');
units.splice(at >= 0 ? at + 1 : units.findIndex((u) => u.id === 'u16') + 1, 0, unit);
const orig = fs.readFileSync(UNITS, 'utf8');
fs.writeFileSync(UNITS, JSON.stringify(units, null, 1) + (orig.endsWith('\n') ? '\n' : ''));
console.log(`gen-durem-gedes: d2 written from ${verbs.length} verbs (${verbs.filter((v) => v.cons).length} with consonant stems)`);
