"""Normal product effect dialog in Chromium, offline network/storage fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test'],['hb_dice_fx','aus']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox']);a=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');errors=[];checks=[];a.on('pageerror',lambda e:errors.append(str(e)));a.route('**/*',lambda r:r.abort());a.set_content(stub+html.read_text(),wait_until='domcontentloaded');a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')")
 a.evaluate("""()=>{UID='sl';DB={doc:()=>({set:async()=>{},onSnapshot:()=>()=>{}})};S.camp='audit';S.table={};S.meta={dm:'sl',mercy:{}};S.combat={id:'fight',active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'Goblin',hp:10,hpMax:10,v:10,dex:1}],effects:[],rem:[],rev:1,w:UID};S.combatRemote=S.combat;S.view='camp';render();effForm();$('#effName').value='Prüfeffekt';$('#effTgt').value='n:n1';$('#effSrc').value='n:n1';$('#effLeft').value='3';hpAwaitSnapshot=S.combat;}""")
 def test(name,js):
  ok=a.evaluate(js) is True;checks.append(ok);print(('PASS ' if ok else 'FAIL ')+name,flush=True)
 a.locator('[data-act="effAdd"]').click()
 test('Rejected add keeps real form and input',"()=>S.modal==='eff'&&!$('#modal').hidden&&$('#effName').value==='Prüfeffekt'&&S.combat.effects.length===0")
 a.evaluate('()=>{hpAwaitSnapshot=null;}');a.locator('[data-act="effAdd"]').click()
 test('Retry adds exactly one effect',"()=>S.modal===null&&$('#modal').hidden&&S.combat.effects.length===1&&S.combat.effects[0].name==='Prüfeffekt'")
 a.evaluate("()=>{effForm(S.combat.effects[0].id);$('#effLeftE').value='1';hpAwaitSnapshot=S.combat;}");a.locator('[data-act="effUpd"]').click()
 test('Rejected edit keeps real form and previous duration',"()=>S.modal==='eff'&&!$('#modal').hidden&&$('#effLeftE').value==='1'&&S.combat.effects[0].left===3")
 a.evaluate('()=>{hpAwaitSnapshot=null;}');a.locator('[data-act="effUpd"]').click()
 test('Retry saves duration',"()=>S.modal===null&&$('#modal').hidden&&S.combat.effects[0].left===1")
 a.evaluate("()=>{effForm(S.combat.effects[0].id);hpAwaitSnapshot=S.combat;}");a.locator('[data-act="effDel"]').click()
 test('Rejected delete retains real form and effect',"()=>S.modal==='eff'&&!$('#modal').hidden&&S.combat.effects.length===1")
 a.evaluate('()=>{hpAwaitSnapshot=null;}');a.locator('[data-act="effDel"]').click()
 test('Retry deletes effect',"()=>S.modal===null&&$('#modal').hidden&&S.combat.effects.length===0")
 print('Browser errors:',errors);checks.append(not errors);b.close()
 print(f'{sum(checks)}/{len(checks)} passed');sys.exit(not all(checks))
