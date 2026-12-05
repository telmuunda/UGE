# Model agent — resume note (paused 2026-12-06 ~01:35)

## Done
- Real ONNX recognizer live: `app/src/recognizer/*`. Models: `rec.onnx` (step 7000, pages) and `rec_word.onnx` (step 5000, single words with 3-margin variants).
- Real-photo layout robustness in `layout.ts`: `layoutPage()`. This is the ink-ratio gate, grid fallback, tilt-tolerant `removeLines`, speck/thin-line/blob filters, `estimateShear` + `shearGray`, and `projectionColumns`.
- Crossed-out words: `Word.struck?: boolean`, with trad='' and cyrillic='' and confidence 0. The density threshold is in `core.ts` (`STRUCK_DENSITY`, 1.6 × page median).
- Junk columns are dropped.
- Converter: analysis-by-synthesis `modernToGalig`, plus exceptions.
- Checks (see EVAL.md): synthetic pages 88.7 %, DEMO 98.9 % lexicon-only / 100 % passage.

## Next (in order)
1. Orientation 0/90/180/270. Pick by the column elongation score plus mean decode confidence; the prototype is `/tmp/orient.py` logic.
2. Fine-tune on real pages:
   - cut the columns from the overlays;
   - align them to DEMO with `alignToPassage`;
   - hand-check the alignment;
   - run `train.py` with `--real real.pkl` (50 % real batches, light aug).
   - Cross-validate Telmuun ↔ Zorigt and report both.
   - Ship only if the synthetic and DEMO checks hold.
3. New samples (`/home/claude/real-hw/LABELS.md`):
   - `telmuun-demo-2` and `zorigt-demo-2` ("Энэ бол миний төрсөн нутаг, Монголын сайхан орон.") — add төрсөн, Монголын and the other new words to the lexicon (`model/lex/extra_src.txt` or passages_src.txt → `python3 model/lex/build_lex.py && python3 model/export_assets.py`);
   - `telmuun-randomwords`: the misspelled монгол must be flagged in check mode, not snapped.
4. Reduce false `struck` flags for thick pens; layout latency (~7.8 s/page in this sandbox).

## Commands
```
cd /home/claude/uge/model/train && timeout 590 python3 train.py --minutes 9 --total 12000 --lr 7e-4   # resumes ckpt/last.pt
cd /home/claude/uge/model && python3 export_onnx.py            # -> app/public/models/rec.onnx + parity
cd /home/claude/uge/model/webtest
python3 eval_browser.py 50 lexicon                               # synthetic pages
python3 eval_browser.py 6 lexicon "/home/claude/uge/model/synth/demo_pages/*.json"
python3 eval_browser.py 2 lexicon "/home/claude/uge/model/webtest/realhw/*.json"   # private real pages (never commit realhw/)
python3 eval_words.py
python3 lay_dump.py IMG... && npx -y tsx lay_run.ts NAMES... && python3 lay_draw.py NAMES...   # layout overlays in lay/
```
Git: pull uge-repo, copy only owned paths, `VITE_BASE=/UGE/site/ npm run build`, `rsync dist/ → uge-repo/site/`, commit, push.
