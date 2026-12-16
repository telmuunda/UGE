// ҮГЭ converter: Cyrillic <-> traditional Mongolian script. Lexicon first, rules fallback.
// Output from rules is a draft ("ноорог"). Pure TS, no deps.
import { galigToModern, modernToGalig, toMongDigits, fromMongDigits } from './rules';
export { galigToModern, modernToGalig, toMongDigits, fromMongDigits } from './rules';
export type LexEntry = { id?: string; cyrillic: string; trad: string; latin?: string; unit?: string; demo?: string };
export type ConvWord = { src: string; out: string; alts: string[]; source: 'lexicon' | 'rules' | 'keep' };
export type ConvResult = { text: string; words: ConvWord[]; draft: boolean };

const NNBSP = ' ';
const STRIP = /[᠋-᠍᠏‌‍]/g; // FVS + ZWJ/ZWNJ
/** U+1888/U+1889 (Ali Gali I/KA) were once used for front k/g: accept them as input, read them as QA/GA */
export const fixFront = (s: string) => s.replace(/\u1888/g, '\u182C').replace(/\u1889/g, '\u182D');
const norm = (s: string) => fixFront(s).toLowerCase().replace(STRIP, '').replace(/᠎/g, '').trim();

export class Converter {
  private c2t = new Map<string, string[]>();
  private t2c = new Map<string, string[]>();
  constructor(lex: LexEntry[] = []) { this.load(lex); }
  load(lex: LexEntry[]) {
    for (const e of lex) {
      if (!e.cyrillic || !e.trad) continue;
      const c = norm(e.cyrillic), t = norm(e.trad.replace(new RegExp(NNBSP, 'g'), ''));
      push(this.c2t, c, e.trad); push(this.t2c, t, e.cyrillic.toLowerCase());
    }
  }
  get size() { return this.c2t.size; }
  cyrToTrad(text: string): ConvResult {
    const words: ConvWord[] = []; let draft = false;
    const out = text.replace(/[А-Яа-яЁёӨөҮү]+/g, (w) => {
      const hit = this.c2t.get(norm(w));
      if (hit) { words.push({ src: w, out: hit[0], alts: hit.slice(1), source: 'lexicon' }); return hit[0]; }
      const r = [...new Set([galigToScript(modernToGalig(w)), ...cyrRules(w)])]; draft = true;
      words.push({ src: w, out: r[0], alts: r.slice(1, 3), source: 'rules' }); return r[0];
    });
    return { text: toMongDigits(out.replace(/[,]/g, '᠂').replace(/\./g, '᠃')), words, draft };
  }
  tradToCyr(text: string): ConvResult {
    text = fixFront(text);
    const words: ConvWord[] = []; let draft = false;
    text = joinSuffixes(text);
    const out = text.replace(/[ᠠ-ᡸᢀ-᢯\u202F\u180B-\u180F\u200D]+/g, (w) => {
      const key = norm(w.replace(new RegExp(NNBSP, 'g'), ''));
      const hit = this.t2c.get(key);
      if (hit) { words.push({ src: w, out: hit[0], alts: hit.slice(1), source: 'lexicon' }); return hit[0]; }
      const r = [...new Set([galigToModern(scriptToGalig(w)), ...tradRules(w)])].filter(Boolean); draft = true;
      words.push({ src: w, out: r[0], alts: r.slice(1, 3), source: 'rules' }); return r[0];
    });
    return { text: fromMongDigits(out.replace(/᠂/g, ',').replace(/᠃/g, '.')), words, draft };
  }
}
function push(m: Map<string, string[]>, k: string, v: string) { const a = m.get(k) ?? []; if (!a.includes(v)) a.push(v); m.set(k, a); }

const C: Record<string, string> = {
  а: 'ᠠ', э: 'ᠡ', и: 'ᠢ', о: 'ᠣ', у: 'ᠤ', ө: 'ᠥ', ү: 'ᠦ', ы: 'ᠢ', й: 'ᠢ', ь: 'ᠢ', ъ: '',
  е: 'ᠶᠡ', ё: 'ᠶᠣ', я: 'ᠶᠠ', ю: 'ᠶᠤ', б: 'ᠪ', в: 'ᠸ', г: 'ᠭ', д: 'ᠳ', ж: 'ᠵ', з: 'ᠵ', к: 'ᠺ', л: 'ᠯ',
  м: 'ᠮ', н: 'ᠨ', п: 'ᠫ', р: 'ᠷ', с: 'ᠰ', т: 'ᠲ', ф: 'ᠹ', х: 'ᠬ', ц: 'ᠴ', ч: 'ᠴ', ш: 'ᠱ', щ: 'ᠱ',
};
const VOW = 'аэиоуөүыяеёю';
export function cyrRules(word: string): string[] {
  let w = word.toLowerCase()
    .replace(/аа|ай/g, (m) => (m === 'ай' ? 'аи' : 'а')).replace(/ээ/g, 'э').replace(/оо/g, 'о')
    .replace(/уу/g, 'у').replace(/өө/g, 'ө').replace(/үү/g, 'ү').replace(/ий/g, 'и').replace(/ии/g, 'и');
  let out = '';
  for (let i = 0; i < w.length; i++) {
    if (w[i] === 'н' && w[i + 1] === 'г') { out += 'ᠩ'; i++; continue; }
    out += C[w[i]] ?? w[i];
  }
  const alts = [out];
  // classical spelling often adds a final vowel after the last consonant
  const last = w[w.length - 1];
  if (last && !VOW.includes(last) && 'нрлсмгхд'.includes(last)) alts.push(out + (/[эөүи]/.test(w) ? 'ᠡ' : 'ᠠ'));
  if (out.includes('ᠳ')) alts.push(out.replace(/ᠳ/g, 'ᠲ'));
  return [...new Set(alts)];
}
const T: Record<string, string> = {
  'ᠠ': 'а', 'ᠡ': 'э', 'ᠢ': 'и', 'ᠣ': 'о', 'ᠤ': 'у', 'ᠥ': 'ө', 'ᠦ': 'ү', 'ᠧ': 'э', 'ᠨ': 'н', 'ᠩ': 'нг', 'ᠪ': 'б',
  'ᠫ': 'п', 'ᠬ': 'х', 'ᠭ': 'г', 'ᠮ': 'м', 'ᠯ': 'л', 'ᠰ': 'с', 'ᠱ': 'ш', 'ᠲ': 'т', 'ᠳ': 'д', 'ᠴ': 'ч', 'ᠵ': 'ж',
  'ᠶ': 'й', 'ᠷ': 'р', 'ᠸ': 'в', 'ᠹ': 'ф', 'ᠺ': 'к', 'ᠼ': 'ц', 'ᠽ': 'з', 'ᠾ': 'х', 'ᠿ': 'ж', 'ᡀ': 'лх', 'ᡁ': 'з', 'ᡂ': 'ц',
};
export function tradRules(word: string): string[] {
  const w = word.replace(STRIP, '').replace(/[ ᠎]/g, '');
  let out = '';
  for (let i = 0; i < w.length; i++) {
    const ch = w[i], nx = w[i + 1];
    if (ch === 'ᠶ' && nx && 'ᠠᠡᠣᠤ'.includes(nx)) { out += { 'ᠠ': 'я', 'ᠡ': 'е', 'ᠣ': 'ё', 'ᠤ': 'ю' }[nx]!; i++; continue; }
    out += T[ch] ?? ch;
  }
  // drop the classical final vowel after a consonant (нара -> нар)
  const trimmed = out.length > 3 && /[нрлсмгхд][аэ]$/.test(out) ? out.slice(0, -1) : out;
  const alts = [trimmed];
  if (trimmed !== out) alts.push(out);
  if (/у/.test(trimmed)) alts.push(trimmed.replace(/у/g, 'о'));
  if (/ү/.test(trimmed)) alts.push(trimmed.replace(/ү/g, 'ө'));
  return [...new Set(alts)].slice(0, 3);
}

// Galig <-> script, driven by galig-map.json (replaceable table; see its _doc).
import GMAP from './galig-map.json';
type GaligMap = {
  letters: Record<string, string>; canonical: Record<string, string>; back: { k: string; g: string }; front: { k: string; g: string };
  frontK: string; frontG: string; backVowels: string; backKiAsFrontK: boolean; suffixFvs1: string[]; fvs1After: string[]; suffixes: string[];
};
const G0 = GMAP as unknown as GaligMap;
const FVS1 = '᠋', MVS_ = '᠎', NNB = ' ';
const K_SET = new Set(['ᠬ']), G_SET = new Set(['ᠭ']);

/** galig (Latin, letter by letter) -> traditional script (Mongolia-standard encoding) */
export function galigToScript(galig: string, map: GaligMap = G0): string {
  const keys = Object.keys(map.letters).sort((a, b) => b.length - a.length);
  const suf = new Set(map.suffixes);
  const toks = galig.toLowerCase().normalize('NFC').split(/\s+/).filter(Boolean);
  const words: string[] = [];
  for (const t of toks) { const bare = t.replace(/[.,]/g, ''); if (words.length && suf.has(bare) && !/[.,]$/.test(words[words.length - 1])) words[words.length - 1] += '-' + t; else words.push(t); }
  const vowels = 'aeiouöüē';
  return words.map((w) => {
    const punct = (w.match(/[.,]+$/) || [''])[0]; w = w.slice(0, w.length - punct.length);
    const back = [...w].some((c) => map.backVowels.includes(c)) || /[qγ]/.test(w);
    const segs = w.split('-');
    const conv = (seg: string) => {
      let o = '';
      for (let i = 0; i < seg.length;) {
        let k = keys.find((key) => seg.startsWith(key, i));
        if (!k) { o += seg[i]; i++; continue; }
        if (k === 'ng' && i + 2 < seg.length && vowels.includes(seg[i + 2])) k = 'n';
        let ch = map.letters[k];
        if (K_SET.has(ch)) ch = back ? (map.backKiAsFrontK && seg[i + k.length] === 'i' ? map.frontK : 'ᠬ') : map.frontK;
        else if (G_SET.has(ch)) ch = back ? 'ᠭ' : map.frontG;
        o += ch; i += k.length;
      }
      return o;
    };
    let out = conv(segs[0]);
    for (const seg of segs.slice(1)) {
      let s = conv(seg);
      if (seg === 'a' || seg === 'e') { out += MVS_ + s; continue; }
      if (s && map.suffixFvs1.includes(s[0]) && s[1] !== FVS1) s = s[0] + FVS1 + s.slice(1);
      for (const p of map.fvs1After) { const [a, b] = p.split('|'); s = s.split(a + b).join(a + FVS1 + b); }
      out += NNB + s;
    }
    return out + punct;
  }).join(' ').replace(/,/g, '᠂').replace(/\./g, '᠃');
}

/** traditional script -> galig (inverse of galigToScript; FVS dropped, NNBSP/MVS -> '-') */
export function scriptToGalig(text: string, map: GaligMap = G0): string {
  text = fixFront(text);
  return text.split(/[ \t\n]+/).filter(Boolean).map((w) => {
    const back = /[ᠠᠣᠤ]/.test(w);
    return [...w].map((ch) => {
      if (ch === 'ᠬ' || ch === map.frontK) return back ? map.back.k : map.front.k;
      if (ch === 'ᠭ' || ch === map.frontG) return back ? map.back.g : map.front.g;
      if (ch === NNB || ch === MVS_) return '-';
      if (/[᠋-᠍‌‍]/.test(ch)) return '';
      return map.canonical[ch] ?? ch;
    }).join('');
  }).join(' ');
}

/** traditional script -> modern Cyrillic: lexicon first, else scriptToGalig() -> galigToModern() rules. Digits ᠐–᠙ -> 0–9. */
export function scriptToCyrillic(text: string, conv?: Converter): string {
  if (conv) return conv.tradToCyr(text).text;
  return fromMongDigits(text).split(/[ \t\n]+/).filter(Boolean).map((w) => {
    const p = (w.match(/[᠂᠃]+$/) || [''])[0];
    return galigToModern(scriptToGalig(w.slice(0, w.length - p.length))) + p.replace(/᠂/g, ',').replace(/᠃/g, '.');
  }).join(' ');
}
/** modern Cyrillic -> traditional script: lexicon first, else inverse rules modernToGalig() -> galigToScript(). Digits 0–9 -> ᠐–᠙. */
export function cyrillicToScript(text: string, conv?: Converter): string {
  if (conv) return conv.cyrToTrad(text).text;
  return toMongDigits(text.replace(/[А-Яа-яЁёӨөҮү]+/g, (w) => galigToScript(modernToGalig(w))).replace(/,/g, '᠂').replace(/\./g, '᠃'));
}

/** a case suffix typed after a normal space is attached to the previous word with NNBSP (ᠨᠣᠮ ᠢ -> ᠨᠣᠮ\u202Fᠢ) */
export function joinSuffixes(text: string): string {
  const suf = new Set(G0.suffixes);
  return text.replace(/(?<=[ᠠ-ᢪ\u180B-\u180F]) (?=([ᠠ-ᢪ\u180B-\u180F\u202F]+))/g, (m, b: string) => (suf.has(scriptToGalig(b).replace(/-/g, '')) ? '\u202F' : m));
}
