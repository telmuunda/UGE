"""model/eval_figure.png: annotated page (word boxes) from a browser eval result. brand: pine/saffron/ember/mist"""
import json, sys, base64, io, re
from PIL import Image, ImageDraw, ImageFont
ROOT = '/home/claude/uge'
PINE, SAFF, EMBER, MIST, INK = '#0F5C55', '#F4A621', '#9A4308', '#F2F5EF', '#1b2a28'
src = sys.argv[1] if len(sys.argv) > 1 else f'{ROOT}/model/webtest/last_lexicon.json'
idx = int(sys.argv[2]) if len(sys.argv) > 2 else 0
title = sys.argv[3] if len(sys.argv) > 3 else 'Synthetic held-out page'
D = json.load(open(src)); r = D['pages'][idx]
g = json.load(open(r['file']))
NN, MVS = ' ', '᠎'
norm = lambda s: re.sub('[\u180b-\u180d\u200c\u200d]', '', s.replace(MVS, NN).replace('\u1889', '\u182d').replace('\u1888', '\u182c')).strip()
page = Image.open(io.BytesIO(base64.b64decode(r['pageImage'].split(',')[1]))).convert('RGB')
# GT words by position (column-major, top->bottom) for correct/incorrect colouring
gt_words = [norm(w) for c in g['columns'] for w in c['trad'].split(' ')]
gt_set = {}
for w in gt_words: gt_set[w] = gt_set.get(w, 0) + 1
F = '/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf'
def font(sz, wt=600):
    f = ImageFont.truetype(F, sz)
    try: f.set_variation_by_axes([wt])
    except Exception: pass
    return f
S = 0.5
pw, ph = int(page.width * S), int(page.height * S)
page = page.resize((pw, ph))
W, H = pw + 80 + 520, ph + 200
im = Image.new('RGB', (W, H), MIST); d = ImageDraw.Draw(im)
ox, oy = 40, 130
im.paste(page, (ox, oy))
# viewfinder corners (saffron)
L = 40
for (x, y, sx, sy) in [(ox, oy, 1, 1), (ox + pw, oy, -1, 1), (ox, oy + ph, 1, -1), (ox + pw, oy + ph, -1, -1)]:
    d.line([(x, y), (x + sx * L, y)], fill=SAFF, width=6); d.line([(x, y), (x, y + sy * L)], fill=SAFF, width=6)
ok = bad = 0
for c in r['cols']:
    for w in c['words']:
        b = w['bbox']; t = norm(w['trad'])
        good = gt_set.get(t, 0) > 0
        if good: gt_set[t] -= 1; ok += 1
        else: bad += 1
        x0, y0 = ox + b['x'] * S, oy + b['y'] * S
        d.rectangle([x0, y0, x0 + b['w'] * S, y0 + b['h'] * S], outline=PINE if good else EMBER, width=2 if good else 3)
d.text((40, 30), 'ҮГЭ — handwritten Mongol bichig → Cyrillic', font=font(34, 700), fill=PINE)
d.text((40, 78), title + f' · {len(r["cols"])} columns found · page {r["ms"] / 1000:.1f} s in browser (WASM)', font=font(20, 500), fill=INK)
# right panel: recognised text (Cyrillic) per column
px = ox + pw + 40; py = oy
d.text((px, py), 'Recognised (Cyrillic)', font=font(24, 700), fill=PINE); py += 40
fs = font(17, 500)
for i, c in enumerate(r['cols'][:14]):
    line = f'{i + 1:>2}. ' + ' '.join(w.get('cyr', '') for w in c['words'])
    # wrap
    words = line.split(' '); cur = ''
    for w in words:
        if d.textlength(cur + ' ' + w, font=fs) > 480: d.text((px, py), cur, font=fs, fill=INK); py += 24; cur = '    ' + w
        else: cur = (cur + ' ' + w).strip() if cur else w
    d.text((px, py), cur, font=fs, fill=INK); py += 30
    if py > oy + ph - 120: break
ly = oy + ph - 70
d.rectangle([px, ly, px + 26, ly + 18], outline=PINE, width=3); d.text((px + 36, ly - 2), f'word correct ({ok})', font=font(18), fill=INK)
d.rectangle([px, ly + 32, px + 26, ly + 50], outline=EMBER, width=3); d.text((px + 36, ly + 30), f'word wrong ({bad})', font=font(18), fill=INK)
im.save(f'{ROOT}/model/eval_figure.png')
print('saved', ok, bad)
