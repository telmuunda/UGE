// Shared contract types (plan/CONTRACT.md). Owned by APP; recognizer modules import from here.
export type Box = { x: number; y: number; w: number; h: number };
export type Candidate = { trad: string; cyrillic: string; score: number };
export type Word = { bbox: Box; trad: string; cyrillic: string; confidence: number; candidates: Candidate[] };
export type Column = { bbox: Box; trad: string; cyrillic: string; words: Word[] };
export type PageResult = { pageImage: HTMLCanvasElement; columns: Column[]; trad: string; cyrillic: string; confidence: number; ms: number };
