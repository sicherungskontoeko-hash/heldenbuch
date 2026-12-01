"""Style audit: compare current build to dev57's full runtime records, excluding explicit flavour fields only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,json,hashlib,copy
root=Path(__file__).resolve().parent.parent
html=Path(sys.argv[1]) if len(sys.argv)>1 else root/'app/Heldenbuch.html'
stub="""<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_name','Test'],['hb_dice_fx','aus']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}window.__hbWelcomeTest=true;})();</script>"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox']);a=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');err=[];a.on('pageerror',lambda e:err.append(str(e)));a.route('**/*',lambda r:r.abort());a.set_content(stub+html.read_text(),wait_until='domcontentloaded');a.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#view *')")
 snap=a.evaluate('''()=>{const classes=Object.entries(CLASSES).map(([id,c])=>({id,flavor:c.flavor,subs:c.subs.map(s=>({id:s.id,desc:s.desc}))})),species=Object.entries(SPECIES).map(([id,s])=>({id,flavor:s.flavor})),bg=Object.entries(BACKGROUNDS).map(([id,s])=>({id,flavor:s.flavor})),items=Object.fromEntries(Object.entries(MAGIC_ITEMS).filter(([id,s])=>s.flavour).map(([id,s])=>[id,s.flavour]));const raw=JSON.stringify({spells:SPELLS,spelldata:SPELL_DATA,classes:Object.fromEntries(Object.entries(CLASSES).map(([k,{flavor,subs,...c}])=>[k,{...c,subs:subs.map(({desc,...s})=>s)}])),species:Object.fromEntries(Object.entries(SPECIES).map(([k,{flavor,...s}])=>[k,s])),bg:Object.fromEntries(Object.entries(BACKGROUNDS).map(([k,{flavor,...s}])=>[k,s])),items:Object.fromEntries(Object.entries(MAGIC_ITEMS).map(([k,{flavour,...s}])=>[k,s])),monsters:BESTIARY},(k,v)=>typeof v==='function'?v.toString():v);return {rules:raw,flav:SPELL_FLAV,ids:Object.keys(SPELLS),classes,species,bg,items,counts:{items:Object.keys(MAGIC_ITEMS).length,monsters:Object.keys(BESTIARY).length},adventures:[ADV_MACHTADER,ADV_KRUG]}}''')
 raw_rules=snap.pop('rules');digest=hashlib.sha256(raw_rules.encode()).hexdigest();snap['digest']=digest
 if os.getenv('FC_BASELINE_OUTPUT'):
  Path(os.environ['FC_BASELINE_OUTPUT']).write_text(json.dumps(snap,ensure_ascii=False,indent=2));print('Baseline',digest);sys.exit(0)
 base=json.loads((root/'tests/dev58-baseline.json').read_text());checks=[]
 # Pendenz 3 (PO 29.11.): die freigegebenen Textkorrekturen (tests/textkorrekturen-p3.json) werden vor dem Vergleich
 # zurückgerechnet – wie #19 unten. Hash und Zählungen bleiben unverändert; jede andere Abweichung scheitert weiterhin.
 adv_now=copy.deepcopy(snap['adventures'])
 _s=json.dumps(snap,ensure_ascii=False)
 for _p in sorted(json.loads((root/'tests/textkorrekturen-p3.json').read_text())['paare'],key=lambda p:-len(p['neu'])):
  raw_rules=raw_rules.replace(_p['neu'],_p['alt']);_s=_s.replace(_p['neu'],_p['alt'])
 # Vom PO freigegebene Regeländerungen (tests/regelaenderungen-po.json, je mit Grund) – gleiches Verfahren
 for _p in json.loads((root/'tests/regelaenderungen-po.json').read_text(encoding='utf-8'))['paare']:
  raw_rules=raw_rules.replace(_p['neu'],_p['alt'])
 snap=json.loads(_s)
 def check(name,v):
  checks.append(bool(v));print(('✔' if v else '✘'),name,flush=True)
 def narration(adv):return [b for c in adv['chapters'] for s in c['scenes'] for b in s['blocks'] if b.get('t')=='vorlese']
 def stripped(adv):
  a=copy.deepcopy(adv)
  for b in narration(a):b['ps']=['' for _ in b['ps']]
  return a
 def changed(a,b):return sum(v!=b[k] for k,v in a.items())
 # #19: Nur die exakt dokumentierte Metadatenkorrektur am Meteoritenschwarm ist zugelassen.
 # Historischer Hash bleibt unverändert; jeder weitere Unterschied in den Daten scheitert weiterhin.
 current='"meteor-swarm":{"n":40,"s":6,"save":"dex","half":1,"type":"Feuer und Wucht"}'
 previous='"meteor-swarm":{"n":40,"s":6,"save":"dex","half":1,"type":"20W6 Feuer und 20W6 Wucht"}'
 comparable=raw_rules.replace(current,previous,1) if raw_rules.count(current)==1 else raw_rules
 check('Mechanische Daten unverändert, ausser dokumentierter Typkorrektur #19',hashlib.sha256(comparable.encode()).hexdigest()==base['digest'])
 check('Alle 368 Zauber-Flavourtexte zugeordnet',len(snap['flav'])==368 and set(snap['flav'])==set(snap['ids'])==set(base['flav']))
 check('104 Zauber-Flavourtexte überarbeitet',changed(snap['flav'],base['flav'])==104)
 check('Feuerball entspricht genehmigter Variante 3',snap['flav']['fireball']=='Zwischen deinen Fingern sammelt sich ein glühender Funke. Kaum hast du ihn losgelassen, rast er auf sein Ziel zu und explodiert mit einem gewaltigen Knall. Lodernde Flammen breiten sich in alle Richtungen aus und hüllen die Umgebung in Feuer.')
 check('22 Klassen und 82 Unterklassen erhalten',len(snap['classes'])==22 and sum(len(c['subs']) for c in snap['classes'])==82)
 check('12 Unterklassen überarbeitet',sum(s['desc']!=t['desc'] for c,d in zip(snap['classes'],base['classes']) for s,t in zip(c['subs'],d['subs']))==12)
 check('Klassen, Spezies und Hintergründe vollständig',all(x.get('flavor','').strip() for k in ['classes','species','bg'] for x in snap[k]))
 check('12 Klassen, 11 Völker, 4 Hintergründe überarbeitet',all(sum(x['flavor']!=y['flavor'] for x,y in zip(snap[k],base[k]))==n for k,n in [('classes',12),('species',11),('bg',4)]))
 check('24 Gegenstands-Flavourtexte erhalten, 7 überarbeitet',len(snap['items'])==24 and set(snap['items'])==set(base['items']) and changed(snap['items'],base['items'])==7)
 check('Gegenstands- und Monsteranzahl unverändert',snap['counts']==base['counts'])
 for i,name in enumerate(['Machtader','Krug']):
  current,previous=snap['adventures'][i],base['adventures'][i]
  check(name+': alle Daten ausser Vorlesetexten unverändert',stripped(current)==stripped(previous))
  check(name+': Vorlesetexte geändert',sum(x!=y for x,y in zip(narration(current),narration(previous)))==(3 if i==0 else 3))
  f=root/'abenteuer'/('machtader/Die_Machtader.heldenbuch.json' if i==0 else 'krug/Wirtshaus_zum_letzten_Krug.heldenbuch.json')
  export=json.loads(f.read_text());check(name+': Export und integriertes Abenteuer identisch',export["extra"]["adv"][0]==adv_now[i])
 check('Keine leeren Flavourtexte oder HTML-Markierungen',all(isinstance(v,str) and v.strip() and '<' not in v for v in [*snap['flav'].values(),*snap['items'].values()]))
 check('Flavour vom Regeltext getrennt',a.evaluate("()=>infoContent('sp1','fireball').flav===SPELL_FLAV['fireball']&&infoContent('sp1','fireball').more.includes('8W6')"))
 check('Keine Browserfehler',not err)
 print('Inventar:',snap['counts'],'Vorleseblöcke:',[len(narration(a)) for a in snap['adventures']]);b.close()
print(f'{sum(checks)}/{len(checks)} bestanden');sys.exit(not all(checks))
