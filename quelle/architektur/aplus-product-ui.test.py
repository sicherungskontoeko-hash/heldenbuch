#!/usr/bin/env python3
"""Full product UI. --offline runs real DOM with explicit in-memory backend;
without flag, real isolated IndexedDB origin. Never open against live data."""
import functools,http.server,os,pathlib,subprocess,sys,tempfile,threading
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
MOCK='''<script>(()=>{const rows=new Map();window.FC_APLUS_TEST_BACKEND={read:async k=>structuredClone(rows.get(k)),mutate:async(k,f)=>{if(window.FC_APLUS_FAIL_WRITE)throw Error('injected storage failure');const o=f(structuredClone(rows.get(k)));rows.set(k,structuredClone(o.value));return structuredClone(o.result);}};for(const k of ['localStorage','sessionStorage']){const m=new Map();Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}})();</script>'''
with tempfile.TemporaryDirectory() as tmp:
 path=pathlib.Path(tmp)/'aplus-product-test.html'
 subprocess.run(['node',str(HERE/'build-aplus-product.cjs'),str(path)],check=True)
 offline='--offline' in sys.argv
 server=None
 if not offline:
  server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
   ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce');page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.on('dialog',lambda d:d.accept())
   if offline:
    page.route('**/*',lambda r:r.abort());page.set_content(MOCK+path.read_text(),wait_until='domcontentloaded')
   else:
    try:page.goto(f'http://127.0.0.1:{server.server_port}/{path.name}',timeout=10000)
    except Exception as e:
     if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e):raise
     print('BLOCKED native product UI navigation:',str(e));sys.exit(77)
   page.wait_for_function("document.querySelector('#fc-aplus-status')?.textContent.startsWith('Bereit')",timeout=10000)
   def click(action,seq=None):
    button=page.locator(f'[data-act="{action}"]:visible').first
    confirm=button.get_attribute("data-confirm")
    button.click(timeout=5000)
    if confirm:page.locator(f'#modal [data-act="{action}"][data-ok="1"]').click(timeout=5000)
    if seq is not None:page.wait_for_function("n=>document.querySelector('#fc-aplus-status').textContent==='Bestätigt (Seq '+n+')'",arg=seq,timeout=5000)
   def check(msg,condition):
    assert condition,msg
    print('PASS',msg,flush=True)
   click('fightStart',1);check('Original Kampfbutton',page.locator('#fightBox').inner_text().startswith('Kampf · Runde 1'))
   click('encOpen');page.locator('[data-enc="mid"]').first.select_option('goblin');click('encGo',2)
   check('Original Begegnungsplaner',page.locator('#fightBox .order > li.npc').count()==1)
   click('fightGo',3);check('Original erster Zug + atomare Chronik','Kampf beginnt' in page.locator('#fc-aplus-notes').inner_text())
   target=page.locator('[data-act="npcHp"][data-d="dmg"]').first.get_attribute('data-arg');base=page.evaluate('(id)=>S.combat.npcs.find(n=>n.id===id).hp',target)
   page.locator('#nh_'+target).fill('2');page.locator('[data-act="npcHp"][data-d="dmg"]').first.click();page.wait_for_function("document.querySelector('#fc-aplus-status').textContent==='Bestätigt (Seq 4)'")
   check('Original TP-Schaden',page.evaluate('(id)=>S.combat.npcs.find(n=>n.id===id).hp',target)==base-2)
   for i,name in enumerate(['Audit A','Audit B'],5):
    click('effNew');page.locator('#effName').fill(name);click('effAdd',i)
   check('Zwei generische Effekte im Originaldialog',page.evaluate('S.combat.effects.map(e=>e.name).sort()')==['Audit A','Audit B'])
   click('turnEnd',7);check('Original Zugwechsel',page.evaluate('S.combat.round')==2)
   page.locator('#nh_'+target).fill('1');page.locator('[data-act="npcHp"][data-d="heal"]').first.click();page.wait_for_function("document.querySelector('#fc-aplus-status').textContent==='Bestätigt (Seq 8)'")
   check('Original TP-Heilung',page.evaluate('(id)=>S.combat.npcs.find(n=>n.id===id).hp',target)==base-1)
   page.locator('#nh_'+target).fill('0');page.locator('[data-act="npcHp"][data-d="dmg"]').first.click();check('Ungültiger Betrag ohne Commit',page.evaluate('(id)=>S.combat.npcs.find(n=>n.id===id).hp',target)==base-1)
   click('campLeave');check('Nicht integrierte Aktion gesperrt',page.locator('#fc-aplus-status').inner_text().startswith('Aktion im internen Testbuild gesperrt'))
   if offline:
    page.evaluate('window.FC_APLUS_FAIL_WRITE=true');page.locator('#nh_'+target).fill('2');page.locator('[data-act="npcHp"][data-d="dmg"]').first.click();page.wait_for_function("document.querySelector('#fc-aplus-status').textContent.includes('injected storage failure')")
    check('Speicherfehler lässt Darstellung unverändert',page.evaluate('(id)=>S.combat.npcs.find(n=>n.id===id).hp',target)==base-1)
    page.evaluate('window.FC_APLUS_FAIL_WRITE=false')
   # Edit/remove through the existing badges and dialogs (not direct commands).
   page.locator('[data-act="effOpen"]').filter(has_text='Audit A').first.click();page.locator('#effLeftE').fill('4');click('effUpd',9)
   check('Original Effekt bearbeiten',page.evaluate("S.combat.effects.find(e=>e.name==='Audit A').left")==4)
   page.locator('[data-act="effOpen"]').filter(has_text='Audit B').first.click();click('effDel',10)
   check('Original Effekt entfernen, anderer bleibt',page.evaluate('S.combat.effects.map(e=>e.name)')==['Audit A'])
   # Cancel original confirmation; no mutation and the fight remains active.
   page.locator('[data-act="fightEnd"][data-confirm]').first.click();page.locator('#modal [data-act="closeModal"]').click()
   check('Abbruch der Originalbestätigung',page.evaluate('S.combat.active') and page.locator('#fc-aplus-status').inner_text()=='Bestätigt (Seq 10)')
   old=page.evaluate('S.combat.id');click('fightReset',11)
   check('Original Reset behält lebenden Gegner, neuer Kampf, Effekte leer',page.evaluate('old=>S.combat.id!==old && S.combat.npcs.length===1 && !S.combat.effects.length && S.combat.round===1',old))
   click('fightGo',12);click('fightEnd',13);check('Original Kampfabschluss + Chronik','Kampf vorbei' in page.locator('#fc-aplus-notes').inner_text())
   check('Keine Browserfehler',not errors)
   if not offline:
    page.reload();page.wait_for_function("document.querySelector('#fc-aplus-status')?.textContent.startsWith('Bereit (Seq 13)')");check('Native IDB Neustart + Chronik','Kampf vorbei' in page.locator('#fc-aplus-notes').inner_text())
    stale=ctx.new_page();stale.goto(f'http://127.0.0.1:{server.server_port}/{path.name}');stale.wait_for_function("document.querySelector('#fc-aplus-status')?.textContent.startsWith('Bereit (Seq 13)')")
    click('fightStart',14);stale.locator('[data-act="fightStart"]').first.click();stale.wait_for_function("document.querySelector('#fc-aplus-status').textContent.includes('Veraltete Ansicht')")
    stale.reload();stale.wait_for_function("document.querySelector('#fc-aplus-status').textContent.startsWith('Bereit (Seq 14)')");check('Zweiter Tab verhindert veralteten Kampfstart',stale.locator('#fightBox').inner_text().startswith('Kampf · Runde 1'))
   ctx.close();browser.close()
 finally:
  if server:server.shutdown()
