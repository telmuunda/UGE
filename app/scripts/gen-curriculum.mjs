// Generates app/src/content/units.json (+ CURRICULUM.md, UNVERIFIED.md) — 3 levels: Хялбар · Дунд · Хэцүү.
// Spellings: shared/lexicon.csv (verified, bolor-toli) and shared/galig.csv (user галиг, verified) win;
// any other word is converter output, marked v:false ("ноорог") and kept out of quizzes/exams.
// Run: npm run content (or npm run content:galig after dropping shared/galig.csv). Deterministic (seeded).
import './ts-hooks.mjs';
import fs from 'node:fs';
import path from 'node:path';
const { galigToScript, modernToGalig, scriptToGalig } = await import('../../converter/index.ts');
const { FLEETING_N } = await import('../../converter/rules.ts');
import { FORMS, card, glyphAt } from './letter-forms.mjs';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHARED = path.resolve(APP, '../shared');
const OUT = path.join(APP, 'src/content');
const args = process.argv.slice(2);
const GALIG_FILE = args.find((a) => a.endsWith('.csv')) ?? path.join(SHARED, 'galig.csv');

// ---------- csv + rng ----------
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((c) => c !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}
let seed = 20261206;
const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const sample = (a, n) => shuffle(a).slice(0, n);
const uniq = (a) => [...new Set(a)];

// ---------- word store ----------
const lexRows = parseCSV(fs.readFileSync(path.join(SHARED, 'lexicon.csv'), 'utf8'));
const LEX = new Map();
const skel = (t) => t.replace(/ᢈ/g, 'ᠬ').replace(/ᢉ/g, 'ᠭ').replace(/[\u180B-\u180F\u202F\u200D ]/g, '');
let galigFixed = 0;
for (const r of lexRows) {
  const c = r.cyrillic.toLowerCase(); if (LEX.has(c)) continue;
  // the user's script spelling may differ from the old галиг: show галиг that matches the script actually taught
  let g = r.latin; if (!g || skel(galigToScript(g)) !== skel(r.trad)) { g = scriptToGalig(r.trad).replace(/-+/g, '-'); if (r.latin) galigFixed++; }
  LEX.set(c, { cyrillic: c, trad: r.trad, galig: g, v: true, src: r.source || 'lexicon', unit: r.unit });
}
const galigRows = fs.existsSync(GALIG_FILE) ? parseCSV(fs.readFileSync(GALIG_FILE, 'utf8')).filter((r) => r.galig) : [];
const GAL = new Map();
for (const r of galigRows) { const c = r.cyrillic.toLowerCase(); GAL.set(c, { cyrillic: c, trad: galigToScript(r.galig), galig: r.galig, v: true, src: 'galig' }); }
const requestRows = parseCSV(fs.readFileSync(path.join(SHARED, 'galig_request.csv'), 'utf8'));
const UNVER = new Map(); // cyr -> entry
/** a word entry: user галиг first, then lexicon, else converter draft (v:false) */
const TOUCH = new Map();
function W(cyr) { const e = W0(cyr); TOUCH.set(e.cyrillic, e); return e; }
function W0(cyr) {
  const c = cyr.toLowerCase().trim();
  if (GAL.has(c)) return GAL.get(c);
  if (LEX.has(c)) return LEX.get(c);
  if (!UNVER.has(c)) { const g = modernToGalig(c); UNVER.set(c, { cyrillic: c, trad: galigToScript(g), galig: g, v: false, src: 'converter' }); }
  return UNVER.get(c);
}
const isWord = (c) => !/\s/.test(c);
const themeWords = (prefix) => requestRows.filter((r) => r.theme.startsWith(prefix) && isWord(r.cyrillic)).map((r) => r.cyrillic.toLowerCase());
const lexUnit = (u) => lexRows.filter((r) => r.unit === u).map((r) => r.cyrillic.toLowerCase());
const usedWords = new Map(); // cyr -> {entry, units:Set, quiz:boolean}
const use = (e, uid) => { const u = usedWords.get(e.cyrillic) ?? { e, units: new Set() }; u.units.add(uid); usedWords.set(e.cyrillic, u); return e; };

// ---------- letters ----------
const ZWJ = '‍', NNBSP = ' ';
const VOW = [['а', 'ᠠ', 'a'], ['э', 'ᠡ', 'e'], ['и', 'ᠢ', 'i'], ['о', 'ᠣ', 'o'], ['у', 'ᠤ', 'u'], ['ө', 'ᠥ', 'ö'], ['ү', 'ᠦ', 'ü']];
const CONS = [
  [['н', 'ᠨ', 'n'], ['б', 'ᠪ', 'b'], ['х', 'ᠬ', 'q'], ['г', 'ᠭ', 'γ'], ['м', 'ᠮ', 'm']],
  [['л', 'ᠯ', 'l'], ['с', 'ᠰ', 's'], ['т', 'ᠲ', 't'], ['д', 'ᠳ', 'd'], ['р', 'ᠷ', 'r']],
  [['ч', 'ᠴ', 'č'], ['ж', 'ᠵ', 'ǰ'], ['й', 'ᠶ', 'y'], ['нг', 'ᠩ', 'ng'], ['ш', 'ᠱ', 'š']],
];
const CONFUSE = [['о', 'у'], ['ө', 'ү'], ['т', 'д'], ['ᠣ', 'ᠤ'], ['ᠥ', 'ᠦ'], ['ᠲ', 'ᠳ']];
const bare = (x) => x.replace(/[\u200D\u180B-\u180F]/g, '');
const clash = (a, b) => bare(a) === bare(b) || CONFUSE.some((g) => g.includes(bare(a)) && g.includes(bare(b)));
/** 4 options: answer + distractors from pool, never a look-alike of the answer */
function opts(ans, pool, n = 4) {
  const ds = shuffle(uniq(pool).filter((p) => p !== ans && !clash(p, ans))).slice(0, n - 1);
  return shuffle([ans, ...ds]);
}

// ---------- exercise builders ----------
const vflag = (...es) => (es.some((e) => e && e.v === false) ? { v: false } : {});
const intro = (e, tip, extra = {}) => ({ type: 'intro', trad: e.trad, cyrillic: e.cyrillic, ...(e.galig ? { galig: e.galig } : {}), tip, ...vflag(e), ...extra });
const pickC = (e, pool, q, tip) => ({ type: 'pick_cyrillic', prompt: e.trad, answer: e.cyrillic, options: opts(e.cyrillic, pool.map((p) => p.cyrillic ?? p)), ...(q ? { q } : {}), ...(tip ? { tip } : {}), ...vflag(e) });
const pickS = (e, pool, q, tip) => ({ type: 'pick_script', prompt: e.cyrillic, answer: e.trad, options: opts(e.trad, pool.map((p) => p.trad ?? p)), ...(q ? { q } : {}), ...(tip ? { tip } : {}), ...vflag(e) });
const pickG = (e, pool) => ({ type: 'pick_cyrillic', prompt: e.trad, answer: e.galig, options: opts(e.galig, pool.filter((p) => p.galig).map((p) => p.galig)), q: 'Галигаар аль нь вэ?', tip: `Галиг үсгийг үсгээр нь заана: ${e.galig} = «${e.cyrillic}».`, ...vflag(e) });
const pickFromGalig = (e, pool) => ({ type: 'pick_script', prompt: e.galig, answer: e.trad, options: opts(e.trad, pool.map((p) => p.trad)), q: 'Энэ галигийг монгол бичгээр бич. Аль нь вэ?', tip: `«${e.galig}» — ${e.cyrillic}.`, ...vflag(e) });
const match = (es) => ({ type: 'match_pairs', pairs: es.map((e) => [e.trad, e.cyrillic]), ...vflag(...es) });
const LETTERS = [...VOW.map((v) => v[1]), ...CONS.flat().map((c) => c[1])];
const buildable = (e) => /^[ᠠ-ᡂ]+$/.test(e.trad) && [...e.trad].length <= 7 && [...e.trad].length >= 2;
const build = (e, tip) => {
  const t = [...e.trad]; const extra = sample(LETTERS.filter((l) => !t.includes(l)), 2);
  // each tile shows the form the letter takes at its place in this word (chart-checked); distractors show the medial form
  const order = shuffle([...t.map((x, i) => ({ x, gl: glyphAt(x, i, e.trad) })), ...extra.map((x) => ({ x, gl: glyphAt(x, 1, 'ᠠ' + x + 'ᠠ') }))]);
  return { type: 'build_word', cyrillic: e.cyrillic, trad: e.trad, tiles: order.map((o) => o.x), glyphs: order.map((o) => o.gl), ...(tip ? { tip } : {}), ...vflag(e) };
};
const write = (e) => ({ type: 'write_canvas', cyrillic: e.cyrillic, trad: e.trad, ...vflag(e) });
const typeC = (e, tip) => ({ type: 'type_cyrillic', trad: e.trad, answer: e.cyrillic, ...(e.galig ? { galig: e.galig } : {}), ...(tip ? { tip } : {}), ...vflag(e) });

// ---------- containers ----------
const UNITS = [];
let unitNo = 0;
const LEVELS = { 1: 'Хялбар', 2: 'Дунд', 3: 'Хэцүү' };
const quizBank = { 1: [], 2: [], 3: [] }; // verified quiz-safe questions per level for exams
function unit(level, title, subtitle, lessonsSpec, quizQs) {
  unitNo++; const id = 'u' + unitNo;
  const lessons = lessonsSpec.map((l, i) => ({ id: `${id}l${i + 1}`, title: l.title, exercises: l.ex }));
  for (const l of lessons) for (const e of l.exercises) e.type || console.warn('bad ex', l.id);
  const safe = quizQs.filter((q) => q.v !== false);
  if (safe.length < 10) throw new Error(`${id} ${title}: only ${safe.length} verified quiz questions`);
  const qs = pickVaried(safe, 10);
  quizBank[level].push(...safe.filter((q) => !qs.includes(q)).map((q) => ({ ...q, _u: id })));
  lessons.push({ id: `${id}q`, title: 'Шалгах цэг', kind: 'quiz', pass: 0.8, exercises: qs });
  UNITS.push({ id, level, title, subtitle, lessons });
}
/** take n with as many different types as possible, then shuffle */
function pickVaried(qs, n) {
  const byType = new Map(); for (const q of shuffle(qs)) { const k = q.type + (q.q ?? ''); byType.set(k, [...(byType.get(k) ?? []), q]); }
  const out = []; const lists = [...byType.values()];
  while (out.length < n && lists.some((l) => l.length)) for (const l of lists) { if (l.length && out.length < n) out.push(l.shift()); }
  return shuffle(out);
}
function exam(level, title) {
  const bank = quizBank[level]; const units = uniq(bank.map((q) => q._u));
  let qs = []; for (const u of units) qs.push(...sample(bank.filter((q) => q._u === u), Math.ceil(20 / units.length)));
  qs = shuffle(qs).slice(0, 20).map(({ _u, ...q }) => q);
  UNITS.push({ id: 'x' + level, level, kind: 'exam', title, subtitle: '20 асуулт · сонголтоор цагтай', lessons: [{ id: `x${level}e`, title: 'Түвшний шалгалт', kind: 'exam', pass: 0.8, timer: 600, exercises: qs }] });
}

// =====================================================================
// LEVEL 1 · Хялбар
// =====================================================================
const vE = VOW.map(([c, t, g]) => ({ cyrillic: c, trad: card(c), galig: g, v: true }));
const VQ = 'Энэ ямар эгшиг вэ?';
unit(1, 'Эгшиг', 'Долоон эгшиг үсэг', [
  { title: 'А, Э, И', ex: [
    intro(vE[0], 'Энэ бол «а». Монгол бичиг дээрээс доош, баганаар бичигдэнэ.'),
    intro(vE[1], '«Э» нь «а»-тай төстэй ч титэм буюу дээд талын шүдгүй.'),
    intro(vE[2], '«И» нь нэг шүд, доошоо урт сүүлтэй.'),
    ...vE.slice(0, 3).map((e) => pickC(e, vE, VQ)), ...vE.slice(0, 3).map((e) => pickS(e, vE)), match(vE.slice(0, 3)), write(vE[0])] },
  { title: 'О, У, Ө, Ү', ex: [
    intro(vE[3], '«О», «У» хоёр яг адилхан бичигддэг. Аль нь болохыг үгээр нь ялгана.'),
    intro(vE[5], '«Ө», «Ү» хоёр ч адилхан. Тэд «о, у»-гаас нэмэлт шүдээрээ ялгардаг.'),
    pickC(vE[3], vE, VQ), pickC(vE[5], vE, VQ), pickC(vE[4], vE, VQ), pickC(vE[6], vE, VQ), pickS(vE[3], vE), pickS(vE[5], vE), match([vE[0], vE[3], vE[5], vE[2]]), write(vE[3])] },
  { title: 'Долоон эгшиг', ex: [
    match([vE[0], vE[1], vE[2], vE[3]]), match([vE[1], vE[2], vE[5], vE[0]]), ...shuffle(vE).slice(0, 4).map((e) => pickC(e, vE, VQ)), ...shuffle(vE).slice(0, 3).map((e) => pickS(e, vE)), write(vE[1])] },
], [...vE.map((e) => pickC(e, vE, VQ)), ...vE.map((e) => pickS(e, vE))]);

const POSN = [['эхэнд', 'init'], ['дунд', 'med'], ['адагт', 'fin']];
const fl = (f) => f.label ?? f.c;
const formsOf = (f) => POSN.flatMap(([name, k]) => (k === 'med' ? f.med.map((m) => [name, m]) : f[k] ? [[name, f[k]]] : []));
function posLesson(cs) {
  const fs = cs.map(([c, g]) => FORMS.find((f) => f.c === c && (!g || f.g === g)));
  const ex = [];
  for (const f of fs) ex.push({ type: 'intro', trad: formsOf(f).map(([, t]) => t).join(' '), cyrillic: `${fl(f).toUpperCase()}: ${formsOf(f).map(([n]) => n).join(' · ')}`, tip: f.note ?? 'Нэг үсэг үгийн эхэнд, дунд, адагт өөр өөр хэлбэртэй. Зүүнээс баруун тийш харна уу.' });
  for (const f of fs) if (f.pair) ex.push({ type: 'intro', trad: f.pair.map(([t]) => t).join(' '), cyrillic: f.pair.map(([, c]) => c).join(' · '), tip: f.note });
  for (const f of fs) for (const [name, t] of shuffle(formsOf(f)).slice(0, 2)) ex.push({ type: 'pick_cyrillic', prompt: t, answer: name, options: POSN.map((p) => p[0]), q: `«${fl(f)}» үсэг үгийн аль хэсэгт байна вэ?`, ...(f.note ? { tip: f.note } : {}) });
  ex.push(...fs.slice(0, 2).map((f) => ({ type: 'match_pairs', pairs: uniqBy(formsOf(f), 0).map(([n, t]) => [t, n]) })));
  return ex.slice(0, 12);
}
const uniqBy = (a, k) => { const seen = new Set(); return a.filter((x) => (seen.has(x[k]) ? false : (seen.add(x[k]), true))); };
const posQs = FORMS.flatMap((f) => formsOf(f).map(([name, t]) => ({ type: 'pick_cyrillic', prompt: t, answer: name, options: POSN.map((p) => p[0]), q: `«${fl(f)}» үсэг үгийн аль хэсэгт байна вэ?` })));
unit(1, 'Байрлалын хэлбэр', 'Эхэнд, дунд, адагт', [
  { title: 'А, Э, И', ex: posLesson([['а'], ['э'], ['и']]) },
  { title: 'О, Ө, Н', ex: posLesson([['о'], ['ө'], ['н']]) },
  { title: 'Х, Г', ex: posLesson([['х', 'q'], ['х', 'k'], ['г', 'γ'], ['г', 'g']]) },
  { title: 'Д, Т, Нг', ex: posLesson([['д'], ['т'], ['нг']]) },
  { title: 'Б, М, Л', ex: posLesson([['б'], ['м'], ['л']]) },
], posQs);

const cE = CONS.map((g) => g.map(([c, t, gl]) => ({ cyrillic: c, trad: card(c, gl), galig: gl, v: true })));
const allC = cE.flat();
const CQ = 'Энэ ямар гийгүүлэгч вэ?';
const frontC = (g, vg) => (/[eöü]/.test(vg) ? ({ q: 'k', 'γ': 'g' }[g] ?? g) : g);
const syl = (ce, ve) => { const g = frontC(ce.galig, ve.galig) + ve.galig; return { cyrillic: ce.cyrillic + ve.cyrillic, trad: galigToScript(g), galig: g, v: true }; };
const CONS_TIPS = [
  ['«Н» эгшгийн өмнө цэгтэй бичигддэг.', '«Х»-ийг «а, о, у»-тай үгэнд ийм хэлбэрээр бичнэ.'],
  ['«Т», «Д» хоёр үгийн эхэнд адилхан харагддаг.', '«Р» нь богино дэгээтэй.'],
  ['«Ч», «Ц» хоёр нэг үсгээр бичигддэг. «Ж», «З» ч мөн адил.', '«Нг» үгийн дунд, төгсгөлд л гардаг: монгол.'],
];
function consLesson(gi) {
  const g = cE[gi]; const sy = [syl(g[0], vE[0]), syl(g[1], vE[3]), syl(g[2], vE[0]), syl(g[4] ?? g[0], vE[2])].filter((s) => s.cyrillic !== 'нгa');
  return [intro(g[0], CONS_TIPS[gi][0]), intro(g[2], CONS_TIPS[gi][1]),
    ...g.slice(0, 3).map((e) => pickC(e, allC, CQ)), ...g.slice(3).map((e) => pickS(e, allC)), match(g.slice(0, 4)),
    ...(gi === 2 ? [] : sy.slice(0, 2).map((s) => pickC(s, sy, 'Энэ үеийг юу гэж унших вэ?'))), write(g[0])].slice(0, 12);
}
unit(1, 'Гийгүүлэгч', 'Үгийг бүтээгч үсгүүд', [
  { title: 'Н, Б, Х, Г, М', ex: consLesson(0) }, { title: 'Л, С, Т, Д, Р', ex: consLesson(1) }, { title: 'Ч, Ж, Й, Нг, Ш', ex: consLesson(2) },
], [...allC.map((e) => pickC(e, allC, CQ)), ...allC.map((e) => pickS(e, allC))]);

const SYL = [];
for (const ce of [...cE[0], ...cE[1].filter((c) => c.cyrillic !== 'д')]) for (const ve of [vE[0], vE[1], vE[2], vE[3]]) SYL.push(syl(ce, ve));
const SQ = 'Энэ үеийг юу гэж унших вэ?';
const sylLesson = (set, firstWords) => [
  intro(set[0], 'Гийгүүлэгч + эгшиг = үе. Үсгүүд дээрээс доош нийлж бичигдэнэ.'),
  ...set.slice(0, 4).map((s) => pickC(s, SYL, SQ)), ...set.slice(4, 6).map((s) => pickS(s, SYL)),
  match(set.slice(0, 4)), ...firstWords.filter(buildable).slice(0, 2).map((w) => build(w, 'Эхний үсгээс эхлээд дээрээс доош үсэг бүрийг сонго.'))];
const fw = ['ус', 'ам', 'нар', 'гал', 'ном', 'мод', 'гэр', 'аав', 'ээж', 'ах', 'од', 'үс', 'гар', 'хөл', 'нүд', 'сар', 'хот', 'уул', 'морь', 'хүн', 'ус', 'тал'].map(W).filter((e) => e.v);
const firstWords = uniq(fw);
unit(1, 'Үе холбох', 'Үсгийг нийлүүлж үе бүтээх', [
  { title: 'На, Ба, Ма', ex: sylLesson(SYL.filter((s) => /^[нбм]/.test(s.cyrillic)), firstWords.slice(0, 4)) },
  { title: 'Ха, Га, Ла', ex: sylLesson(SYL.filter((s) => /^[хгл]/.test(s.cyrillic)), firstWords.slice(4, 8)) },
  { title: 'Са, Та, Ра', ex: sylLesson(SYL.filter((s) => /^[стр]/.test(s.cyrillic)), firstWords.slice(8, 12)) },
], [...SYL.map((s) => pickC(s, SYL, SQ)), ...SYL.slice(0, 12).map((s) => pickS(s, SYL))]);

const DIG = '᠐᠑᠒᠓᠔᠕᠖᠗᠘᠙';
const dE = [...DIG].map((d, i) => ({ cyrillic: String(i), trad: d, v: true }));
const NUMW = ['нэг', 'хоёр', 'гурав', 'дөрөв', 'тав', 'зургаа', 'долоо', 'найм', 'ес', 'арав'];
const nE = NUMW.map(W);
const DQ = 'Энэ ямар тоо вэ?';
const numToWord = (i) => ({ type: 'pick_cyrillic', prompt: dE[i + 1].trad, answer: NUMW[i], options: opts(NUMW[i], NUMW), q: 'Энэ тоог үгээр хэлбэл?' });
unit(1, 'Тоо', 'Цифр ᠐–᠙ ба тооны нэр', [
  { title: '᠐–᠔', ex: [{ type: 'intro', trad: DIG.slice(0, 5).split('').join(' '), cyrillic: '0 · 1 · 2 · 3 · 4', tip: 'Монгол цифр зүүнээс баруун тийш, нэг мөрөнд бичигдэнэ. Эхний тав нь энэ.' }, ...dE.slice(0, 5).map((e) => pickC(e, dE, DQ)), ...dE.slice(1, 4).map((e) => pickS(e, dE, 'Монгол цифрээр аль нь вэ?')), match(dE.slice(0, 4))] },
  { title: '᠕–᠙', ex: [{ type: 'intro', trad: DIG.slice(5).split('').join(' '), cyrillic: '5 · 6 · 7 · 8 · 9', tip: 'Үлдсэн тав нь энэ. ᠑᠐ гэвэл 10.' }, ...dE.slice(5).map((e) => pickC(e, dE, DQ)), ...dE.slice(6, 9).map((e) => pickS(e, dE, 'Монгол цифрээр аль нь вэ?')), match(dE.slice(5, 9))] },
  { title: 'Нэг, хоёр, гурав', ex: [intro(nE[0], 'Тооны нэрийг үгээр ч бичнэ: нэг = ᠑.'), ...nE.slice(0, 4).map((e) => pickC(e, nE)), ...nE.slice(4, 6).map((e) => pickS(e, nE)), numToWord(2), numToWord(6), match(nE.slice(0, 4)), write(nE[0])] },
], [...dE.map((e) => pickC(e, dE, DQ)), ...dE.slice(1).map((e) => pickS(e, dE, 'Монгол цифрээр аль нь вэ?')), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(numToWord), ...nE.filter((e) => e.v).map((e) => pickC(e, nE))]);

function wordLesson(ws, pool, opt = {}) {
  ws.forEach((w) => use(w, 'u' + (unitNo + 1)));
  const [a, b, c, d, e, f] = ws; const ex = [];
  ex.push(intro(a, opt.tip0 ?? `«${a.cyrillic}» — үсгийг дээрээс доош уншина.`));
  if (b) ex.push(intro(b, opt.tip1 ?? `«${b.cyrillic}» гэдгийг ингэж бичнэ.`));
  for (const w of [a, b, c].filter(Boolean)) ex.push(pickC(w, pool));
  for (const w of [d, e].filter(Boolean)) ex.push(pickS(w, pool));
  if (opt.galig) { const g = [c, f, a].find((w) => w && w.galig); if (g) ex.push(pickG(g, pool)); }
  ex.push(match(ws.slice(0, 4)));
  const bw = ws.find((w) => buildable(w) && w !== a); if (bw) ex.push(build(bw));
  if (f) ex.push(opt.typeLast ? typeC(f.v ? f : a) : pickC(f, pool));
  ex.push(write(ws.find((w) => w.v && [...w.trad].length <= 5) ?? a));
  return ex.slice(0, 12);
}
const fwPool = firstWords;
unit(1, 'Анхны үгс', 'Ус, ам, нар, гал, ном…', [
  { title: 'Ус, ам, нар', ex: wordLesson(firstWords.slice(0, 6), fwPool, { tip0: '«Ус» бичгээр «усу» гэж бичигдэнэ. Сүүлийн эгшиг уншигдахгүй.' }) },
  { title: 'Гал, ном, мод', ex: wordLesson(firstWords.slice(4, 10), fwPool) },
  { title: 'Аав, ээж, ах', ex: wordLesson(firstWords.slice(7, 13), fwPool) },
  { title: 'Гар, хөл, нүд', ex: wordLesson(firstWords.slice(12, 18), fwPool) },
], firstWords.flatMap((w) => [pickC(w, fwPool), pickS(w, fwPool), typeC(w)]));
exam(1, 'Хялбар түвшний шалгалт');

// =====================================================================
// LEVEL 2 · Дунд
// =====================================================================
function themeUnit(title, subtitle, words, lessonTitles, level = 2) {
  const ws = uniq(words).filter((c) => c && isWord(c)).map(W);
  ws.sort((x, y) => (y.v - x.v)); // verified first so every lesson leads with real spellings
  const ver = ws.filter((w) => w.v);
  const n = lessonTitles.length; const per = Math.max(6, Math.ceil(ws.length / n));
  const groups = lessonTitles.map((_, i) => { const g = ws.slice(i * per, i * per + per); return g.length >= 4 ? g : [...g, ...ver.slice(0, 6 - g.length)]; });
  // interleave verified/unverified inside a group: verified first already
  const cap = (x) => x[0].toUpperCase() + x.slice(1);
  const lessons = lessonTitles.map((t, i) => ({ title: groups[i].slice(0, 3).map((w) => cap(w.cyrillic)).join(', '), ex: wordLesson(shuffleKeepFirst(groups[i]), ws, { galig: true, typeLast: i === n - 1 }) }));
  const qs = ver.flatMap((w) => [pickC(w, ver), pickS(w, ver), ...(w.galig ? [pickG(w, ver), pickFromGalig(w, ver)] : []), typeC(w)]);
  unit(level, title, subtitle, lessons, qs);
}
const shuffleKeepFirst = (g) => { const v = g.filter((w) => w.v), u = g.filter((w) => !w.v); return [...v.slice(0, 2), ...shuffle([...v.slice(2), ...u])]; };
themeUnit('Гэр бүл · хүмүүс', 'Аав, ээж, ах, эгч, найз', [...themeWords('01'), ...lexUnit('people')], ['Аав, ээж', 'Ах, эгч, дүү', 'Найз, багш', 'Хүмүүс']);
themeUnit('Бие · эрүүл мэнд', 'Толгой, нүд, гар, хөл', [...themeWords('02'), ...lexUnit('body')], ['Толгой, нүүр', 'Гар, хөл', 'Эрүүл бие']);
themeUnit('Өнгө · хэлбэр', 'Улаан, цагаан, хөх, том', [...themeWords('05'), ...lexUnit('color')], ['Өнгө', 'Хэмжээ', 'Хэлбэр']);
themeUnit('Байгаль', 'Нар, од, уул, гол', [...themeWords('06'), ...lexUnit('nature')], ['Тэнгэр', 'Газар, ус', 'Цаг агаар', 'Ургамал']);
themeUnit('Амьтан', 'Таван хошуу мал ба зэрлэг амьтан', [...themeWords('07'), ...lexUnit('animal')], ['Таван хошуу мал', 'Гэрийн амьтан', 'Зэрлэг амьтан']);
themeUnit('Гэр · хоол', 'Ном, дэвтэр, хоол, сүү', [...themeWords('09'), ...themeWords('08')], ['Хоол хүнс', 'Гэрийн эд зүйл', 'Хувцас', 'Сургуулийн хэрэгсэл']);
themeUnit('Сургууль', 'Хичээл, шалгалт, үсэг, үг', [...themeWords('10'), ...lexUnit('school'), ...lexUnit('subject')], ['Анги, хичээл', 'Үсэг, үг', 'Шалгалт', 'Хичээлүүд']);
themeUnit('Цаг хугацаа', 'Өдөр, шөнө, хавар, зун', [...themeWords('04'), ...lexUnit('time')], ['Өдөр, шөнө', 'Улирал', 'Өчигдөр, маргааш']);

// vowel harmony
const backG = (g) => /[aou]/.test(g.replace(/-.*/, '')) || /[qγ]/.test(g.replace(/-.*/, ''));
const isBack = (c) => /[аоуяёю]/.test(c), isFront = (c) => /[эөүе]/.test(c);
const harmPool = [...LEX.values()].filter((e) => e.galig && !/-/.test(e.galig) && isWord(e.cyrillic) && isBack(e.cyrillic) !== isFront(e.cyrillic) && e.cyrillic.length <= 7);
const HQ = 'Энэ эр үг үү, эм үг үү?';
const harmQ = (e) => ({ type: 'pick_cyrillic', prompt: e.trad, answer: isBack(e.cyrillic) ? 'эр үг' : 'эм үг', options: ['эр үг', 'эм үг'], q: HQ, tip: isBack(e.cyrillic) ? `«${e.cyrillic}»-д а, о, у эгшиг байгаа тул эр үг.` : `«${e.cyrillic}»-д э, ө, ү эгшиг байгаа тул эм үг.` });
const ER = shuffle(harmPool.filter((e) => isBack(e.cyrillic))), EM = shuffle(harmPool.filter((e) => isFront(e.cyrillic)));
const harmLesson = (k) => [
  intro(ER[k], k === 0 ? 'А, О, У эгшигтэй үгийг эр үг гэнэ.' : 'Эр үгэнд «х, г» нь ийм хэлбэртэй: хоёр шүдтэй.'),
  intro(EM[k], k === 0 ? 'Э, Ө, Ү эгшигтэй үгийг эм үг гэнэ. «И» хоёуланд нь орно.' : 'Эм үгэнд «х, г» нь өөр хэлбэртэй бичигдэнэ.'),
  ...shuffle([...ER.slice(2 + k * 4, 6 + k * 4), ...EM.slice(2 + k * 4, 6 + k * 4)]).map(harmQ), pickC(ER[k + 6], harmPool),
].slice(0, 11);
unit(2, 'Эр үг, эм үг', 'Эгшиг зохицох ёс', [
  { title: 'А, О, У ба Э, Ө, Ү', ex: harmLesson(0) }, { title: 'Х, Г-ийн хоёр хэлбэр', ex: harmLesson(1) }, { title: 'Ялгаж сурах', ex: harmLesson(2) },
], [...ER.slice(14, 24), ...EM.slice(14, 24)].map(harmQ));

// case suffixes (separate with NNBSP)
const CASES = [
  { name: 'Харьяалахын тийн ялгал', cyr: '-ын/-ийн', sufs: ['yin', 'un', 'ün', 'u', 'ü'], tip: 'Эгшгээр төгссөн үгэнд -yin, «н»-ээр төгссөн үгэнд -u/-ü, бусад үед -un/-ün залгана.' },
  { name: 'Өгөх оршихын тийн ялгал', cyr: '-д/-т', sufs: ['du', 'dü', 'tu', 'tü'], tip: 'Эр үгэнд -du, эм үгэнд -dü залгана. Зарим гийгүүлэгчийн дараа -tu/-tü болно.' },
  { name: 'Заахын тийн ялгал', cyr: '-ыг/-ийг', sufs: ['i', 'yi'], tip: 'Гийгүүлэгчээр төгссөн үгэнд -i, эгшгээр төгссөн үгэнд -yi залгана.' },
  { name: 'Үйлдэхийн тийн ялгал', cyr: '-аар/-ээр', sufs: ['iyar', 'iyer', 'bar', 'ber'], tip: 'Гийгүүлэгчийн дараа -iyar/-iyer, эгшгийн дараа -bar/-ber залгана.' },
  { name: 'Гарахын тийн ялгал', cyr: '-аас/-ээс', sufs: ['ača', 'eče'], tip: 'Эр үгэнд -ača, эм үгэнд -eče залгана.' },
];
const ALLSUF = CASES.flatMap((c) => c.sufs);
const sufScript = (s) => galigToScript('x-' + s).split(NNBSP)[1];
const suffixed = [...LEX.values()].filter((e) => /-/.test(e.galig) && e.trad.includes(NNBSP) && isWord(e.cyrillic))
  .map((e) => { const [stem, ...rest] = e.galig.split('-'); const suf = rest.join('-'); const ci = CASES.findIndex((c) => c.sufs.includes(suf)); return ci < 0 ? null : { e, stem, suf, ci, stemTrad: e.trad.split(NNBSP)[0], sufTrad: e.trad.split(NNBSP).slice(1).join(NNBSP) }; })
  .filter(Boolean);
const sufChoice = (x) => ({ type: 'suffix_choice', word: x.e.cyrillic, stemTrad: x.stemTrad, answer: x.sufTrad, options: opts(x.sufTrad, uniq([...CASES[x.ci].sufs, ...sample(ALLSUF, 3)].map(sufScript))), tip: CASES[x.ci].tip });
// rule-made examples for lessons only (v:false)
const genSuf = (cyrForm, stemCyr, suf) => { const st = W(stemCyr); if (!st.galig) return null; const g = st.galig + '-' + suf; const e = { cyrillic: cyrForm, trad: galigToScript(g), galig: g, v: false, src: 'converter' }; UNVER.set(cyrForm, e); return e; };
const caseIntro = (ci, ex) => ({ type: 'intro', trad: ex.trad, cyrillic: ex.cyrillic, galig: ex.galig, tip: `${CASES[ci].name} (${CASES[ci].cyr}). Нөхцөлийг үгээс нарийн зайгаар (NNBSP) тусад нь бичнэ. ${CASES[ci].tip}`, ...vflag(ex) });
function caseLesson(cis, extra) {
  const ex = [];
  for (const ci of cis) { const s = suffixed.find((x) => x.ci === ci); if (s) ex.push(caseIntro(ci, s.e)); }
  const pool = suffixed.filter((x) => cis.includes(x.ci));
  ex.push(...sample(pool, 6).map(sufChoice));
  ex.push(...sample(pool, 2).map((x) => pickS(x.e, suffixed.map((y) => y.e))));
  ex.push(...extra.filter(Boolean).map((e) => pickC(e, [...extra.filter(Boolean), ...suffixed.map((y) => y.e)])));
  return ex.slice(0, 12);
}
unit(2, 'Нөхцөл залгах', '-ын, -д, -ыг, -аар, -аас', [
  { title: '-ын / -ийн', ex: caseLesson([0], [genSuf('гэрийн', 'гэр', 'ün'), genSuf('уулын', 'уул', 'yin')]) },
  { title: '-д / -т', ex: caseLesson([1], [genSuf('гэрт', 'гэр', 'tü'), genSuf('уулд', 'уул', 'du')]) },
  { title: '-ыг, -аар, -аас', ex: caseLesson([2, 3, 4], [genSuf('номыг', 'ном', 'i'), genSuf('ээжээс', 'ээж', 'eče')]) },
], [...suffixed.map(sufChoice), ...suffixed.map((x) => pickS(x.e, suffixed.map((y) => y.e), 'Нөхцөлтэй үгийг ол.'))]);
exam(2, 'Дунд түвшний шалгалт');

// =====================================================================
// LEVEL 3 · Хэцүү
// =====================================================================
themeUnit('Үйл үг', 'Явах, ирэх, бичих, унших', [...themeWords('12'), ...themeWords('13'), ...themeWords('14'), ...lexUnit('verb')].slice(0, 30), ['Явах, ирэх', 'Бичих, унших', 'Өгөх, авах', 'Тоглох, туслах'], 3);

const TENSE = [
  { key: 'даг', lab: 'байнга (-даг)', re: /(daγ|deg|deγ|dag)$/, tip: '-даг/-дэг: байнга, ердийн үйл. Галигаар -daγ/-deg.' },
  { key: 'сан', lab: 'өнгөрсөн (-сан)', re: /(γsan|gsen|γsen)$/, tip: '-сан/-сэн: болж өнгөрсөн үйл. Галигаар -γsan/-gsen.' },
  { key: 'на', lab: 'одоо/ирээдүй (-на)', re: /n-[ae]$/, tip: '-на/-нэ: одоо эсвэл удахгүй болох үйл. Галигаар -n-a/-n-e.' },
  { key: 'ж', lab: 'холбох (-ж/-ч)', re: /(ǰu|ǰü|ču|čü)$/, tip: '-ж/-ч: үйлийг дараагийнхтай холбоно. Галигаар -ǰu/-ču.' },
];
const TL = TENSE.map((t) => t.lab);
const verbForms = [...LEX.values()].filter((e) => e.galig && isWord(e.cyrillic)).map((e) => ({ e, t: TENSE.findIndex((t) => t.re.test(e.galig)) })).filter((x) => x.t >= 0 && !['өв', 'эрдэнэ'].includes(x.e.cyrillic));
const vfE = verbForms.map((x) => x.e);
const tenseQ = (x) => ({ type: 'pick_cyrillic', prompt: x.e.trad, answer: TL[x.t], options: TL, q: `«${x.e.cyrillic}» ямар хэлбэр вэ?`, tip: TENSE[x.t].tip });
const pastV = [['бичив', 'bičibe'], ['ирэв', 'irebe'], ['сурав', 'suruba'], ['явав', 'yabuba']].map(([c, g]) => { const e = { cyrillic: c, trad: galigToScript(g), galig: g, v: false, src: 'converter' }; UNVER.set(c, e); return e; });
const tenseLesson = (ts, extra = []) => {
  const xs = verbForms.filter((x) => ts.includes(x.t));
  return [...ts.map((t) => { const x = xs.find((y) => y.t === t); return intro(x.e, TENSE[t].tip); }), ...sample(xs, 4).map(tenseQ), ...sample(xs, 2).map((x) => pickC(x.e, vfE)), ...sample(xs, 2).map((x) => pickS(x.e, vfE)), ...extra].slice(0, 12);
};
unit(3, 'Цаг ба хэлбэр', '-даг, -сан, -на, -ж, -в', [
  { title: '-даг / -дэг', ex: tenseLesson([0], [typeC(verbForms.find((x) => x.t === 0).e)]) },
  { title: '-сан ба -на', ex: tenseLesson([1, 2]) },
  { title: '-ж ба -в', ex: tenseLesson([3], [intro(pastV[0], '-в: саяхан болж өнгөрсөн үйл. Галигаар -ba/-be.'), pickC(pastV[1], pastV)]) },
], [...verbForms.map(tenseQ), ...verbForms.map((x) => pickC(x.e, vfE)), ...verbForms.map((x) => typeC(x.e))]);
verbForms.forEach((x) => use(x.e, UNITS[UNITS.length - 1].id));

themeUnit('Төлөөний үг · тэмдэг нэр', 'Би, чи, тэр · сайн, шинэ, хурдан', [...themeWords('16'), ...lexUnit('pron'), ...themeWords('15'), ...lexUnit('adj')], ['Би, чи, та', 'Хэн, юу, хаана', 'Сайн, муу', 'Халуун, хүйтэн'], 3);

// sentences from verified passages
const passRows = parseCSV(fs.readFileSync(path.join(SHARED, 'passages.csv'), 'utf8'));
const SENT = [];
for (const p of passRows) {
  const cs = p.cyrillic.split(/(?<=[.!?])\s+/), ts = p.trad.split('᠃').map((s) => s.trim()).filter(Boolean);
  if (cs.length !== ts.length) continue;
  cs.forEach((c, i) => {
    const cw = c.replace(/[.,!?]/g, '').split(/\s+/).filter(Boolean); const tw = ts[i].replace(/᠂/g, '').split(/[ \t\n]+/).filter(Boolean);
    if (cw.length !== tw.length || cw.length < 3 || cw.length > 6) return;
    SENT.push({ cyrillic: c.trim(), tokens: tw, words: cw, pid: p.id });
  });
}
const orderQ = (s) => ({ type: 'order_sentence', cyrillic: s.cyrillic, tokens: s.tokens, tip: 'Монгол бичигт багана зүүнээс баруун тийш явна. Эхний үг хамгийн зүүн талд.' });
const sentWordQ = (s) => { const i = Math.floor(rnd() * s.words.length); const e = W(s.words[i]); return e.v ? typeC(e) : null; };
const sents = shuffle(SENT);
unit(3, 'Өгүүлбэр бүтээх', 'Үгийг зөв дараалалд', [
  { title: 'Богино өгүүлбэр', ex: [{ type: 'intro', trad: sents[0].tokens.join(' '), cyrillic: sents[0].cyrillic, tip: 'Өгүүлбэр дээрээс доош, багана баганаар бичигдэж, зүүнээс баруун тийш уншигдана.' }, ...sents.slice(1, 12).filter((s) => s.words.length <= 4).slice(0, 4).map(orderQ), ...sents.slice(1, 40).map(sentWordQ).filter(Boolean).slice(0, 6)] },
  { title: 'Нөхцөлтэй өгүүлбэр', ex: [...sents.slice(6, 24).filter((s) => s.tokens.some((t) => t.includes(NNBSP))).slice(0, 5).map(orderQ), ...sents.slice(16, 44).map(sentWordQ).filter(Boolean).slice(0, 5)] },
  { title: 'Урт өгүүлбэр', ex: [...sents.filter((s) => s.words.length >= 5).slice(0, 6).map(orderQ), ...sents.slice(30, 50).map(sentWordQ).filter(Boolean).slice(0, 4)] },
], [...sents.slice(12).map(orderQ), ...sents.slice(0, 30).map(sentWordQ).filter(Boolean)]);

// old (written) -> modern reading
const NAIVE = [['ng', 'нг'], ['a', 'а'], ['e', 'э'], ['i', 'и'], ['o', 'о'], ['u', 'у'], ['ö', 'ө'], ['ü', 'ү'], ['n', 'н'], ['b', 'б'], ['q', 'х'], ['k', 'х'], ['γ', 'г'], ['g', 'г'], ['m', 'м'], ['l', 'л'], ['s', 'с'], ['t', 'т'], ['d', 'д'], ['č', 'ч'], ['ǰ', 'ж'], ['y', 'й'], ['r', 'р'], ['w', 'в'], ['-', '']];
const naive = (g) => { let o = ''; for (let i = 0; i < g.length;) { const m = NAIVE.find(([k]) => g.startsWith(k, i)); if (m) { o += m[1]; i += m[0].length; } else { o += g[i]; i++; } } return o; };
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const oldTip = (g, m) => {
  const st = g.split('-')[0];
  if (FLEETING_N[st] || (/n$/.test(st) && !/н$/.test(m))) return `Үгийн төгсгөлийн -n өнөө үед дуудагдахгүй: ${st} → ${m}.`;
  if (/[aeiouöü][γg][aeiouöü]/.test(st)) return `Хоёр эгшгийн дундах γ/g уншихад гээгдэж, урт эгшиг болдог: ${st} → ${m}.`;
  if (/[aeiouöü]$/.test(st) && !/[аэиоуөүяеё]$/.test(m)) return `Бичгийн төгсгөлийн эгшиг уншихад гээгддэг: ${st} → ${m}.`;
  return `Бичиг хуучин дуудлагыг хадгалсан. Галиг: ${g}, өнөөдөр «${m}» гэж уншина.`;
};
const OLD = [...LEX.values()].filter((e) => e.galig && isWord(e.cyrillic) && !/-/.test(e.galig) && naive(e.galig) !== e.cyrillic && lev(naive(e.galig), e.cyrillic) >= 2);
const fleet = Object.entries(FLEETING_N).map(([g, m]) => (LEX.has(m) ? null : GAL.has(m) ? GAL.get(m) : (() => { const e = { cyrillic: m, trad: galigToScript(g), galig: g, v: false, src: 'converter' }; if (!LEX.has(m)) UNVER.set(m, e); return e; })())).filter(Boolean);
const oldQ = (e) => ({ type: 'old_to_modern', trad: e.trad, galig: e.galig, answer: e.cyrillic, options: opts(e.cyrillic, [naive(e.galig), ...sample(OLD.map((o) => o.cyrillic), 4)].filter((x) => x !== e.cyrillic)), tip: oldTip(e.galig, e.cyrillic), ...vflag(e) });
const oldS = shuffle(OLD);
const sunIntro = fleet.find((e) => e.cyrillic === 'сүү');
unit(3, 'Хуучин ба орчин уншлага', 'сүн → сүү, усу → ус', [
  { title: 'Төгсгөлийн -н', ex: [sunIntro ? { ...intro(sunIntro, 'Хуучин бичгээр «sün» гэж бичдэг ч өнөөдөр «сүү» гэж уншдаг. Төгсгөлийн -н гээгддэг.') } : intro(oldS[0], oldTip(oldS[0].galig, oldS[0].cyrillic)), ...fleet.slice(0, 3).map(oldQ), ...oldS.filter((e) => /n$/.test(e.galig)).slice(0, 6).map(oldQ)] },
  { title: 'Урт эгшиг', ex: [intro(oldS.find((e) => /[aeiou]γ[aeiou]/.test(e.galig)) ?? oldS[1], 'Хоёр эгшгийн дундах γ гээгдэж урт эгшиг болдог: naγadum → наадам.'), ...oldS.filter((e) => /[aeiouöü][γg][aeiouöü]/.test(e.galig)).slice(0, 8).map(oldQ)] },
  { title: 'Холимог', ex: [...oldS.slice(10, 20).map(oldQ)] },
], OLD.map(oldQ));

// spot the misspelling
const spotPool = [...LEX.values()].filter((e) => isWord(e.cyrillic) && /^[ᠠ-ᢪ]+$/.test(e.trad) && [...e.trad].length >= 4 && [...e.trad].length <= 8);
const SWAP = { 'ᠪ': 'ᠮ', 'ᠮ': 'ᠪ', 'ᠯ': 'ᠷ', 'ᠷ': 'ᠯ', 'ᠰ': 'ᠲ', 'ᠲ': 'ᠰ', 'ᠨ': 'ᠯ', 'ᠳ': 'ᠰ', 'ᠴ': 'ᠵ', 'ᠵ': 'ᠴ', 'ᠭ': 'ᠪ', 'ᠬ': 'ᠮ', 'ᢉ': 'ᠪ', 'ᢈ': 'ᠮ' };
/** a clearly visible misspelling: drop or swap one consonant (tooth letters are too subtle on screen) */
const mutate = (t) => {
  const a = [...t]; const idx = a.map((c, k) => (k > 0 && SWAP[c] ? k : -1)).filter((k) => k > 0);
  if (!idx.length) { a.splice(1, 1); return a.join(''); }
  const i = idx[Math.floor(rnd() * idx.length)];
  if (rnd() < 0.5 && a.length > 4) a.splice(i, 1); else a[i] = SWAP[a[i]];
  return a.join('');
};
const spotQ = () => {
  const ws = sample(spotPool, 4); const wrong = Math.floor(rnd() * 4); let bad = mutate(ws[wrong].trad);
  for (let k = 0; k < 5 && (bad === ws[wrong].trad || [...LEX.values()].some((e) => e.trad === bad)); k++) bad = mutate(ws[wrong].trad);
  return { type: 'spot_error', items: ws.map((w, i) => ({ cyrillic: w.cyrillic, trad: i === wrong ? bad : w.trad })), wrong, correct: ws[wrong].trad, tip: `«${ws[wrong].cyrillic}» гэдгийн зөв бичлэгтэй харьцуулаад үсэг бүрийг дээрээс доош шалга.` };
};
unit(3, 'Алдааг ол', 'Буруу бичсэн үгийг олох', [
  { title: 'Дутуу үсэг', ex: [{ type: 'intro', trad: spotPool[0].trad, cyrillic: spotPool[0].cyrillic, galig: spotPool[0].galig, tip: 'Үгийг дээрээс доош үсэг үсгээр нь шалга. Нэг үсэг дутуу эсвэл солигдсон байхад л өөр үг болно.' }, ...Array.from({ length: 8 }, spotQ)] },
  { title: 'Солигдсон үсэг', ex: Array.from({ length: 9 }, spotQ) },
  { title: 'Хурдан шалгалт', ex: Array.from({ length: 10 }, spotQ) },
], Array.from({ length: 24 }, spotQ));

// hand-written pages
const pLesson = (pid, title) => {
  const ss = SENT.filter((s) => s.pid === pid); const p = passRows.find((r) => r.id === pid);
  const ws = uniq(p.cyrillic.toLowerCase().replace(/[.,!?]/g, '').split(/\s+/)).map(W).filter((e) => e.v && isWord(e.cyrillic));
  return { title, ex: [...sample(ws, 3).map((e) => typeC(e)), ...sample(ws, 2).map((e) => pickC(e, ws)), ...ss.slice(0, 3).map(orderQ), ...sample(ws, 1).map(write), { type: 'write_page', passageId: pid }] };
};
const pageQs = passRows.flatMap((p) => uniq(p.cyrillic.toLowerCase().replace(/[.,!?]/g, '').split(/\s+/)).map(W).filter((e) => e.v)).slice(0, 40);
unit(3, 'Хуудсаар бичих', 'Цаасан дээр бичээд уншуул', [
  pLesson('P02', 'Манай сургууль'), pLesson('P03', 'Миний гэр бүл'), pLesson('P05', 'Дөрвөн улирал'), { title: 'Монгол бичиг', ex: [...pLesson('DEMO', '').ex] },
], [...pageQs.map((e) => typeC(e)), ...pageQs.map((e) => pickC(e, pageQs))]);
exam(3, 'Хэцүү түвшний шалгалт');

// ---------- write ----------
const before = fs.existsSync(path.join(OUT, 'units.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'units.json'), 'utf8')) : [];
fs.writeFileSync(path.join(OUT, 'units.json'), JSON.stringify(UNITS, null, 1));
// unverified list
const unv = [...UNVER.values()].filter((e) => !GAL.has(e.cyrillic) && !LEX.has(e.cyrillic));
const usedTrad = JSON.stringify(UNITS);
const unvUsed = unv.filter((e) => usedTrad.includes(e.trad));
fs.writeFileSync(path.join(OUT, 'UNVERIFIED.md'), `# Unverified words (converter drafts)

Generated by \`npm run content\`. These spellings are converter output (\`modernToGalig\` → \`galigToScript\`), shown in lessons with a "ноорог" chip and **kept out of every checkpoint quiz and level exam**.
Fill their галиг in \`shared/galig.csv\` (same columns as \`shared/galig_request.csv\`) and run \`npm run content:galig\` — they flip to verified automatically.

Count: ${unvUsed.length}

| cyrillic | galig (draft) | script (draft) |
|---|---|---|
${unvUsed.map((e) => `| ${e.cyrillic} | ${e.galig} | ${e.trad} |`).join('\n')}
`);
// curriculum outline
const typesOf = (l) => uniq(l.exercises.map((e) => e.type)).join(', ');
let md = `# ҮГЭ curriculum (generated)\n\nSource: \`app/scripts/gen-curriculum.mjs\` → \`units.json\`. Re-run with \`npm run content\`; after the user's галиг arrives: \`npm run content:galig\`.\n\nRamp inside every unit: recognise (intro) → choose (pick/match) → build (build_word/order) → produce (type/write). Each unit ends with a 10-question checkpoint (pass ≥ 80% unlocks the next unit); each level ends with a 20-question exam (optional 10-min timer). Quizzes use verified spellings only.\n`;
for (const lv of [1, 2, 3]) {
  md += `\n## Level ${lv} · ${LEVELS[lv]}\n`;
  for (const u of UNITS.filter((x) => x.level === lv)) {
    md += `\n### ${u.id} ${u.title} — ${u.subtitle}\n`;
    for (const l of u.lessons) md += `- ${l.id} ${l.kind === 'quiz' ? '**Checkpoint quiz**' : l.kind === 'exam' ? '**Level exam**' : l.title} (${l.exercises.length}: ${typesOf(l)})\n`;
  }
}
fs.writeFileSync(path.join(OUT, 'CURRICULUM.md'), md);
const nL = UNITS.flatMap((u) => u.lessons);
console.log(`галиг re-derived from script for ${galigFixed} user-respelled words`);
console.log(`units ${UNITS.length}, lessons ${nL.filter((l) => !l.kind).length}, quizzes ${nL.filter((l) => l.kind === 'quiz').length}, exams ${nL.filter((l) => l.kind === 'exam').length}, unverified in lessons ${unvUsed.length}, galig rows ${galigRows.length}`);
for (const lv of [1, 2, 3]) { const us = UNITS.filter((u) => u.level === lv); console.log(`  L${lv}: units ${us.length}, lessons ${us.flatMap((u) => u.lessons).filter((l) => !l.kind).length}`); }
const bad = nL.filter((l) => !l.kind && (l.exercises.length < 8 || l.exercises.length > 12)); if (bad.length) console.log('  lessons outside 8–12:', bad.map((l) => `${l.id}:${l.exercises.length}`).join(' '));
// change report for the galig import
const WFILE = path.join(OUT, 'words.json');
const prevWords = fs.existsSync(WFILE) ? JSON.parse(fs.readFileSync(WFILE, 'utf8')) : {};
for (const e of UNVER.values()) TOUCH.set(e.cyrillic, e);
const words = Object.fromEntries([...TOUCH.values()].sort((x, y) => x.cyrillic.localeCompare(y.cyrillic)).map((e) => [e.cyrillic, { trad: e.trad, galig: e.galig ?? '', v: e.v, src: e.src }]));
fs.writeFileSync(WFILE, JSON.stringify(words, null, 1));
if (args.includes('--report')) {
  const changes = Object.entries(words).filter(([c, n]) => prevWords[c] && (prevWords[c].trad !== n.trad || prevWords[c].v !== n.v));
  console.log(`\nгалиг import: ${galigRows.length} rows with галиг from ${GALIG_FILE}`);
  for (const r of galigRows) { const lx = LEX.get(r.cyrillic.toLowerCase()); const t = galigToScript(r.galig); if (lx && lx.trad.replace(/[\u180B-\u180F]/g, '') !== t.replace(/[\u180B-\u180F]/g, '')) console.log(`  note: differs from lexicon ${r.cyrillic}: lexicon ${lx.trad} (${lx.galig}) -> yours ${t} (${r.galig}); yours is used`); }
  console.log(`  ${changes.length} lesson words changed:`);
  for (const [c, n] of changes) console.log(`   ${c}: ${prevWords[c].trad}${prevWords[c].v ? '' : ' (ноорог)'} -> ${n.trad}${n.v ? ' verified' : ''}`);
  console.log(`  still unverified: ${unvUsed.length} (see src/content/UNVERIFIED.md)`);
}
