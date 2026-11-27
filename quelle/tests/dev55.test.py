"""Offline browser tests: invalid backups, storage failures and retry. No real device sync."""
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
 t('Gültiges Monster und vollständige Sicherung vorbereiten',"()=>{window.m1={id:'testmob',name:'Prüfmonster',cr:'1',ac:13,hp:25,atks:[['Biss',4,'1W6+2','Stich']],hab:['wald']};window.e1={id:'e1',name:'Prüfbegegnung',mobs:[{mid:'u-testmob',n:2}]};window.payload=x=>JSON.stringify({heldenbuch:1,chars:[],hb:[],extra:x});return ownMobValid(m1)&&importPlan(payload({mobs:[m1],enc:[e1]})).extra.enc.length===1}")
 t('Ungültige Angriffe werden vor jeder Mutation abgelehnt',"()=>{const bad={...m1,atks:'kaputt'};try{importJson(payload({mobs:[bad]}));return false}catch(e){return e.message.includes('extra.mobs[0]')&&!BESTIARY['u-testmob']&&!ownMobs().length}}")
 t('Ungültiges Habitat, TP und fremder HG werden abgelehnt',"()=>!ownMobValid({...m1,hab:'wald'})&&!ownMobValid({...m1,hp:-1})&&!ownMobValid({...m1,cr:'constructor'})&&!ownMobValid({...m1,hd:'10000W6'})")
 t('Ungültige Begegnung verhindert Teilimport',"()=>{try{importJson(payload({mobs:[m1],enc:[{...e1,mobs:[{mid:'u-testmob',n:301}]}]}));return false}catch(e){return e.message.includes('extra.enc[0]')&&!ownMobs().length}}")
 t('Neue Monster und ihre Begegnungen gemeinsam wiederherstellen',"()=>{const r=restoreExtras({mobs:[m1],enc:[e1]});return !r.failed.length&&ownMobs().length===1&&BESTIARY['u-testmob'][3]===25&&encLoad()[0].mobs[0].mid==='u-testmob'}")
 t('Monster-Speicherfehler lässt vorhandenes Bestiarium unverändert',"()=>{window.failStorage=MOB_KEY;try{const r=restoreExtras({mobs:[{...m1,hp:50}]});return r.failed.includes('eigene Monster')&&!r.length&&ownMobs()[0].hp===25&&BESTIARY['u-testmob'][3]===25}finally{window.failStorage=null}}")
 t('Monster speichern: Entwurf bleibt bei Speicherfehler geöffnet',"()=>{XA.meEdit(null,'u-testmob');$('#meHp').value='33';window.failStorage=MOB_KEY;try{XA.meSave();return S.modal==='mobedit'&&S.me.hp===33&&BESTIARY['u-testmob'][3]===25}finally{window.failStorage=null}}")
 t('Erneuter Speicherversuch übernimmt Entwurf',"()=>{XA.meSave();return S.modal===null&&BESTIARY['u-testmob'][3]===33&&ownMobs()[0].hp===33}")
 t('Fehlgeschlagene Monsterlöschung bleibt sichtbar',"()=>{XA.meEdit(null,'u-testmob');window.failStorage=MOB_KEY;try{XA.meDel();return S.modal==='mobedit'&&!!BESTIARY['u-testmob']&&ownMobs().length===1}finally{window.failStorage=null;S.modal=null;$('#modal').hidden=true}}")
 t('Begegnungsfehler nicht als Erfolg melden',"()=>{window.failStorage=ENC_KEY;try{const r=restoreExtras({enc:[{...e1,id:'e2'}]});return r.failed.includes('Begegnungen')&&!r.length&&encLoad().length===1}finally{window.failStorage=null}}")
 t('Chronik und Kampagnenbuch melden fehlgeschlagenen Import',"()=>{const c={frei:[{id:'a',t:1,k:'notiz',x:'Probe'}]};window.failStorage=CHR_KEY;const r=restoreExtras({chr:c});window.failStorage=KB_KEY;const s=restoreExtras({kb:c});window.failStorage=null;return r.failed.includes('Chronik')&&s.failed.includes('Personen, Orte, Aufträge')&&!r.length&&!s.length}")
 t('Fehlgeschlagener Spielabend erzeugt keinen Chronikeintrag',"()=>{const before=JSON.stringify(chrDb());window.failStorage=ST_DB;try{return standSave('frei',{x:'Probe'})===null&&JSON.stringify(chrDb())===before&&!standOf('frei').abende.length}finally{window.failStorage=null}}")
 t('Spielabend nach Speicherfreigabe gespeichert',"()=>!!standSave('frei',{x:'Probe'})&&standOf('frei').abende.length===1")
 t('Teilimport wird ausdrücklich als solcher protokolliert',"()=>{window.failStorage=ENC_KEY;try{importJson(payload({enc:[{...e1,id:'e3'}]}));return S.log.some(x=>x.label==='Teilweise geladen'&&x.detail.includes('Begegnungen'))}finally{window.failStorage=null}}")
 t('Beschädigte lokal gespeicherte Monster blockieren Installation nicht',"()=>{const old=ownMobs();localStorage.setItem(MOB_KEY,JSON.stringify([...old,{...m1,id:'bad',atks:{}}]));try{ownMobsLoad();return !!BESTIARY['u-testmob']&&!BESTIARY['u-bad']&&ownMobs().length===2}finally{ownMobsStore(old);ownMobsLoad()}}")
 t('Wiederholter Notizimport erzeugt keine weiteren Kopien',"()=>{localStorage.setItem('heldenbuch_dm_probe','Aktuell');restoreExtras({dmNotes:{probe:'Alt'}});const before=localStorage.getItem('heldenbuch_dm_probe');restoreExtras({dmNotes:{probe:'Alt'}});return before.includes('Alt')&&localStorage.getItem('heldenbuch_dm_probe')===before}")
 r.append(not err);print('Browserfehler:',err);b.close()
print(f'{sum(r)}/{len(r)} bestanden');sys.exit(not all(r))
