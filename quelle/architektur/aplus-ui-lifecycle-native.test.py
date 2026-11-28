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
            def click_seq(button,seq):
                page.locator('#'+button).click()
                page.wait_for_function("seq=>document.querySelector('#status').textContent.endsWith('(Seq '+seq+')')",arg=seq)
            click_seq('fightStart',5)
            click_seq('initAway',6)
            assert 'Noch nicht dabei' in page.locator('#player').inner_text()
            page.locator('#initMan').fill('20');click_seq('initSet',7)
            click_seq('fightGo',8);assert 'p:fixture_player' in page.locator('#fight').inner_text()
            stale=context.new_page();stale.goto(f'http://127.0.0.1:{server.server_port}/{path.name}')
            stale.wait_for_function("document.querySelector('#status').textContent.startsWith('Bereit')")
            click_seq('turnEnd',9);assert 'n:fixture_npc' in page.locator('#fight').inner_text()
            stale.locator('#turnEnd').click();stale.wait_for_function("document.querySelector('#status').textContent.includes('stale')")
            old=page.evaluate('FC_LIFECYCLE_TEST.view().fight.id')
            click_seq('fightReset',10);assert 'Vorbereitung' in page.locator('#fight').inner_text()
            assert page.evaluate('(old)=>FC_LIFECYCLE_TEST.view().closed[old]===true',old)
            page.reload();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Bereit')")
            assert 'Keine Spielerinitiative' in page.locator('#player').inner_text()
            click_seq('fightGo',11);page.locator('#amount').fill('10');click_seq('npcDamage',12);click_seq('fightReset',13)
            assert 'Kein Testgegner' in page.locator('#fight').inner_text()
            assert page.locator('#npcDamage').is_disabled()
            print('PASS native combined initiative, turn, reset, stale tab and empty encounter')
            context.close();browser.close()
    finally: server.shutdown()
