import json, glob, os, sys, numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__)); import layout as L
P = os.path.join(os.path.dirname(__file__), '..', 'synth', 'pages')
def iou1(a0, a1, b0, b1): return max(0, min(a1, b1) - max(a0, b0)) / max(1, max(a1, b1) - min(a0, b0))
tot = hit = npred = 0; quad_err = []
for jf in sorted(glob.glob(P + '/page_*.json')):
    g = json.load(open(jf)); img = cv2.imread(os.path.join(P, g['image']), 0)
    flat, q = L.flatten(img)
    if q is not None: quad_err.append(float(np.abs(np.array(q) - np.array(g['corners'])).mean()))
    cols = L.segment_columns(L.remove_lines(L.sauvola(flat))); npred += len(cols)
    for c in g['columns']:
        x, y, w, h = c['bbox']; tot += 1
        if any(iou1(x, x + w, p['x0'], p['x1']) > 0.5 and iou1(y, y + h, p['y0'], p['y1']) > 0.5 for p in cols): hit += 1
print(f'pages {len(quad_err)} quad err px {np.mean(quad_err):.1f}; column recall {hit}/{tot} = {hit/tot:.3f}; predicted {npred}')
