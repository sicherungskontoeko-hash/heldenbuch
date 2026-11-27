"""Offline Chromium image verification for dev.50. Requires Python Playwright and Chromium.
Usage: python tests/dev50.test.py [HTML] [manifest JSON]"""
import os,sys,json,hashlib,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'index.html'
manifest=Path(sys.argv[2]) if len(sys.argv)>2 else root/'tests/dev50-images.json'
rows=json.loads(manifest.read_text())
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>"""
results=[]
def check(name,fn):
    try:
        assert fn(), 'assertion false'
        results.append(True);print('✔',name,flush=True)
    except Exception as e:
        results.append(False);print('✘',name,str(e),flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']); page=b.new_page(viewport={'width':390,'height':844}); errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda r:r.abort());page.set_content(stub+html.read_text(),wait_until='domcontentloaded',timeout=60000)
    def image_ok(r):
        a=page.evaluate('''async key=>{const e=document.createElement('span');e.className='pic-sub-'+key;document.body.appendChild(e);let uri=getComputedStyle(e).backgroundImage.match(/data:image\\/webp;base64,[A-Za-z0-9+/=]+/)[0];const im=new Image();im.src=uri;await im.decode();e.remove();return {uri,w:im.naturalWidth,h:im.naturalHeight}}''',r['key']); raw=base64.b64decode(a['uri'].split(',')[1]);return a['w']==a['h']==280 and len(raw)==r['bytes'] and hashlib.sha256(raw).hexdigest()==r['sha256']
    for r in rows:check('Bilddekodierung '+r['key'],lambda r=r:image_ok(r))
    check('Alle 82 registrierten Unterklassen vorhanden und gültig',lambda:page.evaluate('''()=>SUB_PIC.length===82&&SUB_PIC.every(k=>{const [c,s]=k.split('-');return CLASSES[c]&&CLASSES[c].subs.some(x=>x.id===s)})&&Object.entries(CLASSES).every(([c,C])=>(C.subs||[]).every(x=>SUB_PIC.includes(c+'-'+x.id)))'''))
    check('Alle 82 Unterklassenbilder dekodierbar',lambda:page.evaluate("""async()=>{for(const key of SUB_PIC){const e=document.createElement('span');e.className='pic-sub-'+key;document.body.appendChild(e);const m=getComputedStyle(e).backgroundImage.match(/data:image\\/webp;base64,[A-Za-z0-9+/=]+/);e.remove();if(!m)return false;const im=new Image();im.src=m[0];await im.decode();if(!im.naturalWidth||!im.naturalHeight)return false}return true}"""))
    for width in [320,390,768,1280]:
        page.set_viewport_size({'width':width,'height':844})
        for cls in ['hxform']:
            def setup(cls=cls):
                return page.evaluate('''cls=>{const n=normChar(newChar({name:'Mira',cls,level:3}));S.chars[n.id]=n;S.cur=n.id;S.view='build';S.step=0;render();return CLASSES[cls].subs.every(s=>{const e=document.querySelector('.opt[data-val="'+s.id+'"] .opic');return e&&getComputedStyle(e).backgroundImage.includes('data:image/webp')&&e.getBoundingClientRect().width>=60})&&document.documentElement.scrollWidth<=innerWidth+1}''',cls)
            check(f'{width}px {cls}: alle drei Auswahlbilder / kein horizontaler Überlauf',setup)
            for r in [r for r in rows if r['key'].startswith(cls+'-')]:
                def modal(r=r):
                    return page.evaluate('''key=>{let x=document.querySelector('#modal .x');if(x)x.click();const id=key.split('-')[1];document.querySelector('.opt[data-val="'+id+'"] .ii').click();const e=document.querySelector('.infodlg .ipic-sub');if(!e)return false;const r=e.getBoundingClientRect(),ok=e.classList.contains('pic-sub-'+key)&&getComputedStyle(e).backgroundImage.includes('data:image/webp')&&getComputedStyle(e).backgroundSize==='contain'&&Math.abs(r.width/r.height-1)<.03&&r.left>=0&&r.right<=innerWidth+1;document.querySelector('#modal .x').click();return ok}''',r['key'])
                check(f'{width}px {r["key"]}: Infokarte',modal)
    check('Keine Browserfehler',lambda:not errors)
    if errors: print(errors)
    b.close()
print(f'{sum(results)} / {len(results)} bestanden');sys.exit(0 if all(results) else 1)
