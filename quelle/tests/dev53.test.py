"""Browser tests using offline fixture: injected response and storage errors, no real origin or device."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test'],['hb_dice_fx','aus']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(window.failStorage===k)throw new DOMException('Quota','QuotaExceededError');m.set(k,String(v))},removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
r=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']);a=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');err=[];a.on('pageerror',lambda e:err.append(str(e)));a.route('**/*',lambda r:r.abort());a.set_content(stub+html.read_text(),wait_until='domcontentloaded');a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')")
 def t(n,js):
  try: assert a.evaluate(js) is True;r.append(True);print('✔',n,flush=True)
  except Exception as e:r.append(False);print('✘',n,str(e),flush=True)
 t('Normaler JSON-Antwortkörper',"""async()=>{const f=window.fetch;try{window.fetch=async()=>({status:200,json:async()=>({ok:true})});const r=await vaultApi('http://localhost',50)('GET','/meta');return r.status===200&&r.body.ok}catch(e){return false}finally{window.fetch=f}}""")
 t('Zeitlimit bei hängenden Kopfzeilen',"""async()=>{const f=window.fetch;let sig;try{window.fetch=(_,{signal})=>{sig=signal;return new Promise(()=>{})};await vaultApi('http://localhost',30)('GET','/meta');return false}catch(e){return e.message.includes('Zeitlimit')&&sig.aborted}finally{window.fetch=f}}""")
 t('Zeitlimit auch bei hängendem Antwortkörper',"""async()=>{const f=window.fetch;let sig;try{window.fetch=async(_,{signal})=>{sig=signal;return {status:200,json:()=>new Promise(()=>{})}};await vaultApi('http://localhost',30)('GET','/meta');return false}catch(e){return e.message.includes('Zeitlimit')&&sig.aborted}finally{window.fetch=f}}""")
 t('Zeitlimit ohne AbortController',"""async()=>{const f=window.fetch,ac=window.AbortController;try{window.AbortController=undefined;window.fetch=()=>new Promise(()=>{});await vaultApi('http://localhost',30)('GET','/meta');return false}catch(e){return e.message.includes('Zeitlimit')}finally{window.fetch=f;window.AbortController=ac}}""")
 t('Vault-Metadaten bei voller Quote nicht als gesichert melden',"""()=>{const store=vaultStore();store.save({v:2,ok:1});window.failStorage='hb_vault';try{store.save({v:2,ok:2});return false}catch(e){return store.load().ok===1}finally{window.failStorage=null;store.save(null)}}""")
 t('Fehlgeschlagener Heldenimport lässt lokalen und gespeicherten Stand unverändert',"""()=>{let ch=normChar(newChar({name:'Lokal',cls:'fig',level:5}));S.chars[ch.id]=ch;S.cur=ch.id;persist('c',ch.id);const before=localStorage.getItem('heldenbuch');const remote=JSON.parse(JSON.stringify(ch));remote.name='Remote';window.failStorage='heldenbuch';try{return !vaultApply('c',ch.id,remote)&&S.chars[ch.id].name==='Lokal'&&localStorage.getItem('heldenbuch')===before&&S.saveErr}finally{window.failStorage=null;persist('c',ch.id)}}""")
 t('Fehlgeschlagene Löschung bleibt lokal erhalten',"""()=>{const ch=cur();const before=localStorage.getItem('heldenbuch');window.failStorage='heldenbuch';try{return !vaultApply('c',ch.id,null)&&S.chars[ch.id]===ch&&S.cur===ch.id&&localStorage.getItem('heldenbuch')===before}finally{window.failStorage=null;persist('c',ch.id)}}""")
 t('Erneute Übernahme nach Speicherfreigabe möglich',"""()=>{const ch=cur(),remote=JSON.parse(JSON.stringify(ch));remote.name='Remote OK';return vaultApply('c',ch.id,remote)&&S.chars[ch.id].name==='Remote OK'&&!S.saveErr&&JSON.parse(localStorage.getItem('heldenbuch')).chars[ch.id].name==='Remote OK'}""")
 t('Produktive Vault-URL bleibt deaktiviert',"()=>FC_VAULT_URL===''&&VAULT_URL===''&&!vaultOn()")
 r.append(not err);print('Browserfehler:',err);b.close()
print(f'{sum(r)}/{len(r)} bestanden');sys.exit(not all(r))
