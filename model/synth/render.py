"""Synthetic handwriting-like Mongolian column renderer.
Mongolian vertical text == horizontal Mongolian text rotated 90deg CW, so a column
rotated 90deg CCW (model input) is exactly a horizontal raqm rendering."""
import glob, os, random, re, csv, io, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from skimage.morphology import skeletonize

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
FONTS = sorted(glob.glob(os.path.join(ROOT, 'model/fonts/*.ttf')))
NN, MVS = ' ', '᠎'
_font_cache = {}

def font(path, size):
    k = (path, size)
    if k not in _font_cache:
        _font_cache[k] = ImageFont.truetype(path, size, layout_engine=ImageFont.Layout.RAQM)
    return _font_cache[k]

def pick_font():
    # Noto weighted x2
    w = [2.0 if 'Noto' in f else 1.0 for f in FONTS]
    return random.choices(FONTS, w)[0]

def gk(s):
    return s.replace('\u1889', 'ᠭ').replace('\u1888', 'ᠬ')

def fix_mvs(s):
    return re.sub(MVS + '(?![ᠠᠡ](?:$|[᠎  ]))', NN, s)

def load_text():
    lex = [gk(r['trad']) for r in csv.DictReader(open(os.path.join(ROOT, 'shared/lexicon.csv'), encoding='utf8'))]
    pas = [gk(r['trad']) for r in csv.DictReader(open(os.path.join(ROOT, 'shared/passages.csv'), encoding='utf8'))]
    extra = []
    p = os.path.join(ROOT, 'model/lex/extra_trad.txt')
    if os.path.exists(p):
        extra = [fix_mvs(l.strip()) for l in open(p, encoding='utf8') if l.strip() and ' ' not in l.strip() and all(0x1820 <= ord(c) <= 0x1842 or c in '\u180b\u180c\u180d\u180e\u202f' for c in l.strip())]
    return lex, pas, extra

def sample_words(lex, pas, extra, nmin=1, nmax=6):
    r = random.random()
    if r < 0.4:  # passage snippet (keeps punctuation attached)
        ws = random.choice(pas).split(' ')
        n = random.randint(nmin, nmax); s = random.randint(0, max(0, len(ws) - n))
        return ws[s:s + n]
    n = random.randint(nmin, nmax)
    out = []
    for _ in range(n):
        out.append(random.choice(lex) if (random.random() < 0.65 or not extra) else random.choice(extra))
    # lexicon entries may contain spaces (multi-token) -> split
    return ' '.join(out).split(' ')

def render_words(words, size=None, fpath=None):
    """Render words horizontally (ink=255 on 0), random inter-word gaps.
    returns img uint8 HxW, list of (x0,x1) per word, text string."""
    fpath = fpath or pick_font()
    size = size or random.randint(34, 56)
    f = font(fpath, size)
    asc, desc = f.getmetrics()
    H = asc + desc + size // 2
    pieces, spans, x = [], [], 0
    for i, w in enumerate(words):
        bb = f.getbbox(w)
        ww = max(1, bb[2] - min(0, bb[0]) + 4)
        im = Image.new('L', (ww, H), 0)
        ImageDraw.Draw(im).text((2 - min(0, bb[0]), size // 4), w, font=f, fill=255)
        a = np.array(im)
        cols = np.where(a.max(0) > 0)[0]
        if len(cols): a = a[:, cols[0]:cols[-1] + 1]
        if i: x += int(size * random.uniform(0.25, 1.1))  # uneven word gaps
        pieces.append((x, a)); spans.append((x, x + a.shape[1])); x += a.shape[1]
    img = np.zeros((H, x + 1), np.uint8)
    for x0, a in pieces: img[:, x0:x0 + a.shape[1]] = np.maximum(img[:, x0:x0 + a.shape[1]], a)
    return img, spans, ' '.join(words)

def pen_redraw(img):
    """skeletonize + redraw: round pen (ballpoint/marker) or flat anisotropic brush (calligraphy)"""
    sk = skeletonize(img > 127).astype(np.uint8) * 255
    if random.random() < 0.25:   # flat brush: thick across one direction, thin across the other
        a, b = random.randint(2, 5), 1
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * b + 1, 2 * a + 1) if random.random() < 0.7 else (2 * a + 1, 2 * b + 1))
        out = cv2.dilate(sk, k)
        return cv2.GaussianBlur(out, (3, 3), 0.8)
    r = random.choice([1, 1, 1, 2, 2, 2, 3, 4])
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    out = cv2.dilate(sk, k)
    return cv2.GaussianBlur(out, (3, 3), 0.7)

def elastic(img, alpha=None, sigma=None):
    h, w = img.shape
    alpha = alpha if alpha is not None else random.uniform(1.0, 4.5)
    sigma = sigma or random.uniform(5, 9)
    dx = cv2.GaussianBlur((np.random.rand(h, w).astype(np.float32) * 2 - 1), (0, 0), sigma) * alpha * sigma
    dy = cv2.GaussianBlur((np.random.rand(h, w).astype(np.float32) * 2 - 1), (0, 0), sigma) * alpha * sigma
    xx, yy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv2.remap(img, xx + dx, yy + dy, cv2.INTER_LINEAR, borderValue=0)

def wobble_shear(img, spans):
    """baseline wobble (vertical sinus offset along text) + shear (slant of vertical column)"""
    h, w = img.shape
    pad = h // 3
    img = cv2.copyMakeBorder(img, pad, pad, pad, pad, cv2.BORDER_CONSTANT, 0)
    H, W = img.shape
    amp = random.uniform(0, 0.08) * h; per = random.uniform(150, 600); ph = random.uniform(0, 6.28)
    sh = math.tan(math.radians(random.uniform(-8, 8)))
    drift = random.uniform(-0.04, 0.04)  # whole column slightly slanted
    xx, yy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    off = amp * np.sin(xx / per * 6.28 + ph) + drift * (xx - W / 2)
    mx = xx + sh * (yy - H / 2)
    my = yy + off
    out = cv2.remap(img, mx, my, cv2.INTER_LINEAR, borderValue=0)
    return out, [(a + pad, b + pad) for a, b in spans]

def thickness(img):
    r = random.random()
    if r < 0.25: return cv2.dilate(img, np.ones((2, 2), np.uint8))
    if r < 0.4: return cv2.erode(img, np.ones((2, 2), np.uint8))
    return img

def handwriting(img, spans, strong=True):
    if random.random() < 0.6: img = pen_redraw(img)
    else: img = thickness(img)
    if strong or random.random() < 0.5: img = elastic(img)
    img, spans = wobble_shear(img, spans)
    return img, spans

def paper(h, w, base=None):
    base = base if base is not None else random.uniform(150, 245)
    noise = cv2.GaussianBlur(np.random.randn(h, w).astype(np.float32), (0, 0), random.uniform(1, 6)) * random.uniform(2, 10)
    gx = np.linspace(-1, 1, w)[None, :] * random.uniform(-25, 25)
    gy = np.linspace(-1, 1, h)[:, None] * random.uniform(-25, 25)
    p = base + noise + gx + gy
    if random.random() < 0.3:  # ruled / grid lines faint
        step = random.randint(25, 60); c = random.uniform(10, 35)
        if random.random() < 0.5: p[::step, :] -= c
        else: p[:, ::step] -= c
    return p

def compose(ink, bg=None):
    """ink uint8 (255=ink) -> grayscale photo float"""
    h, w = ink.shape
    bgp = paper(h, w) if bg is None else bg
    inkv = random.uniform(10, 90)
    a = ink.astype(np.float32) / 255 * random.uniform(0.75, 1.0)
    g = bgp * (1 - a) + inkv * a
    return g

def photo_noise(g):
    if random.random() < 0.5:  # shadow
        h, w = g.shape
        m = np.ones((h, w), np.float32)
        x0 = random.randint(0, w); ang = random.uniform(-1, 1)
        xx, yy = np.meshgrid(np.arange(w), np.arange(h))
        m[(xx - x0 - ang * yy) > 0] = random.uniform(0.55, 0.9)
        m = cv2.GaussianBlur(m, (0, 0), random.uniform(3, 20))
        g = g * m
    if random.random() < 0.5: g = cv2.GaussianBlur(g, (0, 0), random.uniform(0.3, 1.4))
    g = g + np.random.randn(*g.shape) * random.uniform(0, 8)
    g = np.clip(g, 0, 255).astype(np.uint8)
    if random.random() < 0.7:
        q = random.randint(25, 90)
        _, enc = cv2.imencode('.jpg', g, [cv2.IMWRITE_JPEG_QUALITY, q]); g = cv2.imdecode(enc, 0)
    return g

def maxfilter(a, k):
    # separable max filter, window k (odd), edge-clamped  (mirrored in TS)
    r = k // 2
    p = np.pad(a, ((0, 0), (r, r)), mode='edge')
    o = np.max(np.stack([p[:, i:i + a.shape[1]] for i in range(k)]), 0)
    p = np.pad(o, ((r, r), (0, 0)), mode='edge')
    return np.max(np.stack([p[i:i + a.shape[0], :] for i in range(k)]), 0)

def boxblur(a, k):
    r = k // 2
    p = np.pad(a, ((0, 0), (r, r)), mode='edge'); c = np.cumsum(np.pad(p, ((0, 0), (1, 0))), 1)
    o = (c[:, k:] - c[:, :-k]) / k
    p = np.pad(o, ((r, r), (0, 0)), mode='edge'); c = np.cumsum(np.pad(p, ((1, 0), (0, 0))), 0)
    return (c[k:, :] - c[:-k, :]) / k

def to_model_input(gray, H=64):
    """SAME as browser (app/src/recognizer/preprocess): resize to H=64 (area),
    background = boxblur(maxfilter(gray,15),15), ink = 1 - gray/bg, scaled by 99th pct."""
    h, w = gray.shape
    nw = min(2048, max(8, int(round(w * H / h))))
    g = cv2.resize(gray.astype(np.float32), (nw, H), interpolation=cv2.INTER_AREA)
    bg = boxblur(maxfilter(g, 15), 15)
    ink = np.clip(1.0 - g / np.maximum(bg, 1.0), 0, 1)
    hi = max(np.percentile(ink, 99), 0.15)
    return np.clip(ink / hi, 0, 1)

LETTERS = set(chr(c) for c in range(0x1820, 0x1843))
def label_norm(s):
    """label alphabet: letters + NNBSP (also for MVS) + space + ᠂ ᠃ ; FVS/ZWJ removed"""
    s = gk(s).replace(MVS, NN)
    s = re.sub('[\u180b-\u180d\u200d\u200c]', '', s)
    return s

def make_sample(lex, pas, extra, nmin=1, nmax=6):
    words = sample_words(lex, pas, extra, nmin, nmax)
    ink, spans, text = render_words(words)
    ink, spans = handwriting(ink, spans)
    # crop like a column segmenter would: ink bbox + random margin
    ys, xs = np.where(ink > 60)
    if len(ys) == 0: return None
    h = ys.max() - ys.min()
    mt = int(h * random.uniform(0.02, 0.25)); mb = int(h * random.uniform(0.02, 0.25))
    ml = random.randint(0, 25); mr = random.randint(0, 25)
    y0 = max(0, ys.min() - mt); y1 = min(ink.shape[0], ys.max() + mb + 1)
    x0 = max(0, xs.min() - ml); x1 = min(ink.shape[1], xs.max() + mr + 1)
    ink = ink[y0:y1, x0:x1]
    g = photo_noise(compose(ink))
    x = to_model_input(g)
    return (x * 255).astype(np.uint8), label_norm(text)
