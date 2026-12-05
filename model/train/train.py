import os, sys, time, json, math, random, pickle, argparse
import numpy as np, torch, torch.nn as nn
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'synth'))
import render as R
from net import CRNN
MD = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CK = os.path.join(MD, 'ckpt')

def build_charset():
    p = os.path.join(MD, 'charset.json')
    if os.path.exists(p): return json.load(open(p, encoding='utf8'))['chars']
    lex, pas, ex = R.load_text()
    s = set()
    for t in lex + pas + ex: s |= set(R.label_norm(t))
    chars = sorted(s - {' '}) + [' ']
    json.dump({'blank': 0, 'chars': chars, 'space': ' ', 'nnbsp': R.NN,
               'note': 'index i+1 in logits = chars[i]; 0 = CTC blank. MVS mapped to NNBSP, FVS stripped in labels.'},
              open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
    return chars

class Stream(torch.utils.data.IterableDataset):
    def __init__(self, chars, bs, real=None): self.c = {ch: i + 1 for i, ch in enumerate(chars)}; self.bs = bs; self.real = real
    def __iter__(self):
        wi = torch.utils.data.get_worker_info(); seed = (wi.id if wi else 0) + int(time.time() * 1000) % 100000
        random.seed(seed); np.random.seed(seed % (2**31))
        lex, pas, ex = R.load_text()
        while True:
            items = []
            while len(items) < self.bs:
                if self.real and random.random() < 0.5:
                    x, t = random.choice(self.real); x = R_aug_real(x)
                else:
                    s = R.make_sample(lex, pas, ex)
                    if s is None: continue
                    x, t = s
                t = ''.join(ch for ch in t if ch in self.c)
                if not t or x.shape[1] // 4 < 2 * len(t) + 1: continue
                items.append((x, t))
            yield collate(items, self.c)

def R_aug_real(x):
    # light aug for real crops (already normalised uint8 H=64)
    import cv2
    if random.random() < 0.5:
        w = int(x.shape[1] * random.uniform(0.85, 1.15)); x = cv2.resize(x, (max(8, w), 64))
    return x

def collate(items, cmap):
    W = max(x.shape[1] for x, _ in items); W = (W + 3) // 4 * 4
    X = np.zeros((len(items), 1, 64, W), np.float32)
    for i, (x, _) in enumerate(items): X[i, 0, :, :x.shape[1]] = x / 255.0
    tg = [cmap[ch] for _, t in items for ch in t]
    il = [x.shape[1] // 4 for x, _ in items]; tl = [len(t) for _, t in items]
    return torch.from_numpy(X), torch.tensor(tg), torch.tensor(il), torch.tensor(tl), [t for _, t in items]

def greedy(logits, chars):
    out = []
    for b in range(logits.shape[1]):
        p = logits[:, b].argmax(-1).tolist(); s = []; prev = 0
        for k in p:
            if k != prev and k != 0: s.append(chars[k - 1])
            prev = k
        out.append(''.join(s))
    return out

def lev(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[len(b)]

def valset(n=300):
    p = os.path.join(CK, 'val.pkl')
    if os.path.exists(p): return pickle.load(open(p, 'rb'))
    random.seed(12345); np.random.seed(12345)
    lex, pas, ex = R.load_text(); v = []
    while len(v) < n:
        s = R.make_sample(lex, pas, ex)
        if s: v.append(s)
    pickle.dump(v, open(p, 'wb')); return v

def evaluate(m, val, chars, cmap):
    m.eval(); E = N = 0; wc = wn = 0
    with torch.no_grad():
        for i in range(0, len(val), 16):
            items = [(x, ''.join(c for c in t if c in cmap)) for x, t in val[i:i + 16]]
            X, _, il, _, ts = collate(items, cmap)
            pr = greedy(m(X), chars)
            for p, t in zip(pr, ts):
                E += lev(p, t); N += len(t)
                pw, tw = p.split(' '), t.split(' '); wn += len(tw); wc += sum(1 for a, b in zip(pw, tw) if a == b)
    m.train(); return E / max(N, 1), wc / max(wn, 1)

def lr_at(step, total, base):
    if step < 500: return base * (step + 1) / 500
    return 1e-5 + 0.5 * (base - 1e-5) * (1 + math.cos(math.pi * min(1.0, step / total)))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--minutes', type=float, default=9.0)
    ap.add_argument('--total', type=int, default=24000)
    ap.add_argument('--bs', type=int, default=16)
    ap.add_argument('--lr', type=float, default=1e-3)
    ap.add_argument('--real', default='')
    ap.add_argument('--tag', default='last')
    a = ap.parse_args()
    torch.set_num_threads(2)
    chars = build_charset(); cmap = {c: i + 1 for i, c in enumerate(chars)}
    m = CRNN(len(chars) + 1)
    opt = torch.optim.AdamW(m.parameters(), lr=a.lr, weight_decay=1e-4)
    step = 0; best = 9.0
    ck = os.path.join(CK, a.tag + '.pt')
    ap_init = os.path.join(CK, 'best.pt')
    if not os.path.exists(ck) and os.path.exists(ap_init):
        s = torch.load(ap_init, weights_only=False); m.load_state_dict(s['model']); step = s['step']; best = 9.0
        print('init from best.pt step', step)
    if os.path.exists(ck):
        s = torch.load(ck, weights_only=False); m.load_state_dict(s['model']); opt.load_state_dict(s['opt']); step = s['step']; best = s.get('best', 9.0)
    real = pickle.load(open(a.real, 'rb')) if a.real else None
    val = valset()
    dl = torch.utils.data.DataLoader(Stream(chars, a.bs, real), batch_size=None, num_workers=1, prefetch_factor=4)
    ctc = nn.CTCLoss(blank=0, zero_infinity=True)
    t0 = time.time(); tl = 0; n = 0; lastck = time.time()
    log = open(os.path.join(CK, 'train.log'), 'a')
    for X, tg, il, tln, _ in dl:
        for g in opt.param_groups: g['lr'] = lr_at(step, a.total, a.lr)
        y = m(X).log_softmax(-1)
        loss = ctc(y, tg, il, tln)
        opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(m.parameters(), 5); opt.step()
        step += 1; tl += loss.item(); n += 1
        if step % 200 == 0:
            print(f'step {step} loss {tl / n:.3f} lr {lr_at(step, a.total, a.lr):.2e} {time.strftime("%H:%M")}', file=log, flush=True); tl = n = 0
        done = time.time() - t0 > a.minutes * 60
        if step % 1000 == 0 or done or time.time() - lastck > 300:
            msg = ''
            if step % 1000 == 0 or done:
                cer, wacc = evaluate(m, val, chars, cmap); msg = f'VAL step {step} cer {cer:.4f} wacc {wacc:.3f}'
                print(msg, file=log, flush=True)
                if cer < best:
                    best = cer; torch.save({'model': m.state_dict(), 'step': step, 'cer': cer}, os.path.join(CK, 'best.pt'))
            torch.save({'model': m.state_dict(), 'opt': opt.state_dict(), 'step': step, 'best': best}, ck + '.tmp'); os.replace(ck + '.tmp', ck)
            lastck = time.time()
        if done: break
    print('exit step', step, file=log, flush=True)

if __name__ == '__main__': main()
