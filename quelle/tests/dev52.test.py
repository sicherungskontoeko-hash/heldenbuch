"""Isolated browser regression for reviewed rules. Simulated storage; no real network."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test'],['hb_dice_fx','aus']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']);a=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');err=[];a.on('pageerror',lambda e:err.append(str(e)));a.route('**/*',lambda r:r.abort());a.set_content(stub+html.read_text(),wait_until='domcontentloaded');a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')")
 def t(name,js):
  try:
   v=a.evaluate(js);assert v is True,repr(v);results.append(True);print('✔',name,flush=True)
  except Exception as e:results.append(False);print('✘',name,str(e),flush=True)
 t('Panther: Profil, Bewegung, Angriff und Bonusaktion',"()=>{const m=BESTIARY.panther;return m[1]==='1/4'&&m[2]===13&&m[3]===13&&m[4]==='3W8'&&m[5]==='15 m, Klettern 12 m'&&m[7][0][1]===5&&m[7][0][2]==='1W6+3'&&m[8].includes('Rückzug oder Verstecken')&&!m[8].includes('liegend')}")
 t('Berserkeraxt: Seltenheit, Einstimmung und Boni',"()=>{const d=MAGIC_ITEMS['berserker-axe'];return d.r==='selten'&&d.att&&d.curse&&d.wpn===1&&d.hpAttuned===1&&d.weaponKinds.join(',')==='battleaxe,greataxe,halberd'}")
 t('Berserkeraxt: Fluch und nächstgelegenes Ziel',"()=>{const x=MAGIC_ITEMS['berserker-axe'].text;return x.includes('Einstimmung geht der Fluch')&&x.includes('räumlich nächstgelegene')&&x.includes('SG 15')&&x.includes('18 m')}")
 t('Gebet: korrekte Würfel und Hochstufung ohne Zaubermodifikator',"()=>{let c=derive(newChar({cls:'cle',level:5}),{}),s=getSpell('prayer-of-healing');return s.time==='10 Minuten'&&s.range==='9 m'&&spellDice(s,2,c,7,{noSlot:true})==='2W8'&&spellDice(s,3,c,7,{noSlot:true})==='3W8'}")
 t('Testheld vorbereiten',"()=>{const ch=normChar(newChar({name:'Testheld',cls:'cle',level:5}));S.chars[ch.id]=ch;S.cur=ch.id;S.view='sheet';ch.play.hp=1;render();return cur()===ch}")
 t('Gebet: max. fünf Ziele, Hinweis auf Reichweite und Rast',"()=>{healPrompt(cur(),5,'Gebet der Heilung',5,{prayer:true});let p=$('#prompt');return S.healPend.max===5&&p.textContent.includes('10 Minuten')&&p.textContent.includes('kurzen Rast')&&p.textContent.includes('letzten langen Rast')}")
 t('Abgelehnte Zielbestätigung verändert keine TP',"()=>{window.confirm=()=>false;XA.healGo(null,'me',null,cur());return cur().play.hp===1&&!cur().play.res.hb_prayer_received&&S.healPend.done.length===0}")
 t('Bestätigung heilt und markiert empfangenes Gebet',"()=>{window.confirm=()=>true;XA.healGo(null,'me',null,cur());return cur().play.hp===6&&cur().play.res.hb_prayer_received===1&&S.healPend.done.includes('me')}")
 t('Zweiter Zauber kann nicht dasselbe eigene Ziel heilen',"()=>{XA.healGo(null,'x',null,cur());healPrompt(cur(),5,'Gebet der Heilung',5,{prayer:true});let btn=$('#prompt [data-arg=me]');XA.healGo(null,'me',null,cur());return btn.disabled&&cur().play.hp===6&&!S.healPend.done.includes('me')}")
 t('Normale Heilung bleibt möglich',"()=>{XA.healGo(null,'x',null,cur());healPrompt(cur(),3,'Wunden heilen',false);XA.healGo(null,'me',null,cur());return cur().play.hp===9&&cur().play.res.hb_prayer_received===1}")
 t('Kurze Rast behält Markierung, lange Rast löscht sie',"()=>{const ch=cur();doRest(ch,'short',true,true);let a=ch.play.res.hb_prayer_received===1;doRest(ch,'long',true,true);return a&&!ch.play.res.hb_prayer_received}")
 t('Nach langer Rast ist das Ziel wieder freigegeben',"()=>{healPrompt(cur(),5,'Gebet der Heilung',5,{prayer:true});let btn=$('#prompt [data-arg=me]');return !btn.disabled}")
 t('Echter Zaubervorgang: ein Platz und Gebet-Dialog',"()=>{XA.healGo(null,'x',null,cur());const ch=normChar(newChar({name:'Kleriker',cls:'cle',level:5,spells:['prayer-of-healing']}));S.chars[ch.id]=ch;S.cur=ch.id;S.view='sheet';render();castSpell(ch,'prayer-of-healing',2,'slot');return ch.play.slots[2]===1&&S.healPend?.prayer===true&&S.healPend.max===5}")
 results.append(not err);print('Browserfehler:',err);b.close()
print(f'{sum(results)}/{len(results)} bestanden');sys.exit(not all(results))
