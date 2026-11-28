#!/usr/bin/env python3
"""Native IDB test, requires Python Playwright + Chromium; no storage mock.
Run in allowed local HTTP test environment. Navigation failure is a blocker, not PASS.
"""
import json, pathlib, tempfile, threading, http.server, functools, os, sys
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent
# Test-only CommonJS wrapper for the actual pure JS modules. Not a product build.
mods = {p.name:p.read_text() for p in HERE.glob('aplus-*.cjs') if not p.name.endswith('.test.cjs') and p.name!='aplus-sqlite.cjs'}
js = 'const modules={},cache={};\n'
for name,source in mods.items():
    js += 'modules['+json.dumps(name)+']=function(require,module,exports){\n'+source+'\n};\n'
js += "function load(name){name=name.replace(/^\\.\\//,'');if(cache[name])return cache[name].exports;const m=cache[name]={exports:{}};modules[name](load,m,m.exports);return m.exports;}window.E2=load('aplus-e2.cjs');window.IDB=load('aplus-idb.cjs');window.H=load('aplus-hero-adapter.cjs');"
with tempfile.TemporaryDirectory() as tmp:
    p=pathlib.Path(tmp);(p/'index.html').write_text('<meta charset=utf-8><script src="bundle.js"></script>');(p/'bundle.js').write_text(js)
    handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp)
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        ctx=browser.new_context();a=ctx.new_page();b=ctx.new_page();url=f'http://127.0.0.1:{server.server_port}/index.html'
        try: a.goto(url,timeout=10000);b.goto(url,timeout=10000)
        except Exception as e:
          if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e): raise
          print('BLOCKED native browser navigation:',e);sys.exit(77)
        init="""async()=>{window.db=await IDB.open(indexedDB);window.store=E2.create(db);window.legacy={derive:()=>({spell:{slots:[2]},res:[]})};window.cmd=(id,kind,fields={},actor='sl')=>({intentId:id,kind,room:'room',epoch:1,basisSeq:0,actor,fight:'f',...fields});}"""
        a.evaluate(init);b.evaluate(init)
        a.evaluate("async()=>{await store.createRoom({room:'room',leader:'sl',writer:'device'});await store.commit('room','device','sl',cmd('start','start',{initiative:true,decider:'sl',turnToken:'setup',book:'b'}));}")
        a.evaluate("()=>{window.running=Promise.all(Array.from({length:20},(_,i)=>store.commit('room','device','sl',cmd('a'+i,'note',{book:'b',text:'a'+i}))));}")
        b.evaluate("()=>{window.running=Promise.all(Array.from({length:20},(_,i)=>store.commit('room','device','sl',cmd('b'+i,'note',{book:'b',text:'b'+i}))));}")
        a.evaluate('()=>running');b.evaluate('()=>running')
        r=a.evaluate("()=>store.room('room')");assert r['state']['seq']==41 and len(r['state']['books']['b'])==40
        print('PASS native two-tab concurrent commits')
        a.evaluate("async()=>{await store.createHero({id:'h',name:'Hero',play:{slots:{},res:{}}},{actor:'p1',room:'room',leader:'sl',epoch:1},legacy);}")
        race="""n=>{window.race=store.privateChange('h',0,s=>H.observe(s,0,{...s.hero,name:n},legacy),legacy).then(()=>true,()=>false);}"""
        a.evaluate(race,'a');b.evaluate(race,'b');assert sorted([a.evaluate('()=>race'),b.evaluate('()=>race')])==[False,True]
        print('PASS native two-tab private CAS')
        a.evaluate("async()=>{try{await db.mutate('room:room',r=>{r.state.seq=999;throw Error('injected');});throw Error('unexpected success');}catch(e){if(e.message!=='injected')throw e;}}")
        assert a.evaluate("async()=> (await store.room('room')).state.seq")==41
        print('PASS native rollback on failed mutation')
        a.reload();a.evaluate(init);assert a.evaluate("async()=> (await store.pendingPublication('room','device')).seq")==41
        print('PASS native reload and unpublished commit recovery')
        ctx.close();browser.close()
    finally: server.shutdown()
