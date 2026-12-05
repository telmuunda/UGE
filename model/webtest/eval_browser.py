"""Run the REAL TS recognizer (app/src/recognizer/onnx.ts) in headless Chrome (WASM) on synthetic/real pages.
usage: eval_browser.py [n_pages] [mode auto|lexicon] [glob]"""
import sys, os, json, glob, re, subprocess, time, socket
from playwright.sync_api import sync_playwright
ROOT = '/home/claude/uge'; APP = f'{ROOT}/app'
n = int(sys.argv[1]) if len(sys.argv) > 1 else 10
mode = sys.argv[2] if len(sys.argv) > 2 else 'lexicon'
pat = sys.argv[3] if len(sys.argv) > 3 else f'{ROOT}/model/synth/pages/page_*.json'
NN, MVS = ' ', '᠎'
norm = lambda s: re.sub('[\u180b-\u180d\u200c\u200d]', '', s.replace(MVS, NN).replace('\u1889', '\u182d').replace('\u1888', '\u182c')).strip()
def lev(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[len(b)]
def wer_align(rec, gt):  # word-level edit distance -> correct words
    return len(gt) - lev(rec, gt) if False else None
def free_port():
    s = socket.socket(); s.bind(('', 0)); p = s.getsockname()[1]; s.close(); return p
port = free_port()
srv = subprocess.Popen(['npx', 'vite', '--port', str(port), '--strictPort', '--bypass-lock'], cwd=APP, stdout=open('/tmp/vite.log','w'), stderr=subprocess.STDOUT)
try:
    for _ in range(240):
        try:
            import urllib.request; urllib.request.urlopen(f'http://localhost:{port}/', timeout=1); break
        except Exception: time.sleep(0.5)
    files = sorted(glob.glob(pat))[:n]
    res = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = b.new_page(); pg.on('console', lambda m: m.type == 'error' and print('console:', m.text[:300]))
        pg.goto(f'http://localhost:{port}/')
        for jf in files:
            g = json.load(open(jf)); img = os.path.join(os.path.dirname(jf), g['image'])
            r = pg.evaluate('''async ([url, mode, withImg]) => {
                const m = await import('/src/recognizer/onnx.ts');
                m.setHint({ mode, passage: [], word: null });
                const im = new Image(); im.src = url; await im.decode();
                const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
                const t = performance.now(); const r = await m.recognizePage(c); const ms = performance.now() - t;
                return { ms, inner: m.lastDebug.ms, layoutMs: m.lastDebug.layoutMs, mode: m.lastDebug.mode, raw: m.lastDebug.raw,
                         cols: r.columns.map(c => ({ bbox: c.bbox, words: c.words.map(w => ({ trad: w.trad, cyr: w.cyrillic, conf: w.confidence, bbox: w.bbox, struck: !!w.struck })) })), dens: m.lastDebug.dens,
                         pageImage: withImg ? r.pageImage.toDataURL('image/jpeg', 0.85) : null };
            }''', [f'/@fs{img}', mode, len(res) < 3])
            r['file'] = jf; res.append(r)
            print(os.path.basename(jf), f"{r['ms']:.0f} ms (layout {r['layoutMs']})", len(r['cols']), 'cols', r['mode'], flush=True)
        b.close()
finally:
    srv.terminate(); subprocess.run(['pkill', '-f', f'vite --port {port}'])
json.dump({'pages': res}, open(f'{ROOT}/model/webtest/last_{mode}.json', 'w'), ensure_ascii=False)
# metrics
def iou1(a0, a1, b0, b1): return max(0, min(a1, b1) - max(a0, b0)) / max(1, max(a1, b1) - min(a0, b0))
E = N = Er = 0; wc = wcr = wn = 0; hit = tot = 0; ms = []
for r in res:
    g = json.load(open(r['file'])); ms.append(r['ms'])
    gtw = [norm(w) for c in g['columns'] for w in c['trad'].split(' ')]
    rec = [norm(w['trad']) for c in r['cols'] for w in c['words']]
    raw = [w for c in r['raw'] for w in c]
    gs, rs, raws = ' '.join(gtw), ' '.join(rec), ' '.join(raw)
    E += lev(rs, gs); Er += lev(raws, gs); N += len(gs)
    wn += len(gtw); wc += len(gtw) - lev(rec, gtw); wcr += len(gtw) - lev(raw, gtw)
    pc = [c['bbox'] for c in r['cols']]
    for c in g['columns']:
        x, y, w, h = c['bbox']; tot += 1
        if any(iou1(x, x + w, q['x'], q['x'] + q['w']) > 0.5 and iou1(y, y + h, q['y'], q['y'] + q['h']) > 0.5 for q in pc): hit += 1
N = max(N, 1); wn = max(wn, 1)
out = {'pages': len(res), 'mode': mode, 'CER_raw': Er / N, 'CER_snapped': E / N, 'word_acc_raw': wcr / wn, 'word_acc_snapped': wc / wn,
       'col_recall': hit / max(tot, 1), 'ms_mean': sum(ms) / len(ms), 'ms_first': ms[0]}
print(json.dumps(out, indent=1))
json.dump({'summary': out, 'pages': res}, open(f'{ROOT}/model/webtest/last_{mode}.json', 'w'), ensure_ascii=False)
