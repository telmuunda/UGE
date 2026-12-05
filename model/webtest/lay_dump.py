import sys, cv2, numpy as np, json
for src in sys.argv[1:]:
    im = cv2.imread(src, cv2.IMREAD_COLOR); h, w = im.shape[:2]; s = min(1, 1600 / max(h, w))
    im = cv2.resize(im, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    rgba = cv2.cvtColor(im, cv2.COLOR_BGR2RGBA)
    name = src.split('/')[-1].rsplit('.', 1)[0]
    open(f'lay/{name}.rgba', 'wb').write(rgba.tobytes()); json.dump({'w': rgba.shape[1], 'h': rgba.shape[0]}, open(f'lay/{name}.json', 'w'))
