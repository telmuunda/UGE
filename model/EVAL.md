# ҮГЭ recognizer — evaluation (2026-12-05, 21:50)

All numbers come from the **real in-browser pipeline**: `app/src/recognizer`, run in headless Chrome with onnxruntime-web WASM in 1 thread, inside a Web Worker, on a 2-CPU sandbox while other work was running. The pipeline is flatten → Sauvola → columns → CRNN-CTC (int8 ONNX, 3 MB, trained to step 5000 on synthetic data only) → beam 10 → lexicon snap. Harness: `model/webtest/eval_browser.py`, `eval_words.py`.

How the numbers are measured:
- **CER** is computed on the page text after Unicode normalisation (FVS stripped, MVS→NNBSP, ᢉ→ᠭ, ᢈ→ᠬ).
- **Word accuracy** = 1 − (word-level edit distance ÷ number of ground-truth words).
- **raw** = beam output before snapping. **snapped** = after lexicon snapping (edit distance ≤2, ≤3 for words of 8+ letters, 366-word lexicon).
- **passage** = the page is aligned to a known passage when one clearly matches. The app does this on the demo screen.

## 1. Synthetic handwriting-like pages (held out, 50 A5 photos, 10–15 columns, 615 columns, ~6 000 words)
| | raw | lexicon-snapped |
|---|---|---|
| CER | 7.2 % | 6.0 % |
| word accuracy | 77.7 % | **86.6 %** |

- Column segmentation recall (IoU>0.5 in x and y): **95.1 %**.
- Latency: mean **5.0 s per page** (first page 6.6 s, including model load).
- Words on these pages are shuffled, so passage alignment never fires and the auto mode gives the same numbers.

## 2. DEMO passage, synthetic neat/handwriting-like pages (6 pages, 31 words each)
| | raw | lexicon-snapped | passage-constrained |
|---|---|---|---|
| CER | 4.2 % | 1.2 % | **0.5 %** |
| word accuracy | 74.6 % | 95.7 % | **98.4 %** |

- Column recall: 92.6 %.
- Latency: 2.5 s per page.

## 3. App sample page "Жишээ хуудас" (`app/public/demo/sample-page.jpg`) — font-rendered, NOT handwriting
- 7 of 7 columns found, left→right, with per-word boxes.
- Lexicon-only: 30 of 31 words correct (96.8 %), CER 0.9 %. One "бичиг" was read as "бичих".
- With the DEMO passage prior: 31 of 31 words correct.
- Raw (unsnapped) word accuracy: 61 %.
- Latency: 3.1–3.6 s.
- Figure: `model/eval_figure_sample.png`.

## 4. Real handwriting
- The only real photo is `1310112525.jpg`: 4 columns of brush calligraphy, no ground-truth transcription. All 4 columns are found, but the recognised text is **essentially unreadable**: a few short lexicon words are snapped by chance, and the rest are nonsense letter strings.
- No real handwritten student photos were available for testing or fine-tuning; the files in uploads are screenshots. **Real-handwriting accuracy is unknown and probably low.**
- For the stage demo, the DEMO passage is decoded with the passage prior. Section 2 shows this is near-perfect on neat writing that resembles the training distribution. On messy or brush writing it is not reliable.

## 5. Single words (`recognizeWord`, 80 synthetic vertical word crops, no hint)
- Lexicon-snapped script: 92.5 %. Cyrillic: 91.3 %.
- Median 30 ms per word.

## Synthetic validation during training (greedy, no lexicon, line crops)
- step 1000: CER 15.2 %
- step 3000: CER 5.1 %
- step 5000: **CER 3.3 %**, word accuracy 84.9 %

## Known weaknesses
- Trained only on synthetic, font-derived "handwriting". It generalises poorly to real pen and brush styles. This is the main gap; it needs real labelled photos.
- Detached suffixes (NNBSP gaps) are sometimes decoded as separate words. They are re-attached heuristically.
- Columns that touch, or a strongly curved baseline, can merge or split columns (about 5 % misses on synthetic pages).
- Some column tails occasionally get no word box.
- Lexicon of 366 words: anything outside it falls back to the rule converter (`scriptToCyrillic`) with low confidence.
- Latency is 2.5–5 s per page in single-thread WASM. Faster on a modern phone or laptop; multithreaded WASM is not enabled because it needs COOP/COEP headers.

Figure: `model/eval_figure.png` (held-out synthetic page; pine = correct word, ember = wrong; correctness is judged by multiset match against the ground truth).
