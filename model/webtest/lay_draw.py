import sys, json, numpy as np, cv2
for name in sys.argv[1:]:
    o = json.load(open(f'lay/{name}.out.json')); pw, ph = o['pw'], o['ph']
    g = np.frombuffer(open(f'lay/{name}.page', 'rb').read(), np.uint8).reshape(ph, pw)
    im = cv2.cvtColor(g, cv2.COLOR_GRAY2BGR)
    for i, c in enumerate(o['cols']):
        ym = (c['y0'] + c['y1']) / 2; cx = (c['x0'] + c['x1']) / 2; hw = (c['x1'] - c['x0']) / 2 - abs(c['slope']) * (c['y1'] - c['y0']) / 2
        pts = [(cx + c['slope'] * (y - ym) + dx * hw, y) for y, dx in [(c['y0'], -1), (c['y0'], 1), (c['y1'], 1), (c['y1'], -1)]]
        cv2.polylines(im, [np.int32(pts)], True, (85, 92, 15), 4)
        cv2.putText(im, str(i + 1), (int(c['x0']), max(30, int(c['y0']) - 8)), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (33, 166, 244), 3)
        for wb in c.get('words', []):
            cv2.rectangle(im, (int(wb['x']), int(wb['y'])), (int(wb['x'] + wb['w']), int(wb['y'] + wb['h'])), (8, 67, 154), 2)
    cv2.imwrite(f'lay/{name}_overlay.jpg', cv2.resize(im, (pw // 2, ph // 2)))
