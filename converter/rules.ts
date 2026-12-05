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
const nucl = (x: string) => (x.match(/[aeiouöüAEOUÖÜ@я]+/g) ?? []).length;

/** classical galig (one word, suffixes joined with '-') -> modern Cyrillic */
export function galigToModern(galig: string): string {
  let w = galig.toLowerCase().normalize('NFC').trim();
  if (!w) return '';
  if (/^[0-9.,]+$/.test(w)) return w;
  if (/[а-яёөү]/.test(w)) w = cyrGaligToLatin(w); // textbook "Кирил галиг" (сүн, хэлэху, ах-а)
  const parts = w.split('-');
  let stemL = parts.shift()!;
  // R19 perfect -luγ-a/-lüge, -l-a/-l-e -> -лаа/-лээ/-лоо/-лөө (abuluγ-a -> авлаа, nemel-e -> нэмлээ)
  const perf = parts[0] === 'a' || parts[0] === 'e' ? stemL.match(/^(.*[aeiouöü].*[aeiouöü][^aeiouöü]*?)(luγ|lüg|lug|l)$/) : null;
  if (perf && (perf[1].match(/[aeiouöü]+/g) ?? []).length >= 2) {
    parts.shift(); const [b, h] = stemToModern(perf[1]);
    let out = b + 'л' + LONG[h]; for (const suf of parts) out = addSuffix(out, suf, h); return out;
  }
  // R11 a lone -a/-e after MVS belongs to the stem (toγ-a = тоо); after н it stays as a harmony vowel (orun-a -> орно, emün-e -> өмнө)
  while (parts.length && (parts[0] === 'a' || parts[0] === 'e')) { stemL += /n$/.test(stemL) ? '@' : parts[0]; parts.shift(); }
  // R20 pronouns and closed-class words (Screenshot 17.39.10 "Төлөөний үгийг зөв бичих")
  if (PRON[stemL + (parts.length ? '-' + parts.join('-') : '')]) return PRON[stemL + (parts.length ? '-' + parts.join('-') : '')];
  // R17 fleeting final -н (их инхэлэг н): not written in modern nominative, vowel long; comes back before suffixes (сүүний)
  const fl = FLEETING_N[stemL];
  const [stemOut, h] = fl ? [fl, harmony(stemL)] as [string, Harm] : stemToModern(stemL);
  let out = stemOut;
  for (const suf of parts) out = fl && GEN.has(suf) ? out + 'ний' : addSuffix(out, suf, h);
  return out;
}
/** R17 stems whose classical final -n is an "их инхэлэг н" (Screenshot 17.37.40, Сануулга) */
export const PRON: Record<string, string> = { 'minu': 'миний', 'mini': 'миний', 'man-u': 'манай', 'ene': 'энэ', 'tere': 'тэр', 'inu': 'нь', 'ni': 'нь', 'bui': 'бий', 'kümün': 'хүн', 'yeke': 'их',
  'čini': 'чиний', 'činu': 'чиний', 'tan-u': 'таны', 'egün-ü': 'үүний', 'tegün-ü': 'түүний', 'ken-ü': 'хэний', 'eyimü': 'ийм', 'teyimü': 'тийм', 'ende': 'энд', 'tende': 'тэнд', 'keǰiy-e': 'хэзээ', 'qamiγ-a': 'хаана', 'tede': 'тэд', 'ede': 'эд',
  // lexical exceptions the rules can't predict (ǰi->жа, kept -γa-, no syncope)
  'ǰirγal': 'жаргал', 'yabuγan': 'явган', 'ayaγ-a': 'аяга', 'ayaγa': 'аяга', 'ayaγ': 'аяга', 'ünelekü': 'үнэлэх', 'ularil': 'улирал', 'nomla': 'номло', 'abu': 'аав', 'eǰi': 'ээж', 'aq-a': 'ах' };
export const FLEETING_N: Record<string, string> = { 'sün': 'сүү', 'naran': 'нар', 'temegen': 'тэмээ', 'ebügen': 'өвгөн', 'modun': 'мод', 'usun': 'ус', 'nidün': 'нүд', 'üsün': 'үс', 'aman': 'ам', 'čikin': 'чих', 'salqin': 'салхи', 'mingγan': 'мянга', 'yisün': 'ес' };

/** textbook Кирил галиг (classical spelling in Cyrillic letters, slide-1 "кирил галиг" column) -> Latin галиг */
export function cyrGaligToLatin(w: string): string {
  const back = /[ао]/.test(w) || (/у/.test(w) && !/[эөүи]/.test(w)) || /^[^эөү]*у/.test(w) && /[аоу]/.test(w);
  const q = back ? 'q' : 'k', g = back ? 'γ' : 'g';
  const M: Record<string, string> = { а: 'a', э: 'e', и: 'i', о: back ? 'o' : 'ö', у: back ? 'u' : 'ü', ө: 'ö', ү: 'ü', н: 'n', б: 'b', х: q, г: g, м: 'm', л: 'l',
    с: 's', ш: 's', т: 't', д: 'd', ч: 'č', ц: 'č', ж: 'ǰ', з: 'ǰ', й: 'y', р: 'r', в: 'w', п: 'p', ф: 'f', к: 'k', е: 'ye', я: 'ya', ё: 'yo', ю: 'yu', ы: 'i', ь: '', ъ: '' };
  return w.replace(/нг/g, '\u0001').replace(/[а-яёөү]/g, (c) => M[c] ?? c).replace(/\u0001/g, 'ng');
}
/** a whole text in галиг (Latin or Кирил галиг) -> modern Cyrillic; case suffixes written apart (хота дур) are joined */
export function galigTextToModern(text: string): string {
  const SUF = /^(dur|dür|tur|tür|du|dü|tu|tü|un|ün|yin|i|yi|iyar|iyer|bar|ber|ača|eče|ban|ben|дур|дүр|тур|түр|ду|дү|ту|тү|ун|үн|йин|и|йи|бар|бэр|ача|эчэ)$/;
  const toks = text.split(/\s+/).filter(Boolean); const ws: string[] = [];
  for (const t of toks) { const bare = t.replace(/[.,?!]+$/, ''); if (ws.length && SUF.test(bare) && !/[.,?!]$/.test(ws[ws.length - 1])) ws[ws.length - 1] += '-' + t; else ws.push(t); }
  return ws.map((w) => { const p = (w.match(/[.,?!]+$/) || [''])[0]; return galigToModern(w.slice(0, w.length - p.length)) + p; }).join(' ');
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
  // R4b final -üge keeps г and loses the vowel (üge -> үг, bömbüge -> бөмбөг; Screenshot 17.36.54/17.37.24)
  s = s.replace(/([öü])ge$/, '$1g');
  // R4 intervocalic γ/g drops and the vowels merge into a long vowel
  s = s.replace(/(?<!y)([aeiouöü])g([aeiouöü])/g, (m, a: string, b: string) => {
    const k = a + b;
    const L: Record<string, string> = { aa: 'AA', au: 'UU', oa: 'OO', oo: 'OO', ou: 'OO', ua: 'AA', uu: 'UU', ee: 'EE', eü: 'ÜÜ', üe: 'EE', üü: 'ÜÜ', öe: 'ÖÖ', öü: 'ÖÖ' };
    return L[k] ?? m;
  });
  s = s.replace(/iye/g, 'EE'); // хичээл, хэзээ
  s = s.replace(/aa|oo|uu|ee|öö|üü/g, (m) => m.toUpperCase()); // written double vowels are long
  s = s.replace(/ei(?!$)|^([^aeiouöü]*)ei/g, (_m, c?: string) => (c ?? '') + 'ий'); // R10 ei -> ий (дэлхий, нийслэл, тийм)
  s = s.replace(/^([nm])i(?=[^aeiouöüAEOUÖÜ]+e)/, '$1э');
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
  // R18 past tense -ba/-be (-в): stem + harmony vowel + в; after a long vowel just в (abuba -> авав, ǰiγaba -> заав)
  if (nucl(s) >= 2 && /b[ae]$/.test(s)) s = s.replace(/([AEOUÖÜ]{2})b[ae]$/, '$1В').replace(/([aeiouöü]?)b[ae]$/, (m, v: string) => (v === 'i' ? 'iВ' : m.endsWith('В') ? m : '@В'));
  // R7 final short vowel after a consonant drops; final i in back words -> ь
  const nuclei = nucl;
  if (nuclei(s) >= 2 && /[^aeiouöüAEOUÖÜ][aeiouöü]$/.test(s) && !/(ai|ei|oi|ui)$/.test(s) && !/[qg]i$/.test(s)) {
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
      case 'b': out += (p === undefined || p === 'm' || p === 'n') ? 'б' : 'в'; break;
      case 'ǰ': {
        const nx = vs.slice(i + 1).find((x) => isV(x) || 'AEOUÖÜ'.includes(x));
        out += nx === 'i' || (nx === undefined && !vs.slice(i + 1).includes('@')) ? 'ж' : 'з'; break;
      }
      case 'Ж': out += 'ж'; break;
      case 'В': out += 'в'; break;
      case 'č': out += 'ч'; break;
      case 'n': if (n === 'g') { out += (isV(vs[i + 2]) || (!!vs[i + 2] && 'AEOUÖÜ'.includes(vs[i + 2]))) ? 'нг' : 'н'; i++; if (vs[i + 1] === 'g') { out += out.endsWith('нг') ? '' : 'г'; i++; } } else out += 'н'; break;
      default: out += ({ d: 'д', t: 'т', l: 'л', m: 'м', r: 'р', s: 'с', š: 'ш', p: 'п', w: 'в', f: 'ф', z: 'з', h: 'х', c: 'ц' } as Record<string, string>)[c] ?? c;
    }
  }
  // initial i + я (imaγ-a) -> я
  out = out.replace(/^ия/, 'я').replace(/^йаа/, 'яа').replace(/^йуу/, 'юу');
  // R7b final -n of numerals after б/г drops (тав, арав, гурав); a final consonant cluster ending in в/г gets a vowel
  out = out.replace(/([рлмгсдтх])([вг])$/, (_m, a: string, b: string) => a + SHORT[h] + b);
  return [out, h];
}

function addSuffix(stem: string, suf: string, h: Harm): string {
  const sh = SHORT[h], lo = LONG[h];
  const front = h === 'e' || h === 'ö';
  const soft = /[гшчжьийк]$/.test(stem);
  // R13 a fleeting short vowel before a final г/л/р drops before a vowel-initial suffix (бичиг -> бичгийг)
  const fleet = (x: string, n = false) => ((x.match(/[аэиоуөүяеёю]/g) ?? []).length === 2 ? x.replace(n ? /^(.*[бвгдлмнрсхчшжзт])[аэоөиу]([глн])$/ : /^(.*[бвгдлмнрсхчшжзт])[аэоөиу]([глр])$/, '$1$2') : x);
  if (GEN.has(suf)) { // R12 genitive
    if (/н$/.test(stem)) return front ? fleet(stem, true) + 'ий' : stem + 'ы'; // R12: н-stems: зуны, таны / бидний, үндэсний
    if (CYRV.test(stem)) return stem + (front || /[ий]$/.test(stem) ? 'гийн' : 'гийн');
    return fleet(stem) + (front || soft ? 'ийн' : 'ын');
  }
  if (ACC.has(suf)) { if (CYRV.test(stem)) return stem + 'г'; return fleet(stem) + (front || soft ? 'ийг' : 'ыг'); } // R13 accusative
  if (DAT.has(suf)) return stem + (/[дтжзчш]$/.test(stem) ? sh + 'д' : /[гврс]$/.test(stem) ? 'т' : 'д'); // R14 dative-locative: -т after г/в/р/с (нутагт), vowel+д after д/т (хотод)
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
/** modern Cyrillic word -> classical galig. Analysis by synthesis: enumerate classical spellings
 * (long vowels, restored short vowels, final vowels, suffix splits) and keep the cheapest one that the
 * forward rules galigToModern() map back to exactly this word; otherwise fall back to the direct rules. */
export function modernToGalig(word: string): string {
  const w = word.toLowerCase();
  if (!/^[а-яёөү]+$/.test(w) || w.length > 14) return modernToGaligDirect(w);
  const hit = searchGalig(w);
  return hit ?? modernToGaligDirect(w);
}
const SUF_SEARCH: [RegExp, (b: boolean) => string[]][] = [
  [/(ын|ийн|ий|ы|ны|ний)$/, (b) => (b ? ['-yin', '-un', '-u'] : ['-yin', '-ün', '-ü'])],
  [/(ыг|ийг|г)$/, () => ['-i', '-yi']],
  [/(аар|ээр|оор|өөр|гаар|гээр|гоор|гөөр)$/, (b) => (b ? ['-iyar', '-bar'] : ['-iyer', '-ber'])],
  [/(аас|ээс|оос|өөс|гаас|гээс|гоос|гөөс)$/, (b) => (b ? ['-ača'] : ['-eče'])],
  [/(д|т|ад|эд|од|өд)$/, (b) => (b ? ['-du', '-tu', '-dur'] : ['-dü', '-tü', '-dür'])],
  [/(аа|ээ|оо|өө)$/, (b) => (b ? ['-ban', '-iyan'] : ['-ben', '-iyen'])],
  [/(ууд|үүд)$/, (b) => (b ? ['-ud'] : ['-üd'])],
  [/(тай|тэй|той)$/, (b) => (b ? ['-tai'] : ['-tei'])],
];
export function searchGalig(w: string): string | null {
  const back = /[аоуяёюы]/.test(w);
  const splits: [string, string][] = [[w, '']];
  for (const [re, f] of SUF_SEARCH) { const m = w.match(re); if (m && w.length - m[0].length >= 2) for (const s of f(back)) splits.push([w.slice(0, -m[0].length), s]); }
  let best: { g: string; c: number } | null = null;
  for (let mc = 0; mc <= 4 && !best; mc++) for (const [stem, suf] of splits) {
    for (const [g, c] of stemCands(stem, back, mc)) {
      const cand = g + suf, cost = c + (suf ? 0.5 : 0);
      if (best && cost >= best.c) continue;
      let out = ''; try { out = galigToModern(cand); } catch { continue; }
      if (out === w) best = { g: cand, c: cost };
    }
  }
  return best?.g ?? null;
}
/** classical stem candidates with a cost (number of non-default choices), capped */
export function stemCands(stem: string, back: boolean, maxCost = 3): [string, number][] {
  const V = back ? ['a', 'u', 'o', 'i'] : ['e', 'ü', 'ö', 'i'];
  const q = back ? 'q' : 'k', g = back ? 'γ' : 'g';
  // tokenise into option lists
  const opts: [string, number][][] = [];
  const s = stem.replace(/ь$/, 'ь');
  const VOWC = 'аэиоуөүыяеёю';
  let seenVowel = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i], d = s.slice(i, i + 2), later = seenVowel;
    if (VOWC.includes(c)) seenVowel = true;
    if (d === 'нг' && VOWC.includes(s[i + 2] ?? '')) { opts.push([[back ? 'ngγ' : 'ngg', 0], ['ng', 1]]); i++; continue; }
    if (later && c === 'о') { opts.push([['u', 0], ['o', 1], ['a', 1]]); continue; }
    if (later && c === 'ө') { opts.push([['ü', 0], ['ö', 1], ['e', 1]]); continue; }
    if (c === 'ш' && !VOWC.includes(s[i + 1] ?? 'x')) { opts.push([['si', 0], ['s', 1]]); continue; }
    const L: Record<string, [string, number][]> = {
      аа: [['aγa', 0], ['a', 1], ['aγu', 1], ['uγa', 1]], ээ: [['ege', 0], ['iye', 1], ['e', 1]], оо: [['oγu', 0], ['oγa', 1], ['o', 1]],
      уу: [['aγu', 0], ['uγu', 1], ['u', 1]], өө: [['öge', 0], ['ö', 1], ['ebü', 1]], үү: [['ügü', 0], ['ü', 1], ['egü', 1]],
      ий: [['i', 0], ['iy', 1]], ай: [['ai', 0], ['ayi', 1]], ой: [['oi', 0], ['ui', 1]], уй: [['ui', 0]], эй: [['ei', 0]], нг: [['ng', 0], ['ngγ', 1]],
    };
    if (L[d]) { opts.push(L[d]); i++; continue; }
    const one: Record<string, [string, number][]> = {
      а: [['a', 0]], э: [['e', 0]], и: [['i', 0]], о: [['o', 0], ['u', 1]], у: [['u', 0]], ө: [['ö', 0], ['ü', 1]], ү: [['ü', 0]], ы: [['i', 0]],
      й: [['i', 0]], е: [['ye', 0], ['i', 1]], ё: [['yo', 0]], я: [['ya', 0], ['i', 1]], ю: [['yu', 0]],
      б: [['b', 0]], в: [['b', 0], ['w', 1]], г: [[g, 0]], д: [['d', 0], ['t', 1]], ж: [['ǰ', 0]], з: [['ǰ', 0]], к: [['k', 0]], л: [['l', 0]],
      м: [['m', 0]], н: [['n', 0]], п: [['p', 0]], р: [['r', 0]], с: [['s', 0]], т: [['t', 0], ['d', 1]], ф: [['f', 0]], х: [[q, 0]],
      ц: [['č', 0]], ч: [['č', 0]], ш: [['s', 0]], щ: [['s', 0]], ь: [['i', 0], ['', 1]], ъ: [['', 0]],
    };
    opts.push(one[c] ?? [[c, 0]]);
    // optional restored short vowel between two consonants (syncope)
    const nx = s[i + 1];
    if (nx && !VOWC.includes(c) && !VOWC.includes(nx) && c !== 'ь' && nx !== 'ь' && i > 0) opts.push([['', 0], ...V.map((v) => [v, 1] as [string, number])]);
  }
  // final vowel
  const last = s[s.length - 1];
  if (!VOWC.includes(last)) {
    const u = back ? 'u' : 'ü', zero = /[хжч]$/.test(s) && s.length > 2; // verb -qu/-kü, converb -ǰu/-ǰü
    opts.push(zero ? [[u, 0], ['', 1], ...V.filter((v) => v !== u).map((v) => [v, 1] as [string, number])]
      : [['', 0], ...[...V, back ? 'a' : 'e'].map((v) => [v, 1] as [string, number]), [back ? '-a' : '-e', 1]]);
  }
  // enumerate cheapest first (cost <= 3), cap
  const out: [string, number][] = [];
  const rec = (k: number, acc: string, cost: number) => {
    if (out.length > 6000 || cost > maxCost) return;
    if (k === opts.length) { out.push([acc, cost]); return; }
    for (const [t, c] of opts[k]) rec(k + 1, acc + t, cost + c);
  };
  rec(0, '', 0);
  return out.sort((a, b) => a[1] - b[1]);
}
/** direct letter rules (draft fallback) */
function modernToGaligDirect(word: string): string {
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
