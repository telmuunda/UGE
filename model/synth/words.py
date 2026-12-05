"""vertical single-word photo crops for recognizeWord tests -> synth/words/"""
import os, sys, json, random, csv
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__)); import render as R
out = os.path.join(R.ROOT, 'model/synth/words'); os.makedirs(out, exist_ok=True)
lex = list(csv.DictReader(open(os.path.join(R.ROOT, 'shared/lexicon.csv'), encoding='utf8')))
random.seed(7); np.random.seed(7)
pick = random.sample(lex, 80); gt = []
for i, r in enumerate(pick):
    ink, spans, _ = R.render_words(r['trad'].split(' '), size=random.randint(60, 90))
    ink, _ = R.handwriting(ink, spans, strong=True)
    v = cv2.rotate(ink, cv2.ROTATE_90_CLOCKWISE)
    ys, xs = np.where(v > 60); v = v[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    m = random.randint(20, 60); v = cv2.copyMakeBorder(v, m, m, m, m, cv2.BORDER_CONSTANT, 0)
    g = R.photo_noise(R.compose(v))
    f = f'word_{i:03d}.png'; cv2.imwrite(os.path.join(out, f), g)
    gt.append({'file': f, 'trad': r['trad'], 'cyrillic': r['cyrillic']})
json.dump(gt, open(os.path.join(out, 'gt.json'), 'w', encoding='utf8'), ensure_ascii=False)
print(len(gt))
