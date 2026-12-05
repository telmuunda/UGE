// ҮГЭ converter: Cyrillic <-> traditional Mongolian script. Lexicon first, rules fallback.
// Output from rules is a draft ("ноорог"). Pure TS, no deps.
export type LexEntry = { id?: string; cyrillic: string; trad: string; latin?: string; unit?: string; demo?: string };
export type ConvWord = { src: string; out: string; alts: string[]; source: 'lexicon' | 'rules' | 'keep' };
export type ConvResult = { text: string; words: ConvWord[]; draft: boolean };

const NNBSP = ' ';
const STRIP = /[᠋-᠍᠏‌‍]/g; // FVS + ZWJ/ZWNJ
const norm = (s: string) => s.toLowerCase().replace(STRIP, '').replace(/᠎/g, '').trim();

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
      const r = cyrRules(w); draft = true;
      words.push({ src: w, out: r[0], alts: r.slice(1), source: 'rules' }); return r[0];
    });
    return { text: out.replace(/[,]/g, '᠂').replace(/\./g, '᠃'), words, draft };
  }
  tradToCyr(text: string): ConvResult {
    const words: ConvWord[] = []; let draft = false;
    const out = text.replace(/[᠀-᢯ ᠋-᠏‍]+/g, (w) => {
      const key = norm(w.replace(new RegExp(NNBSP, 'g'), ''));
      const hit = this.t2c.get(key);
      if (hit) { words.push({ src: w, out: hit[0], alts: hit.slice(1), source: 'lexicon' }); return hit[0]; }
      const r = tradRules(w); draft = true;
      words.push({ src: w, out: r[0], alts: r.slice(1), source: 'rules' }); return r[0];
    });
    return { text: out.replace(/᠂/g, ',').replace(/᠃/g, '.'), words, draft };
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

// Galig: letter-by-letter Latin transliteration of the script (same scheme as lexicon.csv `latin`).
// ᠬ/ᢈ and ᠭ/ᢉ read q/γ in back-vowel words, k/g otherwise. NNBSP/MVS -> '-', FVS ignored.
const GALIG: Record<string, string> = {
  'ᠠ': 'a', 'ᠡ': 'e', 'ᠢ': 'i', 'ᠣ': 'o', 'ᠤ': 'u', 'ᠥ': 'ö', 'ᠦ': 'ü', 'ᠧ': 'ē', 'ᠨ': 'n', 'ᠩ': 'ng', 'ᠪ': 'b', 'ᠫ': 'p',
  'ᠮ': 'm', 'ᠯ': 'l', 'ᠰ': 's', 'ᠱ': 'š', 'ᠲ': 't', 'ᠳ': 'd', 'ᠴ': 'č', 'ᠵ': 'ǰ', 'ᠶ': 'y', 'ᠷ': 'r', 'ᠸ': 'w', 'ᠹ': 'f',
  'ᠺ': 'k', 'ᠻ': 'k', 'ᠼ': 'c', 'ᠽ': 'z', 'ᠾ': 'h', 'ᢈ': 'k', 'ᢉ': 'g', '᠂': ',', '᠃': '.', '\u202f': '-', '\u180e': '-',
};
export function scriptToGalig(text: string): string {
  return text.split(/[ \t\n]+/).filter(Boolean).map((w) => {
    const back = /[ᠠᠣᠤ]/.test(w);
    return [...w].map((ch) => ch === 'ᠬ' || ch === 'ᢈ' ? (back ? 'q' : 'k') : ch === 'ᠭ' || ch === 'ᢉ' ? (back ? 'γ' : 'g') : (GALIG[ch] ?? (/[᠋-᠍‌‍]/.test(ch) ? '' : ch))).join('');
  }).join(' ');
}
