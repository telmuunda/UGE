# Shared contract (APP <-> MODEL)
```ts
type Box = { x: number; y: number; w: number; h: number };   // px in flattened page image
type Word = { bbox: Box; trad: string; cyrillic: string; confidence: number;
              candidates: { trad: string; cyrillic: string; score: number }[] };
type Column = { bbox: Box; trad: string; cyrillic: string; words: Word[] };
export type PageResult = { pageImage: HTMLCanvasElement; columns: Column[]; trad: string; cyrillic: string; confidence: number; ms: number };
export function recognizePage(photo: HTMLCanvasElement): Promise<PageResult>;
export function recognizeWord(crop: HTMLCanvasElement): Promise<Word>;
```
Model files in app/public/models/: rec.onnx, charset.json, lexicon.json, layout.json.
rec.onnx input: one column, rotated 90° CCW (column top -> left), grayscale, inverted (ink=1, paper=0), height 64 keep aspect, width padded to multiple of 32 (max 2048). float32 [1,1,64,W], name "image". Output "logits" [T,1,C], CTC blank=0, space symbol listed in charset.json.
Decoding: CTC beam (width 10) + snap each word to lexicon (edit distance <=2), keep raw as candidate. Word boxes from CTC frame alignment.
Readability shown = round(confidence*100), labelled estimate.
lexicon.csv: id,cyrillic,trad,latin,unit,demo   passages.csv: id,cyrillic,trad,source,words
trad = Unicode Mongolian, NNBSP U+202F before suffixes, FVS where needed. Traditional script is vertical, columns left->right.
