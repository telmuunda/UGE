# ҮГЭ model — handwritten traditional Mongolian → Cyrillic

Pipeline (all in the browser, offline): photo → page flatten (largest bright quad → A5) → Sauvola → column segmentation
(word components chained into slanted columns, left→right) → each column rotated 90° CCW, H=64 → CRNN-CTC (ONNX, WASM)
→ CTC beam search (width 10) → lexicon snapping (edit distance ≤2) / passage alignment → Cyrillic.

## Files
| path | what |
|---|---|
| `lex/build_lex.py` | builds `shared/lexicon.csv` (366 words), `shared/passages.csv` (11 passages, `DEMO` = 31 words), `SPELLING_CHECK.md` |
| `synth/render.py` | synthetic handwriting-like column renderer (Pillow + raqm shaping, pen re-draw via skeleton, elastic, slant, wobble, uneven gaps, paper, shadow, blur, JPEG) + `to_model_input` (identical to TS) |
| `synth/pages.py` | 50 synthetic A5 pages (10–15 columns) with GT JSON → `synth/pages/` |
| `pipeline/layout.py` | Python prototype of the layout pipeline; `eval_layout.py` = column recall |
| `train/net.py`, `train/train.py` | CRNN (5 conv + 2×BiLSTM-128, ~1.3 M params), CTC, on-the-fly synthetic data, checkpointed chunks |
| `export_onnx.py` | ONNX opset 17, dynamic W; int8 dynamic quantisation of LSTM/MatMul; PyTorch↔ONNX parity |
| `export_assets.py` | `charset.json`, `lexicon.json`, `layout.json`, ORT wasm → `app/public/models/` |
| `webtest/eval_browser.py` | runs the real TS recognizer in headless Chrome (WASM) on pages, writes metrics |
| `app/src/recognizer/` | `layout.ts` (port), `decode.ts`, `core.ts`, `worker.ts` (Web Worker), `onnx.ts` (API), `index.ts` |

## Sources / licences
- Cyrillic → traditional spelling: **@gege-mn/gege-converter** 0.8.2 (npm, MIT, © 2026 L'Atelier Gege). Its MVS suffix
  connector is rewritten to NNBSP U+202F (MVS kept only before a final detached a/e). 16 words hand-fixed (`OVR` in
  `build_lex.py`); remaining uncertain words listed in `SPELLING_CHECK.md`. Extra training-only vocabulary (6 000 words)
  converted from its harvested lexicon.
- Fonts (training images only, not shipped): Noto Sans Mongolian (SIL OFL 1.1); Gege CMs Urga / Ulaanbaatar / Huree
  Revived (dEgi 1998 outlines, "free for personal use", not open source — used only to render training data).
- Runtime: onnxruntime-web (MIT).

## Model I/O (plan/CONTRACT.md)
`image` float32 [1,1,64,W] (ink=1, W multiple of 32) → `logits` [T=W/4,1,C], blank=0, `charset.json.chars[i]` = class i+1.
Labels: MVS mapped to NNBSP, FVS removed (invisible); lexicon snapping restores the full Unicode spelling.

## Re-run
```
python3 lex/build_lex.py && python3 synth/pages.py 50
cd train && python3 train.py --minutes 9 --total 14000   # repeat; resumes from ckpt/last.pt
python3 export_onnx.py && python3 export_assets.py
python3 webtest/eval_browser.py 50 lexicon
```
