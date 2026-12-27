/* dev.25 – Bollwerk-Schadensübernahme */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(process.env.FC_TEST_HTML||path.join(__dirname,'../index.html'),'utf8');
const stub=`<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});let pass=0,fail=0,errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.abort());await p.setContent(stub+html,{waitUntil:'domcontentloaded'});
await p.evaluate(()=>{window.mk8=(o={})=>{let h=normChar(newChar(o));S.chars={[h.id]:h};S.cur=h.id;S.rules={strict:true};S.view='sheet';S.mg='werte';S.camp='';UID=null;S.table={};S.combat=null;S.healPend=null;S.effFormCtx=null;localStorage.removeItem('hb_echt');S.echtV='';S.mode='normal';S.dp=S.sa=S.orb=S.applyPend=S.hitPend=null;S.hitQ=[];S.npcA=null;S.lastAtkRoll=S.lastRoll=null;S.specialSpell=S.sv=S.spark=S.sc=S.lohPend=S.vampPend=null;S.meta={};S.tgt='';S.modal=null;$('#modal').hidden=true;orbPrompt('');h.play.hp=derive(h,S.hb).hpMax;turnReset(h);return h};window.weapon5=(h)=>derive(h,S.hb).attacks.find(a=>a.idx===0)});
const t=async(name,fn,args)=>{try{let x=await p.evaluate(fn,args);if(x!==true)throw Error(JSON.stringify(x));pass++;console.log('✔ '+name)}catch(e){fail++;console.log('✘ '+name+': '+e.message)}};
await p.evaluate(()=>{window.h22=(o={})=>{let h=mk8(o);h.play.localFight=true;S.specialSpell=S.sv=S.spark=S.sc=S.wsPend=S.tsPend=null;return h};window.ma22=(o={})=>h22({cls:'ma',level:5,opts:['impuls','schild','panzer','analyse','flamme','rakete'],...o});window.opts22=h=>derive(h,S.hb).optSets[0];window.fix22=(fn,v=.5)=>{let old=Math.random;Math.random=()=>v;try{return fn()}finally{Math.random=old}};window.confirm=()=>true;});

await p.evaluate(()=>{window.h24=(o={})=>{let h=h22(o);S.hxCellPend=S.hxGuardPend=null;return h};window.init24=h=>fix22(()=>d20(0,'Initiative',{kind:'init:dex'}));window.click24=(act,arg)=>{let b=[...document.querySelectorAll('[data-act="'+act+'"]')].find(b=>b.dataset.arg===arg);if(!b)return false;b.click();return true};window.no24=fn=>{let old=window.confirm;window.confirm=()=>false;try{return fn()}finally{window.confirm=old}};});

await p.evaluate(()=>{window.g25=(o={})=>h24({cls:'hxguard',level:5,sub:'bastion',...o});window.go25=(n,a='ok')=>{let el=$('#hxGuardN');if(el&&n!==null)el.value=n;let b=document.querySelector('[data-act="hxGuardGo"][data-arg="'+a+'"]');return !!b&&fix22(()=>XA.hxGuardGo(b,a));};window.ask25=(h,save=false)=>turnRun(h,save?'f:hx_use_hxg_save':'f:hx_intercept');});
await t('Dialog ohne Reaktionsverbrauch',()=>{let h=g25();ask25(h);return !!S.hxGuardPend&&!turnSt(h).r});
await t('Abbruch ohne Reaktion oder TP-Verlust',()=>{let h=g25(),hp=h.play.hp;ask25(h);return go25(null,'x')&&!turnSt(h).r&&h.play.hp===hp});
await t('Ungültiger Schaden bleibt ohne Verbrauch',()=>{let h=g25();ask25(h);return !go25('')&&!go25(0)&&!go25(-1)&&!go25(1.5)&&!go25(1000001)&&!turnSt(h).r});
/* PO 25.12. (Klassen und Völker spannender): Werte geändert, Ziel der Prüfung bleibt */
await t('Schadensübernahme: Hälfte des ursprünglichen Schadens, nie mehr',()=>{let h=g25(),hp=h.play.hp;ask25(h);return go25(2)&&h.play.hp===hp-1&&turnSt(h).r===1&&S.log.some(x=>x.label==='Abfangen'&&x.total===2&&x.detail.includes('noch 0'))});
await t('Lebenswacht Stufe 5 trägt die Hälfte (abgerundet)',()=>{let h=g25({sub:'protector'}),hp=h.play.hp;ask25(h);return go25(3)&&h.play.hp===hp-1});
await t('Lebenswacht Stufe 6 trägt keinen eigenen Schaden',()=>{let h=g25({level:6,sub:'protector'}),hp=h.play.hp;ask25(h);return go25(6)&&h.play.hp===hp&&turnSt(h).r===1});
await t('Halbe Last von 1 ist 0; Reaktion verbraucht',()=>{let h=g25({level:6,sub:'protector'}),hp=h.play.hp;ask25(h);return go25(1)&&h.play.hp===hp&&turnSt(h).r===1});
await t('Temporäre TP werden zuerst abgezogen',()=>{let h=g25(),hp=h.play.hp;h.play.temp=2;ask25(h);return go25(6)&&h.play.hp===hp-1&&h.play.temp===0});
await t('Stufe 20 würfelt W10 und W6',()=>{let h=g25({level:20}),hp=h.play.hp;ask25(h);return go25(100)&&S.log.some(x=>x.label==='Abfangen'&&/1W10.*1W6/.test(x.detail))&&h.play.hp<hp});
await t('Letzter Halt: verhindert 0 TP',()=>{let h=g25({level:15});h.play.hp=1;ask25(h);return go25(2)&&h.play.hp===1&&h.play.res.hxg_hold===1});
await t('Letzter Halt: verbraucht, kein zweites Mal',()=>{let h=g25({level:15});h.play.hp=1;h.play.res.hxg_hold=1;ask25(h);return go25(2)&&h.play.hp===0&&h.play.res.hxg_hold===1});
/* PO 27.12. («alles einbauen»): gilt für jeden Schaden, nicht nur beim Abfangen */
await t('Letzter Halt gilt bei jedem Schaden',()=>{let h=g25({level:15});h.play.hp=1;hpChange(h,'dmg',2);return h.play.hp===1&&h.play.res.hxg_hold===1});
await t('Letzter Halt nicht bei sofortigem Tod',()=>{let h=g25({level:15});h.play.hp=1;hpChange(h,'dmg',derive(h,S.hb).hpMax+1,false,'hx_intercept');return h.play.dead&&!h.play.res.hxg_hold});
await t('Letzter Halt ist keine freie manuelle Nutzung',()=>{let h=g25({level:15});return !turnOpts(derive(h,S.hb)).some(x=>x.id==='f:hx_use_hxg_hold')});
await t('Rettender Zug ab Stufe 14',()=>{let h=g25({level:14,sub:'protector'}),hp=h.play.hp;ask25(h,true);return go25(null)&&h.play.res.hxg_save===1&&turnSt(h).r===1&&hp-h.play.hp===12});
await t('Rettender Zug nur Lebenswacht',()=>{let h=g25({level:14});ask25(h,true);return !S.hxGuardPend&&!turnSt(h).r});
await t('Rettender Zug erst ab 14',()=>{let h=g25({level:13,sub:'protector'});ask25(h,true);return !S.hxGuardPend&&!turnSt(h).r});
await t('Rettender Zug nicht zweimal',()=>{let h=g25({level:14,sub:'protector'});h.play.res.hxg_save=1;ask25(h,true);return !S.hxGuardPend&&!turnSt(h).r});
/* PO 26.12. (Level A): Letzter Halt gilt auch für Rettender Zug, siehe regelaenderungen-po.json */
await t('Rettender Zug löst Letzten Halt aus',()=>{let h=g25({level:15,sub:'protector'});h.play.hp=1;ask25(h,true);return go25(null)&&h.play.hp===1&&h.play.res.hxg_hold===1});
await t('Bereits verbrauchte Reaktion sperrt Dialog',()=>{let h=g25();turnSt(h).r=1;ask25(h);return !S.hxGuardPend});
await t('Nach Zugwechsel alter Dialog ungültig',()=>{let h=g25(),hp=h.play.hp;ask25(h);turnReset(h);return !go25(2)&&h.play.hp===hp&&!turnSt(h).r});
await t('Kampfunfähig nach Dialogöffnung: kein Verbrauch',()=>{let h=g25();ask25(h);h.play.hp=0;return !go25(2)&&!turnSt(h).r});
await t('Alter Button nach Abbruch kann nichts anwenden',()=>{let h=g25(),hp=h.play.hp;ask25(h);let old=$('[data-act="hxGuardGo"][data-arg="ok"]');go25(null,'x');ask25(h);$('#hxGuardN').value=2;return !XA.hxGuardGo(old,'ok')&&h.play.hp===hp&&!turnSt(h).r});
await t('Fremde TP unverändert',()=>{let h=g25(),ally=normChar(newChar({cls:'fig',level:5}));S.chars[ally.id]=ally;let hp=ally.play.hp;ask25(h);return go25(5)&&ally.play.hp===hp});
/* PO 3.12.: Auslöser-Rückfrage entfernt */
await t('Zähigkeit: ohne Rückfrage, verbraucht Reaktion und Nutzung',()=>{let h=g25({level:14});no24(()=>turnRun(h,'f:hx_use_hxg_hard'));return turnSt(h).r===1&&h.play.res.hxg_hard===1});
await t('Eigene Würfel: eingegebener Abfangwürfel wird benutzt',()=>{let h=g25(),hp=h.play.hp;ask25(h);localStorage.setItem('hb_echt','1');S.echtV='1';let n=1+Math.max(1,derive(h,S.hb).mod.con);let ok=go25(100)&&h.play.hp===hp-n;localStorage.removeItem('hb_echt');return ok});
await t('Letzter Halt: kurze Rast erhält Verbrauch, lange setzt zurück',()=>{let h=g25({level:15});h.play.res.hxg_hold=1;doRest(h,'short',true,true);let used=h.play.res.hxg_hold===1;doRest(h,'long',true,true);return used&&!h.play.res.hxg_hold});
await t('Rettender Zug: Abbruch ohne Verbrauch',()=>{let h=g25({level:14,sub:'protector'});ask25(h,true);return go25(null,'x')&&!h.play.res.hxg_save&&!turnSt(h).r});
await t('Heldenwechsel: Dialog kann nicht auf anderen Helden angewendet werden',()=>{let h=g25(),hp=h.play.hp;ask25(h);let other=normChar(newChar({cls:'fig',level:5}));S.chars[other.id]=other;S.cur=other.id;return !go25(2)&&h.play.hp===hp&&!turnSt(h).r});
for(const [species,choice,id,cost,res] of [['hxgolem','forged','hx_gefu','r','hxsp_gefu'],['hxleaf','','hx_root','r','hxs_root'],['hxbone','','hx_spikes','r','hxs_spike'],['hxtail','','hx_tail','r','hxs_tail'],['hxfey','','hx_invite','b','hxs_invite'],['hxsilk','','hx_dust','b','hxs_dust']]){
 /* Seidenstaub: seit 26.12. Rettungswurf bei der SL statt Auslöser-Rückfrage (klassen-umbau) */ if(id!=='hx_dust')await t(id+': Auslöser ablehnen kostet nichts',([species,choice,id,cost,res])=>{let h=g25({species,speciesChoice:choice});no24(()=>turnRun(h,'f:'+id));return !turnSt(h)[cost]&&!h.play.res[res]},[species,choice,id,cost,res]);
 await t(id+': bestätigter Auslöser verbraucht genau eine Nutzung',([species,choice,id,cost,res])=>{let h=g25({species,speciesChoice:choice});turnRun(h,'f:'+id);return turnSt(h)[cost]===1&&(!res||h.play.res[res]===1)},[species,choice,id,cost,res]);
}
for(const w of [320,390,768]){await p.setViewportSize({width:w,height:844});await t(w+' px: Schadensdialog',()=>{let h=g25();ask25(h);let e=document.querySelector('.hx-guard');return !!e&&document.documentElement.scrollWidth<=innerWidth+1&&[...e.querySelectorAll('button,input')].every(b=>b.getBoundingClientRect().height>=44)})}
if(process.env.FC_SCREENSHOTS){await p.setViewportSize({width:390,height:844});await p.evaluate(()=>{let h=g25({level:20,sub:'protector'});render();ask25(h);$('#hxGuardN').value=14;$('#toast').hidden=true;$('#mini').replaceChildren()});await p.screenshot({path:process.env.FC_SCREENSHOTS+'/dev25_abfangen.png'});}
await b.close();if(errors.length){fail++;console.log('✘ Browserfehler '+JSON.stringify(errors));}console.log(`${pass} / ${pass+fail} bestanden`);process.exit(fail?1:0);})().catch(e=>{console.error(e);process.exit(1)});
