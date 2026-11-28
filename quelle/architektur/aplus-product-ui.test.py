#!/usr/bin/env python3
"""Full product UI. --offline runs real DOM with explicit in-memory backend;
without flag, real isolated IndexedDB origin. Never open against live data."""
import functools,http.server,os,pathlib,subprocess,sys,tempfile,threading
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
MOCK='''<script>(()=>{const rows=new Map();window.FC_APLUS_TEST_BACKEND={read:async k=>structuredClone(rows.get(k)),mutateMany:async(keys,f)=>{if(window.FC_APLUS_FAIL_WRITE)throw Error('injected storage failure');const o=f(new Map(keys.map(k=>[k,structuredClone(rows.get(k))])));for(const [k,v] of o.writes)rows.set(k,structuredClone(v));return structuredClone(o.result);},mutate:async(k,f)=>{if(window.FC_APLUS_FAIL_WRITE)throw Error('injected storage failure');const o=f(structuredClone(rows.get(k)));rows.set(k,structuredClone(o.value));return structuredClone(o.result);}};for(const k of ['localStorage','sessionStorage']){const m=new Map();Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}})();</script>'''
with tempfile.TemporaryDirectory() as tmp:
 path=pathlib.Path(tmp)/'aplus-product-test.html'
 subprocess.run(['node',str(HERE/'build-aplus-product.cjs'),str(path)],check=True)
 offline='--offline' in sys.argv
 hero_mode='--hero' in sys.argv
 server=None
 if not offline:
  server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
   ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce');page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(e.stack))
   page.on('dialog',lambda d:d.accept())
   if offline:
    page.route('**/*',lambda r:r.abort());page.set_content(MOCK+('<script>window.FC_APLUS_HERO_MODE=true</script>' if hero_mode else '')+path.read_text(),wait_until='domcontentloaded')
   else:
    try:page.goto(f'http://127.0.0.1:{server.server_port}/{path.name}'+('?hero=1' if hero_mode else ''),timeout=10000)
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
   if hero_mode:
    def status(value):page.wait_for_function("v=>document.querySelector('#fc-aplus-status').textContent===v",arg=value,timeout=5000)
    def slot(n):return page.locator(f'[data-act="pip"][data-path="slots.1"][data-arg="{n}"]:visible').first
    def pool(n):
     page.locator('#pool_loh').fill(str(n));page.locator('[data-act="pool"][data-arg="loh"]').first.click()
    def view(which):page.locator(f'[data-act="view"][data-arg="{which}"]:visible').first.click()
    check('Beispielheld im Originaltisch', 'Brann Eisenfaust' in page.locator('#view').inner_text())
    view('sheet');check('Originalbogen geladen', 'Brann Eisenfaust' in page.locator('#view').inner_text())
    page.locator('[data-act="mg"][data-arg="alle"]').click()
    slot(1).click();status('Privat bestätigt (Rev 1)');check('Zauberplatz manuell verbraucht',page.evaluate('cur().play.slots[1]')==1)
    slot(0).click();status('Privat bestätigt (Rev 2)');check('Zauberplatz manuell zurückgegeben',page.evaluate('cur().play.slots[1]')==0)
    pool(4);status('Privat bestätigt (Rev 3)');check('Handauflegen-Pool manuell verbucht',page.evaluate('cur().play.res.loh')==4)
    if offline:
     check('Private Transaktion enthält korrekte Restressource',page.evaluate('FC_APLUS_TEST_PRIVATE().ledger.resources.res_loh.available')==11)
     check('Keine privaten Ressourcen im Raumrecord',page.evaluate('FC_APLUS_TEST_VIEW().seq')==0 and page.evaluate("!JSON.stringify(FC_APLUS_TEST_VIEW()).includes('res_loh')"))
     page.evaluate('window.FC_APLUS_FAIL_WRITE=true');slot(1).click();page.wait_for_function("document.querySelector('#fc-aplus-status').textContent.includes('injected storage failure')")
     check('Privater Speicherfehler verändert Bogen und Ledger nicht',page.evaluate('cur().play.slots[1]')==0 and page.evaluate('FC_APLUS_TEST_PRIVATE().version')==3)
     page.evaluate('window.FC_APLUS_FAIL_WRITE=false')
    pool(100);status('Privat bestätigt (Rev 4)');check('Pool begrenzt auf vorhandene Punkte',page.evaluate('cur().play.res.loh')==15)
    pool(1);page.wait_for_function("document.querySelector('#fc-aplus-status').textContent.startsWith('Privat nicht bestätigt')");check('Erschöpfter Pool unverändert',page.evaluate('cur().play.res.loh')==15)
    view('camp');click('fightStart',1);click('initAway',2);check('Originalbutton Noch nicht dabei',page.evaluate('S.myInit.away') and page.locator('#fightBox .order li.me').count()==0)
    page.locator('#initMan').fill('1.5');click('initSet');page.wait_for_function("document.querySelector('#fc-aplus-status').textContent.includes('ungültige Initiative')");check('Nicht ganzzahlige Initiative abgewiesen',page.evaluate('S.myInit.away'))
    page.locator('#initMan').fill('20');click('initSet',3);check('Manuelle Initiative bestätigt',page.evaluate('S.myInit.v')==20 and page.locator('#fightBox .order li.me').count()==1)
    click('fightGo',4);check('Held beginnt den Zug',page.evaluate("S.combat.turn==='p:'+UID") and 'Brann Eisenfaust' in page.locator('#fc-aplus-notes').inner_text())
    if offline:
     check('Erster Zug setzt private Aktionsökonomie atomar zurück',page.evaluate('FC_APLUS_TEST_PRIVATE().version===5 && cur().play.turn.a===0 && cur().play.turn.r===0'))
    view('sheet')
    for i,k in enumerate(['a','b','r'],6):
     page.locator(f'[data-act="tPick"][data-arg="{k}"]:visible').first.click();page.locator(f'[data-act="tToggle"][data-arg="{k}"]').click();status(f'Privat bestätigt (Rev {i})');page.locator('#modal [data-act="closeModal"]').first.click()
    check('Originale Aktionsschalter verbrauchen Aktion, Bonusaktion und Reaktion',page.evaluate('cur().play.turn.a===1 && cur().play.turn.b===1 && cur().play.turn.r===1'))
    view('camp')
    if offline:
     page.evaluate('window.FC_APLUS_FAIL_WRITE=true');click('turnEnd');page.wait_for_function("document.querySelector('#fc-aplus-status').textContent.includes('injected storage failure')")
     check('Fehlgeschlagener Zugwechsel lässt beide bestätigten Records unverändert',page.evaluate('FC_APLUS_TEST_PRIVATE().version===8 && FC_APLUS_TEST_VIEW().seq===4 && S.combat.round===1 && cur().play.turn.a===1'))
     page.evaluate('window.FC_APLUS_FAIL_WRITE=false')
    click('turnEnd',5);check('Zugwechsel mit Teilnehmer',page.evaluate('S.combat.round')==2)
    check('Aufeinanderfolgender eigener Zug setzt alle drei Aktionen zurück',page.evaluate('cur().play.turn.a===0 && cur().play.turn.b===0 && cur().play.turn.r===0'))
    if offline:check('Genau eine private Revision je eigenem Zug',page.evaluate('FC_APLUS_TEST_PRIVATE().version===9'))
    click('fightEnd',6);check('Kampfabschluss lässt private Ressourcen bestehen',page.evaluate('cur().play.res.loh')==15 and page.evaluate('S.myInit===null'))
    view('sheet');slot(1).click();status('Privat bestätigt (Rev 10)');check('Privater Schreibpfad funktioniert auch nach Kampf',page.evaluate('cur().play.slots[1]')==1)
    page.locator('[data-act="pip"][data-path="res.pcd"][data-arg="1"]:visible').first.click();status('Privat bestätigt (Rev 11)');check('Klassenressource manuell verbucht',page.evaluate('cur().play.res.pcd')==1)
    check('Keine Browserfehler: '+repr(errors),not errors)
    if not offline:
     page.reload();page.wait_for_function("document.querySelector('#fc-aplus-status')?.textContent.startsWith('Bereit (Seq 6)')");check('Native private IDB nach Reload',page.evaluate('cur().play.res.loh===15 && cur().play.slots[1]===1'))
     stale=ctx.new_page();stale.goto(f'http://127.0.0.1:{server.server_port}/{path.name}?hero=1');stale.wait_for_function("document.querySelector('#fc-aplus-status')?.textContent.startsWith('Bereit (Seq 6)')")
     view('sheet');slot(0).click();status('Privat bestätigt (Rev 12)');stale.locator('[data-act="view"][data-arg="sheet"]:visible').first.click();stale.locator('[data-act="mg"][data-arg="alle"]').click();stale.locator('[data-act="pip"][data-path="slots.1"][data-arg="0"]:visible').first.click();stale.wait_for_function("document.querySelector('#fc-aplus-status').textContent.includes('stale private revision')");check('Veralteter privater Tab abgewiesen',stale.evaluate('cur().play.slots[1]')==1)
   else:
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
    check('Keine Browserfehler: '+repr(errors),not errors)
    if not offline:
     page.reload();page.wait_for_function("document.querySelector('#fc-aplus-status')?.textContent.startsWith('Bereit (Seq 13)')");check('Native IDB Neustart + Chronik','Kampf vorbei' in page.locator('#fc-aplus-notes').inner_text())
     stale=ctx.new_page();stale.goto(f'http://127.0.0.1:{server.server_port}/{path.name}');stale.wait_for_function("document.querySelector('#fc-aplus-status')?.textContent.startsWith('Bereit (Seq 13)')")
     click('fightStart',14);stale.locator('[data-act="fightStart"]').first.click();stale.wait_for_function("document.querySelector('#fc-aplus-status').textContent.includes('Veraltete Ansicht')")
     stale.reload();stale.wait_for_function("document.querySelector('#fc-aplus-status').textContent.startsWith('Bereit (Seq 14)')");check('Zweiter Tab verhindert veralteten Kampfstart',stale.locator('#fightBox').inner_text().startswith('Kampf · Runde 1'))
   ctx.close();browser.close()
 finally:
  if server:server.shutdown()
