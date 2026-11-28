#!/usr/bin/env python3
"""Real generated candidate HTML, real DOM clicks and IndexedDB reload.
No storage mock. Exit 77 only when local browser navigation is blocked.
"""
import functools, http.server, os, pathlib, subprocess, sys, tempfile, threading
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/'aplus-npc-test.html'
    subprocess.run(['node',str(HERE/'build-aplus-npc.cjs'),str(path)],check=True)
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
            assert 'TP 10/10' in page.locator('#npcs').inner_text()
            page.locator('#nh_fixture_npc').fill('3');page.get_by_role('button',name='Schaden').click()
            page.wait_for_function("document.querySelector('#status').textContent.includes('Seq 3')")
            assert 'TP 7/10' in page.locator('#npcs').inner_text()
            page.reload();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Bereit')")
            assert 'TP 7/10' in page.locator('#npcs').inner_text()
            page.locator('#nh_fixture_npc').fill('2');page.get_by_role('button',name='Heilen').click()
            page.wait_for_function("document.querySelector('#status').textContent.includes('Seq 4')")
            assert 'TP 9/10' in page.locator('#npcs').inner_text()
            print('PASS native DOM damage, reload and healing using IndexedDB')
            context.close();browser.close()
    finally: server.shutdown()
