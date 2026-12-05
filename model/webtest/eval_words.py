"""recognizeWord() in headless Chrome on synthetic vertical word crops (synth/words/gt.json). No hint."""
import json, os, re, subprocess, time, socket, urllib.request
from playwright.sync_api import sync_playwright
ROOT = '/home/claude/uge'; APP = f'{ROOT}/app'; D = f'{ROOT}/model/synth/words'
norm = lambda s: re.sub('[\u180b-\u180d\u200c\u200d]', '', s.replace('\u180e', '\u202f').replace('\u1889', '\u182d').replace('\u1888', '\u182c')).strip()
s = socket.socket(); s.bind(('', 0)); port = s.getsockname()[1]; s.close()
srv = subprocess.Popen(['npx', 'vite', '--port', str(port), '--strictPort', '--bypass-lock'], cwd=APP, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
try:
    for _ in range(240):
        try: urllib.request.urlopen(f'http://localhost:{port}/', timeout=1); break
        except Exception: time.sleep(0.5)
    gt = json.load(open(f'{D}/gt.json'))
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(); pg.goto(f'http://localhost:{port}/')
        res = pg.evaluate('''async (urls) => {
            const m = await import('/src/recognizer/onnx.ts'); m.setHint({ passage: [], word: null, mode: 'lexicon' }); const out = [];
            for (const u of urls) { const im = new Image(); im.src = u; await im.decode();
              const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
              const t = performance.now(); const w = await m.recognizeWord(c); out.push({ trad: w.trad, cyr: w.cyrillic, raw: w.candidates[w.candidates.length - 1].trad, ms: performance.now() - t }); }
            return out; }''', [f'/@fs{D}/{g["file"]}' for g in gt])
        b.close()
finally:
    srv.terminate(); subprocess.run(['pkill', '-f', f'vite --port {port}'])
ok = sum(norm(r['trad']) == norm(g['trad']) for r, g in zip(res, gt)); okc = sum(r['cyr'] == g['cyrillic'] for r, g in zip(res, gt))
okraw = sum(norm(r['raw']) == norm(g['trad']) for r, g in zip(res, gt))
ms = sorted(r['ms'] for r in res)
out = {'words': len(gt), 'acc_snapped': ok / len(gt), 'acc_cyrillic': okc / len(gt), 'acc_raw_candidate': okraw / len(gt), 'ms_median': ms[len(ms) // 2]}
print(json.dumps(out)); json.dump({'summary': out, 'res': res, 'gt': gt}, open(f'{ROOT}/model/webtest/last_words.json', 'w'), ensure_ascii=False)
