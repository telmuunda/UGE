// ҮГЭ orthography rules: classical галиг (as read from the script) -> modern Khalkha Cyrillic, and back.
// Rules are numbered R1..R16; converter/RULES.md explains each one. Output of rules = draft ("ноорог");
// the Converter always tries the lexicon first.

const VOW = 'aeiouöü';
const isV = (c: string | undefined) => !!c && VOW.includes(c);
type Harm = 'a' | 'o' | 'e' | 'ö';

/** R1 vowel class of a word: back (a/o/u) or front; the first-syllable vowel decides the harmony vowel. */
function harmony(s: string): Harm {
  const back = /[aou]/.test(s);
  const m = s.match(/[aeiouöü]/g) ?? [];
  const first = m.find((v) => v !== 'i') ?? (back ? 'a' : 'e');
  if (back) return first === 'o' ? 'o' : 'a';
  return first === 'ö' ? 'ö' : 'e';
}
const SHORT: Record<Harm, string> = { a: 'а', o: 'о', e: 'э', ö: 'ө' };
const LONG: Record<Harm, string> = { a: 'аа', o: 'оо', e: 'ээ', ö: 'өө' };

// suffix (case) forms read after NNBSP; R12–R16
const GEN = new Set(['yin', 'un', 'ün', 'u', 'ü', 'nu', 'nü']);
const ACC = new Set(['i', 'yi']);
const DAT = new Set(['du', 'dü', 'tu', 'tü', 'dur', 'dür', 'tur', 'tür']);
const INS = new Set(['iyer', 'iyar', 'bar', 'ber']);
const ABL = new Set(['ača', 'eče', 'aca', 'ece']);
const REFL = new Set(['ban', 'ben', 'iyan', 'iyen', 'yuγan', 'yügen']);
const PLU = new Set(['ud', 'üd', 'nuγud', 'nügüd', 'nugud']);
const COM = new Set(['tai', 'tei']);

const CYRV = /[аэиоуөүыяеёюй]$/;

/** classical galig (one word, suffixes joined with '-') -> modern Cyrillic */
export function galigToModern(galig: string): string {
  const w = galig.toLowerCase().normalize('NFC').trim();
  if (!w) return '';
  if (/^[0-9.,]+$/.test(w)) return w;
  const parts = w.split('-');
  // R11 a lone -a/-e after MVS belongs to the stem (toγ-a = тоо)
  let stemL = parts.shift()!;
  while (parts.length && (parts[0] === 'a' || parts[0] === 'e')) stemL += parts.shift();
  const [stemOut, h] = stemToModern(stemL);
  let out = stemOut;
  for (const suf of parts) out = addSuffix(out, suf, h);
  return out;
}

function stemToModern(s0: string): [string, Harm] {
  let s = s0.replace(/k/g, 'q').replace(/γ/g, 'g').replace(/ē/g, 'e');
  // labial attraction: e followed by ü in the next syllable -> ö (өдөр, өвөл, өвөө)
  s = s.replace(/^([^aeiouöü]*)e(?=[^aeiouöüg]+ü)/, '$1ö');
  s = s.replace(/č(?=[^aeiouöü]*[ea])/g, 'ц').replace(/^ǰig([aeiou])/, 'ǰAA');
  const h = harmony(s);
  const back = /[aou]/.test(s);
  // R2 initial affricates: č+i -> ч, else ц (decided before i-breaking)
  if (s[0] === 'č') s = (s[1] === 'i' ? 'ч' : 'ц') + s.slice(1);
  // R3 s+i -> ш (шинэ, багш, маш)
  s = s.replace(/s(?=i)/g, 'ш');
  // R4 intervocalic γ/g drops and the vowels merge into a long vowel
  s = s.replace(/([aeiouöü])g([aeiouöü])/g, (m, a: string, b: string) => {
    const k = a + b;
    const L: Record<string, string> = { aa: 'AA', au: 'UU', oa: 'OO', oo: 'OO', ou: 'OO', ua: 'UU', uu: 'UU', ee: 'EE', eü: 'ÜÜ', üe: 'EE', üü: 'ÜÜ', öe: 'ÖÖ', öü: 'ÖÖ', ie: 'EE' };
    return L[k] ?? m;
  });
  s = s.replace(/iye/g, 'EE'); // хичээл, хэзээ
  s = s.replace(/aa|oo|uu|ee|öö|üü/g, (m) => m.toUpperCase()); // written double vowels are long
  s = s.replace(/ei(?!$)|^([^aeiouöü]*)ei/g, (_m, c?: string) => (c ?? '') + 'ий'); // R10 ei -> ий (дэлхий, нийслэл, тийм)
  // R5 i-breaking: first-syllable i takes the colour of the next syllable's vowel
  s = s.replace(/^([^aeiouöüAEOUÖÜ]*)i(?=[^aeiouöüAEOUÖÜ]+([aouüAOUÜ]))/, (m, c: string, nx: string) => {
    const v = nx.toLowerCase();
    if (v === 'a') return /^(q|m|n|l|)$/.test(c) ? c + 'я' : c + 'a';
    if (v === 'ü' && back) return m;
    return c + v;
  });
  // R6 verb endings: -qu/-kü (future/infinitive) -> -х, -ǰu/-ǰü (converb) -> -ж, -γsan/-gsen (past) -> -сан
  s = s.replace(/([AEOUÖÜ]{2})q[uü]$/, '$1х').replace(/[aeiouöü]?q[uü]$/, (m) => (m[0] === 'i' ? 'iх' : '@х'));
  s = s.replace(/([aeiouöü]?)ǰ[uü]$/, (_m, v: string) => (v === 'u' || v === 'ü' ? '' : v) + 'Ж');
  s = s.replace(/g(s[ae]n)$/, '$1');
  // R7 final short vowel after a consonant drops; final i in back words -> ь
  const nuclei = (x: string) => (x.match(/[aeiouöüAEOUÖÜ@я]+/g) ?? []).length;
  if (nuclei(s) >= 2 && /[^aeiouöüAEOUÖÜ][aeiouöü]$/.test(s) && !/(ai|ei|oi|ui)$/.test(s)) {
    const v = s[s.length - 1]; s = s.slice(0, -1) + (v === 'i' && back && !/[шчжйčǰg]$/.test(s.slice(0, -1)) ? 'ь' : '');
  }
  // R8 unstressed second-syllable short vowel drops in an open syllable (сурдаг, бичдэг, амралт)
  {
    const re = /[aeiouöüAEOUÖÜ@я]+/g; const ms = [...s.matchAll(re)];
    if (ms.length >= 3) {
      const m = ms[1]; const i = m.index!;
      const before = s.slice(ms[0].index! + ms[0][0].length, i), after = s.slice(i + m[0].length, ms[2].index!);
      if (m[0].length === 1 && (/^[^aeiouöüAEOUÖÜ@я]$/.test(before) || /^ngш$/.test(before)) && /^[^aeiouöüAEOUÖÜ@я]$/.test(after) && after !== 'y' && before !== 'y' && m[0] !== '@') s = s.slice(0, i) + s.slice(i + 1);
    }
  }
  // R9 harmony of non-first short vowels + consonant spelling -> Cyrillic
  const vs = [...s];
  let out = ''; let seenV = false;
  for (let i = 0; i < vs.length; i++) {
    const c = vs[i], p = vs[i - 1], n = vs[i + 1];
    if ('AEOUÖÜ'.includes(c) && c === n) {
      const map: Record<string, string> = { A: h === 'o' ? 'оо' : 'аа', O: 'оо', U: h === 'o' ? 'оо' : 'уу', E: h === 'ö' ? 'өө' : 'ээ', Ö: 'өө', Ü: 'үү' };
      if (!seenV && c === 'A') out += 'аа'; else if (!seenV && c === 'U') out += 'уу'; else if (!seenV && c === 'E') out += 'ээ'; else out += map[c];
      i++; seenV = true; continue;
    }
    if (c === '@') { out += SHORT[h]; seenV = true; continue; }
    if (isV(c)) {
      // R10 diphthongs
      if (n === 'i' && !isV(vs[i + 2])) {
        const d: Record<string, string> = { a: 'ай', e: 'эй', o: 'ой', u: h === 'o' ? 'ой' : 'уй', ö: 'өй', ü: 'үй', i: 'ий' };
        out += seenV && (c === 'a' || c === 'e') ? SHORT[h] + 'й' : d[c]; i++; seenV = true; continue;
      }
      if (p === 'y' || (p === undefined && c === 'y')) { /* handled in y */ }
      if (!seenV) out += ({ a: 'а', e: 'э', i: 'и', o: 'о', u: 'у', ö: 'ө', ü: 'ү' } as Record<string, string>)[c];
      else out += c === 'i' ? 'и' : (c === 'ü' && h === 'e' && n === undefined) ? 'ү' : SHORT[h];
      seenV = true; continue;
    }
    switch (c) {
      case 'y': {
        const nx = vs[i + 1];
        if (isV(nx) && nx !== 'i') {
          const yv = !seenV ? nx : (h === 'o' && (nx === 'u' || nx === 'a') ? 'o' : nx);
          out += ({ a: 'я', e: 'е', o: 'ё', u: h === 'o' ? 'ё' : 'ю', ö: 'ё', ü: 'ю' } as Record<string, string>)[yv] ?? 'й'; i++; seenV = true;
        } else out += 'й';
        break;
      }
      case 'q': out += 'х'; break;
      case 'g': out += 'г'; break;
      case 'b': out += (p === undefined || p === 'm') ? 'б' : 'в'; break;
      case 'ǰ': {
        const nx = vs.slice(i + 1).find((x) => isV(x) || 'AEOUÖÜ'.includes(x));
        out += nx === 'i' || nx === undefined ? 'ж' : 'з'; break;
      }
      case 'Ж': out += 'ж'; break;
      case 'č': out += 'ч'; break;
      case 'n': if (n === 'g') { out += (isV(vs[i + 2]) || (!!vs[i + 2] && 'AEOUÖÜ'.includes(vs[i + 2]))) ? 'нг' : 'н'; i++; if (vs[i + 1] === 'g') { out += out.endsWith('нг') ? '' : 'г'; i++; } } else out += 'н'; break;
      default: out += ({ d: 'д', t: 'т', l: 'л', m: 'м', r: 'р', s: 'с', š: 'ш', p: 'п', w: 'в', f: 'ф', z: 'з', h: 'х', c: 'ц' } as Record<string, string>)[c] ?? c;
    }
  }
  // initial i + я (imaγ-a) -> я
  out = out.replace(/^ия/, 'я').replace(/^йаа/, 'яа').replace(/^йуу/, 'юу');
  // R7b final -n of numerals after б/г drops (тав, арав, гурав); a final consonant cluster ending in в/г gets a vowel
  if (/^[^аэиоуөү]*[аэиоуөү][^аэиоуөү]*[бвгр][аэиоуөү]н$/.test(out) && /в[аэоөу]н$/.test(out)) out = out.slice(0, -2);
  out = out.replace(/([рлмгсдтх])([вг])$/, (_m, a: string, b: string) => a + SHORT[h] + b);
  return [out, h];
}

function addSuffix(stem: string, suf: string, h: Harm): string {
  const sh = SHORT[h], lo = LONG[h];
  const front = h === 'e' || h === 'ö';
  const soft = /[гшчжьийк]$/.test(stem);
  // R13 a fleeting short vowel before a final г/л/р drops before a vowel-initial suffix (бичиг -> бичгийг)
  const fleet = (x: string, n = false) => ((x.match(/[аэиоуөүяеёю]/g) ?? []).length === 2 ? x.replace(n ? /^(.*[бвгдлмнрсхчшжзт])[аэоөиу]([глн])$/ : /^(.*[бвгдлмнрсхчшжзт])[аэоөиу]([гл])$/, '$1$2') : x);
  if (GEN.has(suf)) { // R12 genitive
    if (/н$/.test(stem)) return fleet(stem, true) + 'ий';
    if (CYRV.test(stem)) return stem + (front || /[ий]$/.test(stem) ? 'гийн' : 'гийн');
    return fleet(stem) + (front || soft ? 'ийн' : 'ын');
  }
  if (ACC.has(suf)) { if (CYRV.test(stem)) return stem + 'г'; return fleet(stem) + (front || soft ? 'ийг' : 'ыг'); } // R13 accusative
  if (DAT.has(suf)) return stem + (/[дт]$/.test(stem) ? sh + 'д' : 'д'); // R14 dative-locative
  if (INS.has(suf)) return CYRV.test(stem) ? stem + 'г' + lo + 'р' : fleet(stem) + lo + 'р'; // R15 instrumental
  if (ABL.has(suf)) return CYRV.test(stem) ? stem + 'г' + lo + 'с' : fleet(stem) + lo + 'с'; // R15 ablative
  if (REFL.has(suf)) return CYRV.test(stem) ? stem + 'г' + lo : fleet(stem) + lo; // R16 reflexive possessive
  if (PLU.has(suf)) return stem + (suf.startsWith('n') ? 'н' : '') + (front ? 'үүд' : 'ууд');
  if (COM.has(suf)) return stem + 'т' + sh + 'й';
  return stem + galigToModern(suf);
}

// ---------- inverse: modern Cyrillic -> classical galig (used where the lexicon misses) ----------
const SUF_INV: [RegExp, (back: boolean) => string][] = [
  [/(ын|ийн)$/, (b) => (b ? '-yin' : '-yin')],
  [/(ыг|ийг)$/, () => '-i'],
  [/(аар|ээр|оор|өөр)$/, (b) => (b ? '-iyar' : '-iyer')],
  [/(аас|ээс|оос|өөс)$/, (b) => (b ? '-ača' : '-eče')],
];
/** modern Cyrillic word -> classical galig (rules; draft) */
export function modernToGalig(word: string): string {
  let w = word.toLowerCase();
  const back = /[аоуяёюы]/.test(w);
  let suffix = '';
  if (w.length > 4) for (const [re, f] of SUF_INV) if (re.test(w)) { const m = w.match(re)!; suffix = f(back); w = w.slice(0, -m[0].length); break; }
  if (!suffix && w.length > 3 && /[^аэиоуөүй]д$/.test(w)) { suffix = back ? '-du' : '-dü'; w = w.slice(0, -1); }
  const q = back ? 'q' : 'k', g = back ? 'γ' : 'g';
  w = w.replace(/аа/g, 'aγa').replace(/ээ/g, 'ege').replace(/оо/g, 'oγu').replace(/уу/g, 'aγu').replace(/өө/g, 'öge').replace(/үү/g, 'ügü')
    .replace(/ий/g, 'i').replace(/ай/g, 'ai').replace(/ой/g, 'oi').replace(/уй/g, 'ui').replace(/эй/g, 'ei').replace(/ь$/, 'i').replace(/ь/g, 'i').replace(/ъ/g, '');
  const M: Record<string, string> = { а: 'a', э: 'e', и: 'i', о: 'o', у: 'u', ө: 'ö', ү: 'ü', ы: 'i', й: 'i', е: 'ye', ё: 'yo', я: 'ya', ю: 'yu',
    б: 'b', в: 'b', г: g, д: 'd', ж: 'ǰ', з: 'ǰ', к: 'k', л: 'l', м: 'm', н: 'n', п: 'p', р: 'r', с: 's', т: 't', ф: 'f', х: q, ц: 'č', ч: 'č', ш: 'si', щ: 'si' };
  let out = [...w].map((c) => M[c] ?? c).join('');
  out = out.replace(/si(?=[aeiouöü])/g, 's');
  // classical spelling keeps the vowel that modern speech drops after a final cluster
  if (/[^aeiouöü][^aeiouöü]$/.test(out) && !/ng$/.test(out)) out += /[aou]/.test(out) ? 'u' : 'ü';
  return out + suffix;
}

export const DIGITS_MONG = '᠐᠑᠒᠓᠔᠕᠖᠗᠘᠙';
export const toMongDigits = (s: string) => s.replace(/[0-9]/g, (d) => DIGITS_MONG[+d]);
export const fromMongDigits = (s: string) => s.replace(/[᠐-᠙]/g, (d) => String(d.charCodeAt(0) - 0x1810));
