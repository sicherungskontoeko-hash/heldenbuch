"""Release checks using native Chromium storage on a real local HTTP origin; no external network."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,json
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
passed=failed=0
offline=os.environ.get("FC_OFFLINE")=="1"
@contextmanager
def local_origin():
 if offline:
  yield None;return
 data=html.read_bytes()
 class Handler(BaseHTTPRequestHandler):
  def do_GET(self):
   if self.path!='/':self.send_error(404);return
   self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
 thread=Thread(target=server.serve_forever,daemon=True);thread.start()
 try:yield f'http://127.0.0.1:{server.server_port}/'
 finally:server.shutdown();server.server_close();thread.join()

def test(n,fn):
 global passed,failed
 try:
  r=fn();assert r is True,repr(r);passed+=1;print('✔',n,flush=True)
 except Exception as e:failed+=1;print('✘',n,str(e),flush=True)
with local_origin() as url, sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',service_workers='block');errors=[]
 ctx.route('**/*',lambda r:r.continue_() if not offline and r.request.url==url else r.abort())
 ctx.add_init_script("localStorage.setItem('hb_sample_done','1');localStorage.setItem('hb_name','Test');localStorage.setItem('hb_dice_fx','aus');")
 a=ctx.new_page();a.on('pageerror',lambda e:errors.append(str(e)));
 if offline:
  stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test'],['hb_dice_fx','aus']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
  a.set_content(stub+html.read_text(),wait_until='domcontentloaded')
 else:a.goto(url,wait_until='domcontentloaded')
 a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')",timeout=10000)
 def t(n,js):test(n,lambda:a.evaluate(js))
 if not offline:t('Native LocalStorage / sichere Test-Origin',"()=>isSecureContext && !!crypto.subtle && localStorage.getItem('hb_name')==='Test'")
 t('Alle 185 Monster: Werte, feste TP oder gueltiger Wuerfelausdruck',"""()=>Object.keys(BESTIARY).length===185&&Object.values(BESTIARY).every(m=>m[2]>0&&m[3]>0&&m[7].length&&m[7].every(x=>Number.isFinite(x[1]))&&(/W/.test(m[4])?!rollExpr(m[4]).invalid:+m[4]===m[3]))""")
 t('Alle Monster: feste und gewuerfelte Begegnungs-TP positiv',"""()=>Object.entries(BESTIARY).every(([k,m])=>{let x=mkMobs(k,1,{rollHp:false},[])[0],y=mkMobs(k,1,{rollHp:true},[])[0];return x.hp===m[3]&&y.hp>0&&Number.isFinite(y.hp)&&y.hp===y.hpMax})""")
 t('Wundenspiegel: feste 136 TP trotz Wuerfeloption',"()=>mkMobs('wundenspiegel',1,{rollHp:true},[])[0].hp===136")
 t('Wundenspiegel kopieren: leerer Wuerfelausdruck, feste TP',"()=>{XA.meCopy(null,'wundenspiegel');const ok=S.me.hp===136&&S.me.hd==='';$('#modal .x').click();return ok}")
 t('Eigenes Monster: leere oder ungueltige Wuerfel fallen auf feste TP zurueck',"""()=>{const o={id:'dev51',name:'Test',cr:'1',ac:13,hp:42,atks:[]};try{for(const hd of ['', '0W8','1001W8','99W0','kaputt']){ownMobInstall({...o,hd});if(mkMobs('u-dev51',1,{rollHp:true},[])[0].hp!==42)return false}return true}finally{delete BESTIARY['u-dev51'];delete MOB_HAB['u-dev51'];SRCH_IDX=null}}""")
 t('Wuerfelgrenzen im Editor',"()=>mobHpDiceValid('6W8+12')&&mobHpDiceValid('1W4-2')&&['0W8','1001W8','1W0','1W10001','1W4+1000001','136'].every(x=>!mobHpDiceValid(x))")
 matrix=a.evaluate('''()=>{let bad=[],rows=[],n=0;for(const [k,C] of Object.entries(CLASSES))for(const sb of C.subs)for(let l=1;l<=20;l++){try{let ch=newChar({cls:k,sub:sb.id,level:l,base:{str:16,dex:16,con:14,int:16,wis:16,cha:16},bgPlus:{}}),c=derive(ch,{});n++;if(c.level!==l||!Number.isFinite(c.hpMax)||c.hpMax<=0||!Number.isFinite(c.ac)||c.pb!==2+Math.floor((l-1)/4)||c.res.some(x=>!Number.isFinite(x.max)||x.max<0)||c.attacks.some(x=>!Number.isFinite(x.atk)||!Number.isFinite(x.dmod)))bad.push({k,s:sb.id,l,hp:c.hpMax,ac:c.ac});if([3,5,11,17,20].includes(l))rows.push({class:C.name,sub:sb.name,level:l,hp:c.hpMax,ac:c.ac,attacks:c.attacksPer,resources:c.res.map(x=>({name:x.n,max:x.max,reset:x.reset}))})}catch(e){bad.push({k,s:sb.id,l,error:String(e)})}}return {n,bad,rows}}''')
 test('82 Unterklassen x 20 Stufen: Rechenkern-Invarianten (1640)',lambda:matrix['n']==1640 and not matrix['bad']);print('Matrix-Abweichungen:',json.dumps(matrix['bad'][:20],ensure_ascii=False),flush=True)
 Path(os.environ.get('FC_MATRIX_OUT','/tmp/fc51-matrix.json')).write_text(json.dumps(matrix,ensure_ascii=False,indent=2))
 t('22 Klassen x 23 Voelker: Rechenkern auf Stufe 5',"""()=>Object.keys(CLASSES).length===22&&Object.keys(SPECIES).length===23&&Object.keys(CLASSES).every(cls=>Object.keys(SPECIES).every(species=>{const c=derive(newChar({cls,species,level:5}),{});return c.level===5&&c.hpMax>0&&Number.isFinite(c.ac)&&c.res.every(x=>Number.isFinite(x.max)&&x.max>=0)}))""")
 hero=a.evaluate("()=>{let c=normChar(newChar({name:'Abnahmeheld',cls:'fig',level:5}));S.chars[c.id]=c;S.cur=c.id;commitChar(c,false);return c.id}")
 test('Export-Import-Vorschau: Held bleibt gueltig',lambda:a.evaluate("id=>{const p=importPlan(exportData([S.chars[id]],true));return p.chars.length===1&&p.chars[0].name==='Abnahmeheld'}",hero))
 if not offline:
  a.reload(wait_until='domcontentloaded');a.wait_for_function("id=>typeof S!=='undefined'&&!!S.chars[id]",arg=hero,timeout=10000)
  test('Neuladen: Held bleibt gespeichert',lambda:a.evaluate("id=>S.chars[id].name==='Abnahmeheld'&&S.chars[id].level===5",hero))
  q=ctx.new_page();q.on('pageerror',lambda e:errors.append(str(e)));q.goto(url,wait_until='domcontentloaded');q.wait_for_function("id=>typeof S!=='undefined'&&!!S.chars[id]",arg=hero)
  a.evaluate("id=>{let c=S.chars[id];c.name='Tab A';commitChar(c,false)}",hero)
  q.wait_for_function("id=>S.chars[id]?.name==='Tab A'",arg=hero,timeout=10000)
  test('Zweiter Tab erhaelt Aenderung per echtem Storage-Event',lambda:q.evaluate("id=>S.chars[id].name==='Tab A'",hero))
  q.evaluate("id=>{let c=S.chars[id];c.player='Tab B';commitChar(c,false)}",hero);a.wait_for_function("id=>S.chars[id]?.player==='Tab B'",arg=hero,timeout=10000)
  test('Rueckrichtung ohne Verlust der Namensaenderung',lambda:a.evaluate("id=>S.chars[id].player==='Tab B'&&S.chars[id].name==='Tab A'",hero))
 else: print('SKIP: native Speicherung, Neuladen, Mehrtab (Offline-Fixture)',flush=True)
 test('Keine Browserfehler',lambda:not errors);print('Browserfehler:',errors,flush=True);b.close()
print(f'{passed}/{passed+failed} bestanden');sys.exit(bool(failed))
