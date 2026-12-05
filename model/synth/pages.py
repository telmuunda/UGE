"""~50 synthetic A5 pages (10-15 vertical columns, left->right) with ground truth."""
import os, sys, json, random, math
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__))
import render as R

def column_words(lex, pas, ex, maxlen_px, size, fpath):
    """greedy fill a column with passage text (continuing) until length."""
    return None

def make_page(idx, lex, pas, out, fixed_words=None, neat=False, prefix='page'):
    random.seed(1000 + idx); np.random.seed(1000 + idx)
    W, H = 1240, 1748                       # A5 @ ~213 dpi
    ncol = random.randint(10, 15)
    margin_x, margin_y = int(W * 0.07), int(H * 0.07)
    pitch = (W - 2 * margin_x) / ncol
    size = int(pitch * random.uniform(0.42, 0.55))
    fpath = R.pick_font()
    words = ' '.join(random.choice(pas) for _ in range(6)).split(' ')
    if random.random() < 0.5: random.shuffle(words)
    if fixed_words:
        words = fixed_words; ncol = random.randint(6, 9); pitch = (W - 2 * margin_x) / ncol
        size = int(pitch * random.uniform(0.35, 0.45))
    wi = 0
    ink_page = np.zeros((H, W), np.uint8)
    cols = []
    maxlen = H - 2 * margin_y
    for c in range(ncol):
        L = int(maxlen * (random.uniform(0.35, 1.0) if c == ncol - 1 else random.uniform(0.8, 1.0)))
        # add words until rendered length exceeds L
        cw = []
        if fixed_words and wi >= len(words): break
        while True:
            if fixed_words and wi >= len(words): break
            cand = cw + [words[wi % len(words)]]
            img, spans, _ = R.render_words(cand, size=size, fpath=fpath)
            if img.shape[1] > L and cw: break
            cw = cand; wi += 1
            if img.shape[1] > L: break
        random.seed(5000 + idx * 31 + c)
        img, spans, text = R.render_words(cw, size=size, fpath=fpath)
        img, spans = R.handwriting(img, spans, strong=not neat)
        v = cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)      # horizontal -> vertical (text top->bottom)
        # after CW rotation: horizontal x -> vertical y ; original row r -> column (h-1-r)
        ys, xs = np.where(v > 60)
        if len(ys) == 0: continue
        v = v[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        y_off = ys.min()
        cx = int(margin_x + (c + 0.5) * pitch + random.uniform(-0.08, 0.08) * pitch)
        x0 = max(0, cx - v.shape[1] // 2); y0 = margin_y + random.randint(-10, 10)
        hh = min(v.shape[0], H - y0); ww = min(v.shape[1], W - x0)
        ink_page[y0:y0 + hh, x0:x0 + ww] = np.maximum(ink_page[y0:y0 + hh, x0:x0 + ww], v[:hh, :ww])
        wboxes = []
        for (a, b), w in zip(spans, text.split(' ')):
            ya, yb = y0 + a - y_off, y0 + b - y_off
            wboxes.append({'trad': w, 'y0': int(max(y0, ya)), 'y1': int(min(y0 + hh, yb))})
        cols.append({'bbox': [int(x0), int(y0), int(ww), int(hh)], 'trad': text, 'words': wboxes})
    gray = R.compose(ink_page, R.paper(H, W, random.uniform(185, 245)))
    # perspective onto a darker desk background
    BW, BH = int(W * 1.25), int(H * 1.2)
    desk = np.full((BH, BW), random.uniform(40, 130), np.float32) + cv2.GaussianBlur(np.random.randn(BH, BW).astype(np.float32), (0, 0), 8) * 15
    j = lambda: random.uniform(-0.04, 0.04)
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
    ox, oy = (BW - W) / 2, (BH - H) / 2
    dst = np.float32([[ox + j() * W, oy + j() * H], [ox + W + j() * W, oy + j() * H], [ox + W + j() * W, oy + H + j() * H], [ox + j() * W, oy + H + j() * H]])
    Mx = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(gray, Mx, (BW, BH), borderValue=-1)
    photo = np.where(warped < 0, desk, warped)
    photo = R.photo_noise(photo)
    photo = cv2.resize(photo, (BW * 3 // 4, BH * 3 // 4), interpolation=cv2.INTER_AREA)
    s = 0.75
    name = f'{prefix}_{idx:03d}'
    cv2.imwrite(os.path.join(out, name + '.jpg'), photo, [cv2.IMWRITE_JPEG_QUALITY, 85])
    cv2.imwrite(os.path.join(out, name + '_flat.png'), np.clip(gray, 0, 255).astype(np.uint8))
    gt = {'image': name + '.jpg', 'flat': name + '_flat.png', 'flat_size': [W, H], 'corners': (dst * s).tolist(),
          'columns': cols, 'trad': ' '.join(c['trad'] for c in cols)}
    json.dump(gt, open(os.path.join(out, name + '.json'), 'w', encoding='utf8'), ensure_ascii=False)

if __name__ == '__main__':
    out = os.path.join(R.ROOT, 'model/synth/pages'); os.makedirs(out, exist_ok=True)
    lex, pas, ex = R.load_text()
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 50
    if len(sys.argv) > 2 and sys.argv[2] == 'demo':
        import csv
        demo = [r for r in csv.DictReader(open(os.path.join(R.ROOT, 'shared/passages.csv'), encoding='utf8')) if r['id'] == 'DEMO'][0]['trad'].split(' ')
        out = os.path.join(R.ROOT, 'model/synth/demo_pages'); os.makedirs(out, exist_ok=True)
        for i in range(n): make_page(100 + i, lex, pas, out, fixed_words=demo, neat=(i % 2 == 0), prefix='demo')
    else:
        for i in range(n): make_page(i, lex, pas, out)
    print('done', n)
