// Generates two more units from the team's textbook and inserts them after d2 in app/src/content/units.json:
//   d3 «Дүрэм: үйл үгийн нөхцөл»  — -в (ᠪᠠ/ᠪᠡ, IV), -лаа/-лээ (ᠯᠤᠭ᠎ᠠ/ᠯᠦᢉᠡ, IV), -на/-нэ (ᠨ᠎ᠠ/ᠨ᠎ᠡ, with гэдэс after a
//                                   consonant stem, XXI), -жээ/-чээ (ᠵᠤᠬᠤᠢ/ᠴᠤᠬᠤᠢ after хатуу дэвсгэр, XV)
//   d4 «Дэвсгэр ба гадаад үсэг»     — хатуу (б г р с д) / зөөлөн (н м л нг) дэвсгэр (page 1), and the letters used for
//                                   foreign words ф п к ц з ж һ лх е (XVI–XVII), with loanwords from the lexicon.
// Idempotent. Run: node scripts/gen-durem-more.mjs  (gen-curriculum.mjs runs it after gen-durem-gedes.mjs)
// Verbs whose script stem ends in д are left out of -в (the textbook notes they insert a syllable there).
import fs from 'node:fs';
import path from 'node:path';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const UNITS = path.join(APP, 'src/content/units.json');
const LEX = path.join(APP, '../shared/lexicon.csv');
const UT = path.join(APP, '../shared/user_trad.csv');
const parse = (t) => { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; } else cur += c; } if (cur || row.length) { row.push(cur); rows.push(row); } const [h, ...b] = rows; return b.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] ?? '').trim()]))); };
let seed = 20261208; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const take = (a, n) => shuffle(a).slice(0, n);
const strip = (t) => t.replace(/[᠋-᠏]/g, '');
const VOW = 'ᠠᠡᠢᠣᠤᠥᠦ', HARD = 'ᠪᠭᢉᠷᠰᠳ', SOFT = 'ᠨᠮᠯᠩ';
const lex = parse(fs.readFileSync(LEX, 'utf8')).filter((r) => r.source === 'user');
const ut = parse(fs.readFileSync(UT, 'utf8'));

// ---------- d3: verb endings ----------
const verbSet = new Set(ut.filter((r) => /^(12|13|14|26) /.test(r.theme)).map((r) => r.cyrillic.toLowerCase()));
const verbs = [];
for (const r of lex) {
  const c = r.cyrillic.toLowerCase();
  if (!verbSet.has(c) || /\s/.test(c) || !c.endsWith('х') || ['авах', 'өгөх'].includes(c)) continue;
  const m = strip(r.trad).match(/^(.+?)(ᠬᠤ|ᢈᠦ)$/); if (!m) continue;
  const s = m[1], last = s.slice(-1);
  verbs.push({ c, s, back: /[ᠠᠣᠤ]/.test(s), cons: !VOW.includes(last), hard: HARD.includes(last), d: last === 'ᠳ' });
}
const G = (v) => (v.cons ? (v.back ? 'ᠤ' : 'ᠦ') : '');
const E = {
  v: { name: '-в', ok: (v) => !v.d, form: (v) => v.s + (v.back ? 'ᠪᠠ' : 'ᠪᠡ'), wrong: (v) => [v.s + (v.back ? 'ᠪᠡ' : 'ᠪᠠ'), v.s + (v.back ? 'ᠤᠪᠠ' : 'ᠦᠪᠡ')],
    tip: 'Өнгөрсөн цагийн -в нөхцөлийг монгол бичигт ᠪᠠ/ᠪᠡ гэж бичнэ. Эгшиг авхуулдаггүй тул шууд залгана.' },
  laa: { name: '-лаа / -лээ', ok: () => true, form: (v) => v.s + (v.back ? 'ᠯᠤᠭ᠎ᠠ' : 'ᠯᠦᢉᠡ'), wrong: (v) => [v.s + (v.back ? 'ᠯᠦᢉᠡ' : 'ᠯᠤᠭ᠎ᠠ'), v.s + (v.back ? 'ᠯᠠ' : 'ᠯᠡ')],
    tip: '-лаа, -лоо нь ᠯᠤᠭ᠎ᠠ; -лээ, -лөө нь ᠯᠦᢉᠡ. Ярианы хэлэнд ойртуулсан хэлбэр нь ᠯᠠ/ᠯᠡ.' },
  na: { name: '-на / -нэ', ok: () => true, form: (v) => v.s + G(v) + (v.back ? 'ᠨ᠎ᠠ' : 'ᠨ᠎ᠡ'), wrong: (v) => (v.cons ? [v.s + (v.back ? 'ᠨ᠎ᠠ' : 'ᠨ᠎ᠡ'), v.s + G(v) + (v.back ? 'ᠨ᠎ᠡ' : 'ᠨ᠎ᠠ')] : [v.s + (v.back ? 'ᠤᠨ᠎ᠠ' : 'ᠦᠨ᠎ᠡ'), v.s + (v.back ? 'ᠨ᠎ᠡ' : 'ᠨ᠎ᠠ')]),
    tip: '-на/-нэ эгшиг авхуулна: гийгүүлэгчээр төгссөн үндсэнд у/ү (гэдэс) жийрэглэнэ.' },
  jee: { name: '-жээ / -чээ', ok: () => true, form: (v) => v.s + (v.hard ? (v.back ? 'ᠴᠤᠬᠤᠢ' : 'ᠴᠦᢈᠦᠢ') : v.back ? 'ᠵᠤᠬᠤᠢ' : 'ᠵᠦᢈᠦᠢ'), wrong: (v) => [v.s + (v.hard ? (v.back ? 'ᠵᠤᠬᠤᠢ' : 'ᠵᠦᢈᠦᠢ') : v.back ? 'ᠴᠤᠬᠤᠢ' : 'ᠴᠦᢈᠦᠢ'), v.s + (v.back ? 'ᠵᠡᠢ' : 'ᠵᠡᠢ')],
    tip: 'Хатуу дэвсгэр (б, г, р, с, д)-ээр төгссөн үгэнд чухуй/чүхүй (ᠴᠤᠬᠤᠢ), бусад үед жухуй/жүхүй (ᠵᠤᠬᠤᠢ).' },
};
const vq = (v, k) => { const a = E[k].form(v); return { type: 'pick_script', prompt: `${v.c} + ${E[k].name}`, answer: a, options: shuffle([a, ...E[k].wrong(v).filter((x) => x !== a)]), q: 'Аль нь зөв бичигдсэн бэ?', tip: E[k].tip }; };
const vset = (k, nc, nv) => [...take(verbs.filter((v) => v.cons && E[k].ok(v)), nc), ...take(verbs.filter((v) => !v.cons && E[k].ok(v)), nv)].map((v) => vq(v, k));
const V = Object.fromEntries(verbs.map((v) => [v.c, v]));
const need = (c) => { if (!V[c]) throw new Error(`gen-durem-more: verb «${c}» missing`); return V[c]; };
const vi = (c, k, form, tip) => ({ type: 'intro', trad: E[k].form(need(c)), cyrillic: `${c} → ${form}`, tip });
const d3 = {
  id: 'd3', level: 2, title: 'Дүрэм: үйл үгийн нөхцөл', subtitle: '-в, -лаа, -на, -жээ',
  lessons: [
    { id: 'd3l1', title: '-в ба -лаа', exercises: [vi('явах', 'v', 'явав', E.v.tip), vi('сурах', 'v', 'сурав', E.v.tip), vi('явах', 'laa', 'явлаа', E.laa.tip), vi('ирэх', 'laa', 'ирлээ', E.laa.tip), ...shuffle([...vset('v', 2, 2), ...vset('laa', 2, 2)])] },
    { id: 'd3l2', title: '-на, -нэ', exercises: [vi('сурах', 'na', 'сурна', E.na.tip), vi('явах', 'na', 'явна', 'Эгшгээр төгссөн үндсэнд шууд залгана.'), ...shuffle(vset('na', 4, 3))] },
    { id: 'd3l3', title: '-жээ, -чээ', exercises: [vi('сурах', 'jee', 'сурчээ', E.jee.tip), vi('явах', 'jee', 'явжээ', E.jee.tip), ...shuffle(vset('jee', 4, 3))] },
    { id: 'd3q', title: 'Шалгах цэг', kind: 'quiz', pass: 0.8, exercises: shuffle([...vset('v', 1, 1), ...vset('laa', 1, 1), ...vset('na', 2, 1), ...vset('jee', 2, 1)]) },
  ],
};

// ---------- d4: дэвсгэр and foreign letters ----------
const nouns = new Set(ut.filter((r) => /^(01|02|06|07|08|09|10|11|18|19|21|22|23|24|25) /.test(r.theme)).map((r) => r.cyrillic.toLowerCase()));
const CYR_END = { б: 'ᠪ', г: 'ᠭᢉ', р: 'ᠷ', с: 'ᠰ', д: 'ᠳ', н: 'ᠨ', м: 'ᠮ', л: 'ᠯ' };
const closed = lex.filter((r) => { const c = r.cyrillic.toLowerCase(), t = strip(r.trad); return nouns.has(c) && !/[\s ]/.test(t) && CYR_END[c.slice(-1)]?.includes(t.slice(-1)) && !(c.endsWith('нг')); });
const dvQ = (r) => { const last = strip(r.trad).slice(-1); const hard = HARD.includes(last); return { type: 'pick_cyrillic', prompt: r.trad, answer: hard ? 'Хатуу дэвсгэр' : 'Зөөлөн дэвсгэр', options: ['Хатуу дэвсгэр', 'Зөөлөн дэвсгэр'], q: `«${r.cyrillic}» үгийн сүүлийн үсэг ямар дэвсгэр вэ?`, tip: 'Хатуу дэвсгэр: б, г, р, с, д («багарсад»). Зөөлөн дэвсгэр: н, м, л, нг.' }; };
const hardW = closed.filter((r) => HARD.includes(strip(r.trad).slice(-1))), softW = closed.filter((r) => SOFT.includes(strip(r.trad).slice(-1)));

const FOREIGN = [['ᠹ', 'ф'], ['ᠫ', 'п'], ['ᠻ', 'к'], ['ᠼ', 'ц'], ['ᠽ', 'з'], ['ᠿ', 'ж'], ['ᠾ', 'һ (х)'], ['ᡀ', 'лх'], ['ᠧ', 'е, э']];
const fIntro = FOREIGN.map(([t, c]) => ({ type: 'intro', trad: t, cyrillic: c, tip: 'Гадаад үгэнд орох үсэг. Гадаад үгийг тухайн хэлний бичлэг, дуудлагад ойр бичнэ.' }));
const fq = ([t, c]) => ({ type: 'pick_cyrillic', prompt: t, answer: c, options: shuffle([c, ...take(FOREIGN.filter(([x]) => x !== t).map(([, y]) => y), 3)]), q: 'Энэ ямар үсэг вэ?' });
const fsq = ([t, c]) => ({ type: 'pick_script', prompt: c, answer: t, options: shuffle([t, ...take(FOREIGN.filter(([x]) => x !== t).map(([x]) => x), 3)]) });
const loans = lex.filter((r) => /[ᠹᠫᠻᠼᠽᠿᠾᡀᠧ]/.test(r.trad) && !/\s/.test(r.cyrillic));
const loanQ = (r) => ({ type: 'pick_cyrillic', prompt: r.trad, answer: r.cyrillic, options: shuffle([r.cyrillic, ...take(loans.filter((x) => x !== r).map((x) => x.cyrillic), 3)]), q: 'Энэ гадаад үгийг уншаарай.', tip: 'Гадаад үгэнд орох д, т үсэг үгийн хаана ч орсон дүрс хувилгалгүй бичигдэнэ.' });

const d4 = {
  id: 'd4', level: 2, title: 'Дэвсгэр ба гадаад үсэг', subtitle: 'Хатуу, зөөлөн дэвсгэр · ф, п, к, ц, з…',
  lessons: [
    { id: 'd4l1', title: 'Хатуу, зөөлөн дэвсгэр', exercises: [
      { type: 'intro', trad: 'ᠪ ᠭ ᠷ ᠰ ᠳ', cyrillic: 'Хатуу дэвсгэр: б, г, р, с, д', tip: 'Үгийн дунд, адагт ардаа эгшиггүй, үе битүүлж ордог гийгүүлэгчийг дэвсгэр үсэг гэнэ. Хатуу дэвсгэрийг «багарсад» гэж тогтооно.' },
      { type: 'intro', trad: 'ᠨ ᠮ ᠯ ᠩ', cyrillic: 'Зөөлөн дэвсгэр: н, м, л, нг', tip: 'Хатуу, зөөлөн дэвсгэрийг сайн мэдэх нь зөв бичихэд чухал: -ж/-ч, -д/-т нөхцөл үүгээр шийдэгдэнэ.' },
      ...shuffle([...take(hardW, 4), ...take(softW, 4)]).map(dvQ)] },
    { id: 'd4l2', title: 'Гадаад үсэг', exercises: [...fIntro, ...shuffle(FOREIGN).slice(0, 4).map(fq), ...shuffle(FOREIGN).slice(0, 3).map(fsq)] },
    { id: 'd4l3', title: 'Гадаад үг унших', exercises: take(loans, 10).map(loanQ) },
    { id: 'd4q', title: 'Шалгах цэг', kind: 'quiz', pass: 0.8, exercises: shuffle([...take(hardW, 2).map(dvQ), ...take(softW, 2).map(dvQ), ...shuffle(FOREIGN).slice(0, 3).map(fq), ...take(loans, 3).map(loanQ)]) },
  ],
};

const units = JSON.parse(fs.readFileSync(UNITS, 'utf8')).filter((u) => u.id !== 'd3' && u.id !== 'd4');
const at = units.findIndex((u) => u.id === 'd2');
units.splice(at + 1, 0, d3, d4);
const orig = fs.readFileSync(UNITS, 'utf8');
fs.writeFileSync(UNITS, JSON.stringify(units, null, 1) + (orig.endsWith('\n') ? '\n' : ''));
console.log(`gen-durem-more: d3 (${verbs.length} verbs), d4 (${hardW.length} hard / ${softW.length} soft words, ${loans.length} loanwords)`);
