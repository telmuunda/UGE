# UGE
ҮГЭ is an app and website that helps people learn the traditional Mongolian script and checks their handwriting through the phone camera.
It is currently being developed as the main project for Shark Tank 2026 MAIS by team UGE. 

The project utilizes machine learning to train a model on how to recognize traditional script, as well as a library of translations and transformations in order to account for as many words as possible. 


## Try it
- **Website (PWA, scanning works offline once the scan screen has been opened online):** https://telmuunda.github.io/UGE/
- **Android APK:** [download `uge-debug.apk`](https://github.com/telmuunda/UGE/releases/download/latest-apk/uge-debug.apk) from [Releases → latest-apk](https://github.com/telmuunda/UGE/releases/tag/latest-apk) (enable "install unknown apps").

Everything runs on the device: the handwriting model (CRNN, ONNX) runs in the browser via WebAssembly, no server.

## Run locally
```bash
cd app
npm ci
npm run dev        # http://localhost:5173
npm run build && npm run preview   # production build on :4173
```
Requires Node 22. `VITE_BASE` sets the Vite base path (default `./`; GitHub Pages uses `/UGE/`).

## Folder map
| path | what |
|---|---|
| `app/` | Vite + React + TypeScript PWA (lessons, scan & check handwriting, Cyrillic → script). `capacitor.config.json` wraps it as the Android app. |
| `app/src/recognizer/` | in-browser recognizer: page layout → column segmentation → CRNN-CTC (onnxruntime-web) → lexicon snapping |
| `app/public/models/` | `rec.onnx`, `charset.json`, `lexicon.json`, `layout.json` (ORT wasm is copied from `node_modules` at build time) |
| `converter/` | Cyrillic ↔ traditional script + Latin transliteration helpers |
| `shared/` | lexicon and lesson passages shared by app and model |
| `model/` | training code: lexicon build, synthetic handwriting renderer, CRNN training, ONNX export, browser eval (see `model/README.md`) |
| `pitch/`, `plan/` | pitch notes and build plan |
| `.github/workflows/` | `web.yml` → GitHub Pages, `android.yml` → debug APK in Releases |

## Credits & licences
- Code: MIT (see `LICENSE`), team ҮГЭ.
- Cyrillic → traditional spelling: [@gege-mn/gege-converter](https://www.npmjs.com/package/@gege-mn/gege-converter) (MIT, © 2026 L'Atelier Gege).
- Runtime: onnxruntime-web (MIT), tesseract.js (Apache-2.0), React (MIT), Capacitor (MIT).
- Fonts: Noto Sans Mongolian (SIL OFL 1.1) in the app; Gege CMs Urga / Ulaanbaatar / Huree Revived used **only** to render synthetic training images (free for personal use, not redistributed here).
- Training data is synthetic; no photos of anyone's handwriting are included in this repo.
