# External data — status (2026-12-05)
- Repo: Zorigtttt/uge-data (private) — replaces telmuunda/uge-data from the brief. Training box needs a read token to clone.
- Handwriting: no public traditional-Mongolian handwriting set has a redistribution licence → nothing mirrored. Link-only entries with access steps: MHW (offline, ~120k word images, 250 writers — best fit; use test II as the real-handwriting benchmark), MOLHW (online strokes, 164,631 samples, 200 writers; Latin labels + ASCII2Unicode map; render strokes for augmentation), MRG-OHMW (online, 946 words × 300 writers; author request only).
- Tonight's fine-tune stays font-only unless someone downloads MHW/MOLHW from an unblocked machine and the authors permit a private copy.
- Lexicon: lexicon/wiktionary_pairs.csv is header-only; kaikki.org/Wiktionary/HF are blocked. scripts/kaikki_to_pairs.py fills it in one run on any open machine (CC BY-SA 4.0, attribution in lexicon/SOURCE.md).
- Blocked hosts: huggingface.co, kaggle.com, kaikki.org, wiktionary, dumps.wikimedia.org, wikidata, sourceforge, zenodo, figshare.
