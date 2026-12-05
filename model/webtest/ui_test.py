import time, sys
from playwright.sync_api import sync_playwright
url = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    logs = []; pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:200]))
    pg.goto(url); time.sleep(2)
    btn = pg.get_by_text('Жишээ хуудас').first
    t = time.time(); btn.click()
    pg.wait_for_timeout(15000)
    pg.screenshot(path='/tmp/ui_scan.png')
    print('\n'.join(l for l in logs if 'error' in l.lower() or 'warn' in l.lower())[:2000])
    b.close()
