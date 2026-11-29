"""Original normal UI: no stale click handlers or hidden roll markup after a notice."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox']);a=b.new_page(viewport={'width':390,'height':844});errors=[];checks=[];a.on('pageerror',lambda e:errors.append(str(e)));a.route('**/*',lambda r:r.abort());a.set_content(stub+html.read_text(),wait_until='domcontentloaded');a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')")
 a.evaluate("""()=>{window.historyCalls=0;XA.histOpen=()=>{historyCalls++};window.one=()=>showToast({label:'W3',total:2,nat:2,sides:3,detail:'W3 [2]'});vfxSet('roll','aus');one();}""")
 def test(name,js):
  ok=a.evaluate(js) is True;checks.append(ok);print(('PASS ' if ok else 'FAIL ')+name,flush=True)
 test('Completed roll can open history',"()=>{$('#toast').click();return historyCalls===1}")
 test('Next animated fallback has no previous click action',"()=>{vfxSet('roll','normal');one();$('#toast').click();return historyCalls===1&&!$('#toast').hidden}")
 a.wait_for_timeout(1100)
 test('Next roll completes with correct result',"()=>!$('#toast').hidden&&$('#toast .tv')?.textContent==='2'")
 test('Notice removes stale markup and click action',"()=>{showToast({label:'Hinweis',total:'✗',detail:'Test'});return $('#toast').hidden&&!$('#toast').firstElementChild&&!$('#toast').onclick}")
 test('New result after notice still opens history',"()=>{vfxSet('roll','aus');one();const ok=$('#toast .tv')?.textContent==='2';const before=historyCalls;$('#toast').click();return ok&&historyCalls===before+1}")
 test('Notice clears previous multi-dice tray and sum',"()=>{showToast({label:'Gruppe',total:6,sides:3,groups:[{sides:3,sign:1,rolls:[3,3]}]});const had=!$('#tray').hidden&&!!$('#tray .tsum');showToast({label:'Hinweis',total:'✗'});return had&&$('#tray').hidden&&!$('#tray').firstElementChild&&!$('#toast').firstElementChild}")
 checks.append(not errors);print('Browser errors:',errors);b.close();print(f'{sum(checks)}/{len(checks)} passed');sys.exit(not all(checks))
