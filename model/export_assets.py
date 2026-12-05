"""charset.json, lexicon.json, layout.json -> app/public/models (+ ort wasm runtime files)"""
import csv, json, re, os, shutil
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); OUT = f'{ROOT}/app/public/models'
os.makedirs(OUT, exist_ok=True)
NN, MVS = ' ', '᠎'
norm = lambda s: re.sub('[\u180b-\u180d\u200c\u200d]', '', s.replace(MVS, NN).replace('\u1889', '\u182d').replace('\u1888', '\u182c')).strip()
CYR = r"[А-Яа-яЁёӨөҮү]+"
lex = list(csv.DictReader(open(f'{ROOT}/shared/lexicon.csv', encoding='utf8')))
by = {r['cyrillic']: r for r in lex}
words = [{'t': norm(r['trad']), 'tf': r['trad'], 'c': r['cyrillic'], 'd': int(r['demo'])} for r in lex]
passages = []
for p in csv.DictReader(open(f'{ROOT}/shared/passages.csv', encoding='utf8')):
    ws = []
    for w in re.findall(CYR, p['cyrillic']):
        r = by[w.lower()]; ws.append({'t': norm(r['trad']), 'tf': r['trad'], 'c': w})
    passages.append({'id': p['id'], 'words': ws})
json.dump({'words': words, 'passages': passages}, open(f'{OUT}/lexicon.json', 'w', encoding='utf8'), ensure_ascii=False)
shutil.copy(f'{ROOT}/model/charset.json', f'{OUT}/charset.json')
json.dump({'flatten': {'a5': [1240, 1748], 'quadSearchSide': 600, 'closeK': 15}, 'sauvola': {'win': 41, 'k': 0.2, 'R': 128, 'minContrast': 8},
           'columns': {'vDilate': 'max(9, H/70)', 'hDilate': 3, 'chainTol': 0.8, 'mergeTol': 0.45, 'maxSlope': 0.15, 'minLenFrac': 0.12},
           'model': {'height': 64, 'stride': 4, 'padTo': 32, 'maxW': 2048, 'normalise': 'resize(area)->bg=box15(max15)->ink=1-g/bg->/p99'}},
          open(f'{OUT}/layout.json', 'w'), indent=1)
d = f'{ROOT}/app/node_modules/onnxruntime-web/dist'
for f in ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']: shutil.copy(f'{d}/{f}', f'{OUT}/{f}')
print('ok', len(words), len(passages))
