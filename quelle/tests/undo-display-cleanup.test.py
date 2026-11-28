"""Original UI: a newer undo notice is not hidden by the previous notice's timer."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox']);a=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');errors=[];checks=[];a.on('pageerror',lambda e:errors.append(str(e)));a.route('**/*',lambda r:r.abort());a.set_content(stub+html.read_text(),wait_until='domcontentloaded');a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')")
 a.clock.install()
 a.evaluate("""()=>{const c=sampleChar();S.chars[c.id]=c;S.cur=c.id;S.view='heroes';S.undo=[];render();window.showUndo=(label)=>{S.undo.push({id:S.cur,label,snap:undoSnap(cur()),t:Date.now()});undoBar()};showUndo('Alt');}""")
 def test(name,js):
  ok=a.evaluate(js) is True;checks.append(ok);print(('PASS ' if ok else 'FAIL ')+name,flush=True)
 test('Initial floating notice appears',"()=>!$('#undoBar').hidden&&$('#undoBar span').textContent==='Alt'")
 a.clock.fast_forward(6050)
 test('Initial notice begins fading',"()=>$('#undoBar').classList.contains('out')")
 a.evaluate("()=>showUndo('Neu')")
 a.clock.fast_forward(400)
 test('New notice survives previous fade timer',"()=>!$('#undoBar').hidden&&!$('#undoBar').classList.contains('out')&&$('#undoBar span').textContent==='Neu'")
 test('Character sheet removes floating notice, retains undo button',"()=>{S.view='sheet';render();return $('#undoBar').hidden&&!$('#undoBar').firstElementChild&&!!document.querySelector('.mnav .undobtn')}")
 test('Switching heroes removes old notice',"()=>{S.view='heroes';render();showUndo('Held A');const c=sampleChar();c.id=newChar().id;S.chars[c.id]=c;S.cur=c.id;render();return $('#undoBar').hidden&&!$('#undoBar').firstElementChild}")
 test('New notice on new hero works',"()=>{showUndo('Held B');return !$('#undoBar').hidden&&$('#undoBar span').textContent==='Held B'}")
 a.clock.fast_forward(6050)
 a.clock.fast_forward(400)
 test('Expired notice releases old controls',"()=>$('#undoBar').hidden&&!$('#undoBar').firstElementChild")
 checks.append(not errors);print('Browser errors:',errors);b.close();print(f'{sum(checks)}/{len(checks)} passed');sys.exit(not all(checks))
