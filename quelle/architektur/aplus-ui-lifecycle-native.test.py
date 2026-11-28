#!/usr/bin/env python3
"""Real generated candidate HTML, real DOM clicks and IndexedDB reload.
No storage mock. Exit 77 only when local browser navigation is blocked.
"""
import functools, http.server, os, pathlib, subprocess, sys, tempfile, threading
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/'aplus-lifecycle-test.html'
    subprocess.run(['node',str(HERE/'build-aplus-lifecycle.cjs'),str(path)],check=True)
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
            context=browser.new_context(); page=context.new_page()
            try: page.goto(f'http://127.0.0.1:{server.server_port}/{path.name}',timeout=10000)
            except Exception as e:
                if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e): raise
                print('BLOCKED native UI navigation:',e);sys.exit(77)
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('Bereit')")
            assert 'Kein aktiver Kampf' in page.locator('#fight').inner_text()
            page.locator('#fightStart').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Seq 1')")
            assert page.locator('#chronik').inner_text()==''
            page.locator('#fightGo').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Seq 2')")
            assert 'Kampf beginnt' in page.locator('#chronik').inner_text()
            page.locator('#amount').fill('10');page.locator('#npcDamage').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Seq 3')")
            page.locator('#fightEnd').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Seq 4')")
            assert '1 von 1 Gegnern besiegt' in page.locator('#chronik').inner_text()
            page.reload();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Bereit')")
            assert 'Kein aktiver Kampf' in page.locator('#fight').inner_text()
            assert len(page.locator('#chronik').inner_text().splitlines())==2
            print('PASS native lifecycle and chronology with IndexedDB reload')
            context.close();browser.close()
    finally: server.shutdown()
