"""dev57 editorial audit. Frozen dev56 runtime baseline; offline Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,json,hashlib
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test'],['hb_dice_fx','aus']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']);a=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');err=[];a.on('pageerror',lambda e:err.append(str(e)));a.route('**/*',lambda r:r.abort());a.set_content(stub+html.read_text(),wait_until='domcontentloaded');a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')")
 snapshot=a.evaluate('''()=>{const strip=(o)=>JSON.stringify(o,(k,v)=>k==='flavor'||k==='desc'?undefined:typeof v==='function'?v.toString():v);return {rules:strip({spells:SPELLS,classes:CLASSES,species:SPECIES,bg:BACKGROUNDS,items:MAGIC_ITEMS,monsters:BESTIARY}),flav:SPELL_FLAV,classes:Object.entries(CLASSES).map(([id,c])=>({id,flavor:c.flavor,subs:c.subs.map(s=>({id:s.id,desc:s.desc}))})),species:Object.entries(SPECIES).map(([id,s])=>({id,flavor:s.flavor})),bg:Object.entries(BACKGROUNDS).map(([id,s])=>({id,flavor:s.flavor})),ids:Object.keys(SPELLS),adventures:[ADV_MACHTADER,ADV_KRUG]}}''')
 digest=hashlib.sha256(snapshot['rules'].encode()).hexdigest()
 if os.getenv('FC_BASELINE_OUTPUT'):
  del snapshot['rules'];snapshot['digest']=digest;Path(os.environ['FC_BASELINE_OUTPUT']).write_text(json.dumps(snapshot,ensure_ascii=False,indent=2));print('Baseline',digest);sys.exit(0)
 baseline=json.loads((root/'tests/dev57-baseline.json').read_text());checks=[]
 def check(name,v):
  checks.append(bool(v));print(('✔' if v else '✘'),name,flush=True)
 check('Regeldaten inkl. Gegenstände und Monster unverändert',digest==baseline['digest'])
 check('368 Zauber vollständig zugeordnet',len(snapshot['flav'])==368 and set(snapshot['flav'])==set(baseline['flav'])==set(snapshot['ids']))
 check('65 Zauber-Flavourtexte gestrafft',sum(v!=baseline['flav'][k] for k,v in snapshot['flav'].items())==65)
 check('22 Klassen und 82 Unterklassen erhalten',len(snapshot['classes'])==22 and sum(len(c['subs']) for c in snapshot['classes'])==82)
 check('4 Klassenbeschreibungen überarbeitet',sum(c['flavor']!=d['flavor'] for c,d in zip(snapshot['classes'],baseline['classes']))==4)
 check('5 Unterklassenbeschreibungen geändert',sum(s['desc']!=t['desc'] for c,d in zip(snapshot['classes'],baseline['classes']) for s,t in zip(c['subs'],d['subs']))==5)
 check('4 Volks- und 4 Hintergrundbeschreibungen geändert',sum(s['flavor']!=t['flavor'] for s,t in zip(snapshot['species'],baseline['species']))==4 and sum(s['flavor']!=t['flavor'] for s,t in zip(snapshot['bg'],baseline['bg']))==4)
 check('Keine leeren Zauber-Flavourtexte oder Markup',all(isinstance(v,str) and v.strip() and '<' not in v for v in snapshot['flav'].values()))
 def narration(adv):
  return [b for c in adv['chapters'] for s in c['scenes'] for b in s['blocks'] if b.get('t')=='vorlese']
 def stripped(adv):
  import copy
  a=copy.deepcopy(adv)
  for b in narration(a): b['ps']=['' for _ in b['ps']]
  return a
 for i,name in enumerate(['Machtader','Krug']):
  current,previous=snapshot['adventures'][i],baseline['adventures'][i]
  check(name+': alle Daten ausser Vorlesetexten unverändert',stripped(current)==stripped(previous))
  check(name+': Vorlesetexte gezielt geändert',sum(x!=y for x,y in zip(narration(current),narration(previous)))==(5 if i==0 else 4))
 check('Flavour und Regeltext im Zauberbuch getrennt',a.evaluate("()=>typeof SPELL_FLAV['hold-person']==='string'&&SPELLS['hold-person'].text.includes('WEI-Rettungswurf')"))
 check('Keine Browserfehler',not err);b.close()
print(f'{sum(checks)}/{len(checks)} bestanden');sys.exit(not all(checks))
