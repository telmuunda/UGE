# ҮГЭ recognizer — evaluation (2026-12-05, model step 7000)

All numbers come from the **real in-browser pipeline**: `app/src/recognizer`, run in headless Chrome with onnxruntime-web WASM in 1 thread, inside a Web Worker, on a 2-CPU sandbox while other work was running. The pipeline is flatten → Sauvola → columns → CRNN-CTC (int8 ONNX, 3 MB, step 7000, synthetic data only; steps 5000→7000 added brush/marker-like strokes and stronger elastic distortion) → beam 10 → lexicon snap. Harness: `model/webtest/eval_browser.py`, `eval_words.py`.

How the numbers are measured:
- **CER** is computed on the page text after Unicode normalisation (FVS stripped, MVS→NNBSP, ᢉ→ᠭ, ᢈ→ᠬ).
- **Word accuracy** = 1 − (word-level edit distance ÷ number of ground-truth words).
- **raw** = beam output before snapping. **snapped** = after lexicon snapping (edit distance ≤2, ≤3 for words of 8+ letters, 366-word lexicon).
- **passage** = the page is aligned to a known passage when one clearly matches. The app does this on the demo screen.

## 1. Synthetic handwriting-like pages (held out, 50 A5 photos, 10–15 columns, 615 columns, ~6 000 words)
| | raw | lexicon-snapped |
|---|---|---|
| CER | 5.2 % (step 5000: 7.2 %) | 4.8 % (6.0 %) |
| word accuracy | 86.3 % (77.7 %) | **88.9 %** (86.6 %) |

- Column segmentation recall (IoU>0.5 in x and y): **95.1 %**.
- Latency: mean **4.5 s per page** (7.8 s after the real-photo layout fixes on 2026-12-06: extra binarisation pass and deskew).
- After the real-photo layout fixes: word accuracy 88.7 % (−0.2 pt), column recall 94.6 %. DEMO pages: 98.9 % lexicon-only, 100 % with the passage prior.
- Words on these pages are shuffled, so passage alignment never fires and the auto mode gives the same numbers.

## 2. DEMO passage, synthetic neat/handwriting-like pages (6 pages, 31 words each)
| | raw | lexicon-snapped | passage-constrained |
|---|---|---|---|
| CER | 2.7 % | 0.8 % | **0.1 %** |
| word accuracy | 86.5 % | 98.4 % | **99.5 %** |

- Column recall: 92.6 %.
- Latency: 2.5 s per page.

## 3. App sample page "Жишээ хуудас" (`app/public/demo/sample-page.jpg`) — font-rendered, NOT handwriting
- 7 of 7 columns found, left→right, with per-word boxes.
- Lexicon-only (no passage prior): **31 of 31 words correct** (step 5000: 30 of 31).
- With the DEMO passage prior: 31 of 31 words correct.
- Raw (unsnapped) word accuracy: 61 %.
- Latency: 2.3–3.6 s.
- Figure: `model/eval_figure_sample.png`.

## 4. Real handwriting (first samples, 2026-12-06 ~01:30; 2 writers, 1 DEMO page each, private — not committed)
| page | columns found | words correct vs DEMO (31 words) | notes |
|---|---|---|---|
| Telmuun (grid notebook, pen) | 6 text columns + 2 junk | **≈5 % word accuracy** (lexicon-only). About 8 of 31 words are recognised (монгол?, бол, бичиг, сургуульд, бичдэг, уншиж, бичих, манай), but junk words and insertions cancel most of them in the edit-distance metric. | The scribbled word is correctly flagged `struck`. One false `struck` flag. |
| Zorigt (sideways, 540×960, hands, thick pen) | 8 of ~7 (some split) | ≈0 % | Columns are slanted; deskew helps only partly. Several false `struck` flags because the pen is thick. |
| Brush calligraphy 1310112525.jpg | 4/4 | unreadable | — |

- Layout before the fixes found 56–57 "columns" on these pages (grid lines). After the fixes it finds the 6–8 real ones.
- The fixes: pen-ink contrast gate, a stricter gate when a faint grid explodes the column count, tilt-tolerant grid/edge line removal, a speck filter, a thin-line filter, a solid-blob filter (fingers/binding), global slant deskew, and projection-profile columns.
- **Not done yet:** fine-tuning on real handwriting and cross-validation between writers, the 3 newer samples (demo-2, randomwords), automatic 0/90/180/270 orientation, and the misspelling test in check mode. The model is still trained on synthetic data only.
- **Honest summary:** the model reads parts of neat real handwriting, but word accuracy on real pages is far below synthetic. With the DEMO passage hint (the demo screen), alignment can recover more words, but that relies on knowing the text.

## 5. Single words (`recognizeWord`, 80 synthetic vertical word crops, no hint)
- The step-7000 model alone scored 85.0 %, worse than step 5000's 92.5 %, so single words now take a different path:
  - they use the step-5000 model (`rec_word.onnx`, 3 MB);
  - each crop is tried at 3 margins around the ink (4 / 12 / 25 %), and the most confident lexicon snap wins.
- Result: **95.0 %** script, 93.8 % Cyrillic. Median 68 ms per word.
- An ensemble of both models scored lower (93.8 %), so it is not used.
- Page decoding still uses step 7000; page and DEMO numbers above are unchanged.

## Synthetic validation during training (greedy, no lexicon, line crops)
- step 1000: CER 15.2 %
- step 3000: CER 5.1 %
- step 5000: CER 3.3 %, word accuracy 84.9 %
- step 7000: **CER 1.95 %**, word accuracy 90.8 %

## Known weaknesses
- Trained only on synthetic, font-derived "handwriting". It generalises poorly to real pen and brush styles. This is the main gap; it needs real labelled photos.
- Detached suffixes (NNBSP gaps) are sometimes decoded as separate words. They are re-attached heuristically.
- Columns that touch, or a strongly curved baseline, can merge or split columns (about 5 % misses on synthetic pages).
- Some column tails occasionally get no word box.
- Lexicon of 366 words: anything outside it falls back to the rule converter (`scriptToCyrillic`) with low confidence.
- Latency is 2.5–5 s per page in single-thread WASM. Faster on a modern phone or laptop; multithreaded WASM is not enabled because it needs COOP/COEP headers.

Figure: `model/eval_figure.png` (held-out synthetic page; pine = correct word, ember = wrong; correctness is judged by multiset match against the ground truth).
