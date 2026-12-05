import units from '../content/units.json';
/** v:false = converter draft ("ноорог"), never used in quizzes. tip = one short explanation shown after answering. */
type Meta = { tip?: string; v?: boolean };
export type Exercise = Meta & (
  | { type: 'intro'; trad: string; cyrillic: string; galig?: string }
  | { type: 'pick_cyrillic'; prompt: string; answer: string; options: string[]; q?: string }
  | { type: 'pick_script'; prompt: string; answer: string; options: string[]; q?: string }
  | { type: 'match_pairs'; pairs: [string, string][] }
  | { type: 'build_word'; cyrillic: string; trad: string; tiles: string[] }
  | { type: 'write_canvas'; cyrillic: string; trad: string }
  | { type: 'write_page'; passageId: string }
  | { type: 'type_cyrillic'; trad: string; answer: string; galig?: string }
  | { type: 'suffix_choice'; word: string; stemTrad: string; answer: string; options: string[]; q?: string }
  | { type: 'spot_error'; items: { cyrillic: string; trad: string }[]; wrong: number; correct: string }
  | { type: 'order_sentence'; cyrillic: string; tokens: string[] }
  | { type: 'old_to_modern'; trad: string; galig: string; answer: string; options: string[] }
);
export type LessonT = { id: string; title: string; kind?: 'quiz' | 'exam'; pass?: number; timer?: number; exercises: Exercise[] };
export type Unit = { id: string; level: 1 | 2 | 3; kind?: 'exam'; title: string; subtitle: string; lessons: LessonT[] };
/** In the traditional script о/у and ө/ү are written the same, and д/т and х/г (both in эр and эм words) mostly
 *  look the same too, so a choice must never offer both of a pair. Suffix choices only merge о/у, ө/ү:
 *  ᠳᠤ vs ᠲᠤ after the narrow space is exactly what the өгөх-орших rule teaches, and there they differ. */
const cyrKey = (t: string) => t.toLowerCase().replace(/у/g, 'о').replace(/ү/g, 'ө').replace(/т/g, 'д').replace(/г/g, 'х');
const vowelKey = (t: string) => t.replace(/[\u180B-\u180F]/g, '').replace(/ᠤ/g, 'ᠣ').replace(/ᠦ/g, 'ᠥ');
const scriptKey = (t: string) => vowelKey(t).replace(/ᠲ/g, 'ᠳ').replace(/[ᠭᢉᢈ]/g, 'ᠬ');
function distinctOptions(answer: string, options: string[], pool: string[], key: (t: string) => string): string[] {
  const seen = new Set([key(answer)]); const out = options.filter((o) => o === answer || (!seen.has(key(o)) && seen.add(key(o))));
  for (const c of pool) { if (out.length >= options.length) break; if (!seen.has(key(c))) { seen.add(key(c)); out.splice(Math.floor(Math.random() * (out.length + 1)), 0, c); } }
  return out;
}
function noLookalikes(list: Unit[]): Unit[] {
  for (const u of list) for (const l of u.lessons) {
    const pool = (t: Exercise['type']) => [...new Set(l.exercises.flatMap((e) => (e.type === t && 'options' in e ? e.options : [])))];
    for (const e of l.exercises) {
      if (e.type === 'pick_cyrillic' || e.type === 'old_to_modern') e.options = distinctOptions(e.answer, e.options, pool(e.type), cyrKey);
      else if (e.type === 'pick_script') e.options = distinctOptions(e.answer, e.options, pool(e.type), scriptKey);
      else if (e.type === 'suffix_choice') e.options = distinctOptions(e.answer, e.options, pool(e.type), vowelKey);
      else if (e.type === 'match_pairs' && e.pairs.length > 2) {
        const a = new Set<string>(), b = new Set<string>();
        e.pairs = e.pairs.filter(([t, c]) => { const ka = scriptKey(t), kb = cyrKey(c); if (a.has(ka) || b.has(kb)) return false; a.add(ka); b.add(kb); return true; });
      }
    }
  }
  return list;
}
export const UNITS = noLookalikes(units as unknown as Unit[]);
export const LEVELS: Record<number, string> = { 1: 'Хялбар', 2: 'Дунд', 3: 'Хэцүү' };
export const ALL = UNITS.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u })));
export const lessonById = (id: string) => ALL.find((l) => l.id === id);
/** A unit opens when the previous unit's checkpoint (quiz/exam) is passed, or when one of its lessons is already done. Demo mode opens all. */
export function unitUnlocked(ui: number, done: string[], demo = false): boolean {
  if (demo || ui <= 0) return true;
  const prev = UNITS[ui - 1]; const gate = prev.lessons[prev.lessons.length - 1];
  return done.includes(gate.id) || UNITS[ui].lessons.some((l) => done.includes(l.id));
}
export const nextLesson = (done: string[]) => ALL.find((l) => !done.includes(l.id)) ?? ALL[ALL.length - 1];
export function previewGlyph(l: LessonT): string {
  // A lesson that opens with a whole sentence shows «өгүүлбэр», not the sentence itself (too long for the card).
  const first = l.exercises[0];
  if (first?.type === 'intro' && /[.?!]$/.test(first.cyrillic.trim()) && first.trad.trim().split(/\s+/).length > 2) return 'ᠥᢉᠦᠯᠡᠪᠦᠷᠢ';
  for (const e of l.exercises) {
    if (e.type === 'pick_cyrillic' || e.type === 'pick_script') return /[ᠠ-ᢪ᠐-᠙]/.test(e.prompt) ? e.prompt : (e.type === 'pick_script' ? e.answer : e.prompt);
    if (e.type === 'build_word' || e.type === 'write_canvas' || e.type === 'intro' || e.type === 'type_cyrillic' || e.type === 'old_to_modern') return e.trad;
    if (e.type === 'match_pairs') return e.pairs[0][0];
    if (e.type === 'suffix_choice') return e.stemTrad;
    if (e.type === 'spot_error') return e.items[0].trad;
    if (e.type === 'order_sentence') return e.tokens[0];
  }
  return 'ᠪᠢᠴᠢᠭ';
}
