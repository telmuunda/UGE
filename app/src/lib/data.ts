// Loads lexicon/passages CSVs from public/data (copied from shared/ at build time).
import type { Converter as ConverterType, LexEntry } from '../../../converter/index';
export type Passage = { id: string; cyrillic: string; trad: string; source: string; words: number };
export type Tok = { cyrillic: string; trad: string };

function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((c) => c !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows; if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}
export const data = { lexicon: [] as LexEntry[], passages: [] as Passage[], converter: undefined as ConverterType | undefined, ready: false };
let dataPromise: Promise<void> | undefined;
let converterPromise: Promise<ConverterType> | undefined;
export function loadData(): Promise<void> {
  if (data.ready) return Promise.resolve();
  if (dataPromise) return dataPromise;
  dataPromise = (async () => {
    const base = import.meta.env.BASE_URL;
    const [lex, pas] = await Promise.all(['data/lexicon.csv', 'data/passages.csv'].map((p) => fetch(base + p).then((r) => (r.ok ? r.text() : '')).catch(() => '')));
    const rows = parseCSV(lex);
    data.lexicon = [...rows, ...rows.flatMap((r) => (r.alt_trad ? r.alt_trad.split('|').filter(Boolean).map((t) => ({ ...r, trad: t })) : []))] as unknown as LexEntry[];
    data.passages = parseCSV(pas).map((p) => ({ id: p.id, cyrillic: p.cyrillic, trad: p.trad, source: p.source, words: +p.words || 0 }));
    data.ready = true;
  })().catch((error: unknown) => { dataPromise = undefined; throw error; });
  return dataPromise;
}
export function loadConverter(): Promise<ConverterType> {
  if (data.converter) return Promise.resolve(data.converter);
  if (!converterPromise) {
    converterPromise = loadData()
      .then(() => import('../../../converter/index'))
      .then(({ Converter }) => {
        data.converter = new Converter(data.lexicon);
        return data.converter;
      })
      .catch((error: unknown) => { converterPromise = undefined; throw error; });
  }
  return converterPromise;
}
export function demoPassage(): Passage | undefined { return data.passages.find((p) => p.id.toLowerCase() === 'demo') ?? data.passages[0]; }
export function passageById(id: string) { return data.passages.find((p) => p.id.toLowerCase() === id.toLowerCase()) ?? demoPassage(); }
const clean = (s: string) => s.replace(/[.,!?;:«»"()—–-]/g, '').trim();
const cleanT = (s: string) => s.replace(/[᠂᠃᠄᠁!?]/g, '').trim();
export function passageTokens(p: Passage | undefined): Tok[] {
  if (!p) return [];
  const c = p.cyrillic.split(/\s+/).map(clean).filter(Boolean);
  const t = p.trad.split(/[ \n\t]+/).map(cleanT).filter(Boolean); // NNBSP (U+202F) stays inside a word
  return c.map((cy, i) => ({ cyrillic: cy.toLowerCase(), trad: t[i] ?? data.converter?.cyrToTrad(cy).text ?? '' }));
}
