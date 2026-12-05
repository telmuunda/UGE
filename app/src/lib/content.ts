import units from '../content/units.json';
export type Exercise =
  | { type: 'pick_cyrillic'; prompt: string; answer: string; options: string[]; q?: string }
  | { type: 'pick_script'; prompt: string; answer: string; options: string[] }
  | { type: 'match_pairs'; pairs: [string, string][] }
  | { type: 'build_word'; cyrillic: string; trad: string; tiles: string[] }
  | { type: 'write_canvas'; cyrillic: string; trad: string }
  | { type: 'write_page'; passageId: string };
export type LessonT = { id: string; title: string; exercises: Exercise[] };
export type Unit = { id: string; title: string; subtitle: string; lessons: LessonT[] };
export const UNITS = units as unknown as Unit[];
export const ALL = UNITS.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u })));
export const lessonById = (id: string) => ALL.find((l) => l.id === id);
export const nextLesson = (done: string[]) => ALL.find((l) => !done.includes(l.id)) ?? ALL[ALL.length - 1];
export function previewGlyph(l: LessonT): string {
  for (const e of l.exercises) {
    if (e.type === 'pick_cyrillic') return e.prompt;
    if (e.type === 'build_word' || e.type === 'write_canvas') return e.trad;
    if (e.type === 'match_pairs') return e.pairs[0][0];
  }
  return 'ᠪᠢᠴᠢᠭ';
}
