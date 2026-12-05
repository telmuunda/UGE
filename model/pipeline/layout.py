"""Classical page pipeline prototype: flatten -> Sauvola -> column segmentation.
Written with plain array ops so it ports 1:1 to app/src/recognizer/layout.ts."""
import numpy as np, cv2

A5 = (1240, 1748)

def order_quad(p):
    s = p.sum(1); d = np.diff(p, axis=1)[:, 0]
    return np.float32([p[np.argmin(s)], p[np.argmin(d)], p[np.argmax(s)], p[np.argmax(d)]])

def quad_area(q):
    x, y = q[:, 0], q[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1)))

def find_page_quad(gray):
    """largest bright quadrilateral (paper on darker desk). Tries Otsu, then lower thresholds
    (shadowed paper). returns 4x2 in input coords or None"""
    h, w = gray.shape; sc = 600 / max(h, w)
    g = cv2.resize(gray, (int(w * sc), int(h * sc)), interpolation=cv2.INTER_AREA)
    g = cv2.blur(g.astype(np.float32), (5, 5))
    t0, _ = cv2.threshold(g.astype(np.uint8), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    for t in [t0 - 15 * k for k in range(8)]:
        if t < 30: break
        b = (g > t).astype(np.uint8)
        b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(b, 8)
        if n < 2: continue
        k = 1 + int(np.argmax(st[1:, 4])); area = st[k, 4]
        if area < 0.25 * g.size or area > 0.97 * g.size: continue
        ys, xs = np.nonzero(lab == k)
        q = order_quad(np.stack([xs, ys], 1).astype(np.float32))
        q[1, 0] += 1; q[2] += 1; q[3, 1] += 1
        if area / max(quad_area(q), 1) < 0.85: continue
        return q / sc
    return None

def flatten(gray):
    q = find_page_quad(gray)
    if q is None: return gray.copy(), None
    W, H = A5
    M = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [W, 0], [W, H], [0, H]]))
    return cv2.warpPerspective(gray, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), q

def sauvola(gray, win=41, k=0.2, R=128.0):
    g = gray.astype(np.float64)
    m = cv2.boxFilter(g, -1, (win, win), borderType=cv2.BORDER_REPLICATE)
    m2 = cv2.boxFilter(g * g, -1, (win, win), borderType=cv2.BORDER_REPLICATE)
    sd = np.sqrt(np.maximum(m2 - m * m, 0))
    t = m * (1 + k * (sd / R - 1))
    return (g < t) & (g < m - 8)          # ink=True; second term suppresses flat-paper noise

def remove_lines(ink):
    """erase long horizontal (>12% width) and very long vertical (>30% height) ink runs (ruled paper)"""
    H, W = ink.shape; out = ink.copy(); Lh = max(120, round(0.12 * W)); Lv = round(0.3 * H)
    def runs(v):
        d = np.diff(np.concatenate([[0], v.astype(np.int8), [0]])); return zip(np.where(d == 1)[0], np.where(d == -1)[0])
    for y in range(H):
        for a, b in runs(ink[y]):
            if b - a >= Lh: out[y, a:b] = False
    for x in range(W):
        for a, b in runs(ink[:, x]):
            if b - a >= Lv: out[a:b, x] = False
    return out

def components(ink, vk, hk=3):
    H, W = ink.shape
    d = cv2.dilate(ink.astype(np.uint8), np.ones((vk, hk), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(d, 8)
    comps = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 40 or h < 8: continue
        if x <= 2 or x + w >= W - 2 or y <= 2 or y + h >= H - 2:   # touches border -> page edge junk
            if w < 0.02 * W or h > 0.9 * H: continue
        comps.append((x, x + w, y, y + h))
    return comps

def segment_columns(ink0):
    """ink bool HxW -> list of dicts {x0,x1,y0,y1,slope} left->right (mirrors app/src/recognizer/layout.ts).
    word-level components (small vertical dilation), chained into columns by a running line fit."""
    H, W = ink0.shape
    ink = ink0.copy(); bx, by = round(0.015 * W), round(0.01 * H)
    ink[:, :bx] = False; ink[:, W - bx:] = False; ink[:by] = False; ink[H - by:] = False
    comps = components(ink, max(9, H // 70))
    if not comps: return []
    widths = sorted(c[1] - c[0] for c in comps); mw = widths[len(widths) // 2]
    comps = [c for c in comps if c[1] - c[0] <= 4 * mw]   # shadows / page edges
    comps.sort(key=lambda c: -(c[3] - c[2]))           # big pieces first seed columns
    cols = []
    for c in comps:
        cx, cy = (c[0] + c[1]) / 2, (c[2] + c[3]) / 2
        best, bd = None, 1e9
        for col in cols:
            px = col['a'] * cy + col['b']
            dd = abs(px - cx)
            if dd < 0.8 * mw and dd < bd: best, bd = col, dd
        if best is None:
            cols.append({'m': [c], 'a': 0.0, 'b': cx})
        else:
            best['m'].append(c)
            m = best['m']
            if len(m) >= 3:
                ys = np.array([(q[2] + q[3]) / 2 for q in m]); xs = np.array([(q[0] + q[1]) / 2 for q in m])
                wt = np.array([q[3] - q[2] for q in m], float)
                ym = (ys * wt).sum() / wt.sum(); xm = (xs * wt).sum() / wt.sum()
                var = (wt * (ys - ym) ** 2).sum()
                a = float(np.clip((wt * (ys - ym) * (xs - xm)).sum() / var, -0.15, 0.15)) if var > 0 else 0.0
                best['a'], best['b'] = a, xm - a * ym
            else:
                best['b'] = np.mean([(q[0] + q[1]) / 2 for q in m])
    # merge pass: two chains whose centre lines nearly coincide (split column)
    def stats(m):
        xs = np.array([(q[0] + q[1]) / 2 for q in m]); ys = np.array([(q[2] + q[3]) / 2 for q in m])
        ws = np.array([q[1] - q[0] for q in m]); hs = np.array([q[3] - q[2] for q in m], float)
        return (xs * hs).sum() / hs.sum(), (ys * hs).sum() / hs.sum(), float(np.median(ws))
    changed = True
    while changed:
        changed = False
        for i in range(len(cols)):
            for j in range(i + 1, len(cols)):
                xi, yi, wi = stats(cols[i]['m']); xj, yj, wj = stats(cols[j]['m'])
                a = (cols[i]['a'] + cols[j]['a']) / 2
                d = abs((xi - a * yi) - (xj - a * yj))       # compare at y=0 along slant
                if d < 0.45 * max(wi, wj):
                    cols[i]['m'] += cols[j]['m']; del cols[j]; changed = True; break
            if changed: break
    out = []
    for col in cols:
        m = col['m']
        x0 = min(q[0] for q in m); x1 = max(q[1] for q in m); y0 = min(q[2] for q in m); y1 = max(q[3] for q in m)
        if y1 - y0 < H * 0.04 and len(m) < 2: continue
        slope = 0.0
        if len(m) >= 4:
            ys = np.array([(q[2] + q[3]) / 2 for q in m]); xs = np.array([(q[0] + q[1]) / 2 for q in m]); wt = np.array([q[3] - q[2] for q in m], float)
            ym, xm = (ys * wt).sum() / wt.sum(), (xs * wt).sum() / wt.sum(); den = (wt * (ys - ym) ** 2).sum()
            slope = float(np.clip((wt * (ys - ym) * (xs - xm)).sum() / den, -0.08, 0.08)) if den > 0 else 0.0
        out.append({'x0': int(x0), 'x1': int(x1), 'y0': int(y0), 'y1': int(y1), 'slope': slope})
    # stacked pieces of one column (same x band, disjoint y) -> merge
    again = True
    while again:
        again = False
        for i in range(len(out)):
            for j in range(i + 1, len(out)):
                A, B = out[i], out[j]
                ox = min(A['x1'], B['x1']) - max(A['x0'], B['x0']); oy = min(A['y1'], B['y1']) - max(A['y0'], B['y0'])
                if ox >= 0.5 * min(A['x1'] - A['x0'], B['x1'] - B['x0']) and oy <= 0.1 * min(A['y1'] - A['y0'], B['y1'] - B['y0']):
                    la, lb = A['y1'] - A['y0'], B['y1'] - B['y0']
                    out[i] = {'x0': min(A['x0'], B['x0']), 'x1': max(A['x1'], B['x1']), 'y0': min(A['y0'], B['y0']), 'y1': max(A['y1'], B['y1']), 'slope': (A['slope'] * la + B['slope'] * lb) / (la + lb)}
                    del out[j]; again = True; break
            if again: break
    if out:
        lens = sorted(c['y1'] - c['y0'] for c in out); med = lens[len(lens) // 2]
        cw = sorted(c['x1'] - c['x0'] for c in out); medw = cw[len(cw) // 2]
        out = [c for c in out if c['y1'] - c['y0'] >= 0.12 * med and c['x1'] - c['x0'] <= 3 * medw]
    out.sort(key=lambda c: (c['x0'] + c['x1']) / 2)
    return out

def crop_column(gray, col, pad=6):
    """deskewed strip: sample rows along x = xc(y) = cx + slope*(y - ymid)"""
    H, W = gray.shape
    w = col['x1'] - col['x0'] + 2 * pad; hh = col['y1'] - col['y0'] + 2 * pad
    w_eff = int(w - abs(col['slope']) * (col['y1'] - col['y0']))  # width without slant
    w_eff = max(w_eff, int(w * 0.5))
    ym = (col['y0'] + col['y1']) / 2; cx = (col['x0'] + col['x1']) / 2
    ys = np.arange(col['y0'] - pad, col['y1'] + pad, dtype=np.float32)
    xs = np.arange(w_eff, dtype=np.float32) - w_eff / 2
    mx = (cx + col['slope'] * (ys[:, None] - ym)) + xs[None, :]
    my = np.repeat(ys[:, None], w_eff, 1)
    return cv2.remap(gray, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

def to_model_column(strip):
    """vertical strip (text top->bottom) -> rotate 90 CCW so text runs left->right"""
    return cv2.rotate(strip, cv2.ROTATE_90_COUNTERCLOCKWISE)


def word_segments(ink, col, w_eff):
    """split a column into words by vertical gaps along the slanted centre line -> [(y0,y1)]"""
    H, W = ink.shape; ym = (col['y0'] + col['y1']) / 2; cx = (col['x0'] + col['x1']) / 2; half = w_eff / 2
    prof = []
    for y in range(col['y0'], col['y1']):
        xc = cx + col['slope'] * (y - ym); prof.append(int(ink[y, max(0, round(xc - half)):min(W, round(xc + half))].sum()))
    min_gap = max(6, round(0.22 * w_eff)); segs = []; start = -1; last = -10**9
    for i, v in enumerate(prof):
        if v > 1:
            if start < 0: start = i
            elif i - last > min_gap: segs.append((start, last + 1)); start = i
            last = i
    if start >= 0: segs.append((start, last + 1))
    return [(a + col['y0'], b + col['y0']) for a, b in segs if b - a >= 4]
