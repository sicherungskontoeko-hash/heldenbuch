/* Grossprüfung Teil B (kein Teil von run-all): node tests/alles-aktionen.js <klasse> [startwert] [sekunden] [ausgabeordner]
   braucht index.html oder FC_TEST_HTML. Jede Aktion jeder Unterklasse wirklich ausführen (allein, am Tisch mit SL), Fenster durchklicken, dann Zufallskampf mit Rasten */
const { chromium } = require('playwright'),fs=require('fs'),path=require('path');
const K=process.env.FC_TEST_HTML||path.join(__dirname,'../index.html'),cls=process.argv[2],SEED=+(process.argv[3]||1),SEK=+(process.argv[4]||85),OUT=process.argv[5]||'.';
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await p.route('**/*',r=>r.abort());const er=[];p.on('pageerror',e=>er.push(e.message+' @ '+(e.stack||'').split('\n').slice(1,3).join('|').replace(/about:blank:/g,'')));
await p.setContent('<script>(()=>{for(const k of ["localStorage","sessionStorage"]){const m=new Map([["hb_sample_done","1"],["hb_dice_fx","aus"],["hb_name","T"]]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;const st=window.setTimeout.bind(window);window.setTimeout=(f,d,...a)=>st(f,d>=100&&d<=1000?4:d,...a);})();</script>'+fs.readFileSync(K,'utf8'),{waitUntil:'domcontentloaded'});
const r=await p.evaluate(async([cls,SEED,SEK])=>{
 let sd=SEED*7919;const R=()=>{sd=(sd*1103515245+12345)&0x7fffffff;return sd/0x80000000},pick=a=>a[Math.floor(R()*a.length)];
 const F={},hit=(k,ex)=>{(F[k]=F[k]||{n:0,ex:[]}).n++;if(F[k].ex.length<4)F[k].ex.push(ex)};
 const W=ms=>new Promise(r=>setTimeout(r,ms)),BAD=/undefined|NaN|\[object|Infinity/;let asks=0;
 window.confirm=()=>{asks++;return R()<.75};window.alert=()=>{};window.prompt=()=>'5';
 let ctx='';const acts=new Set();window.addEventListener('error',e=>hit('Skriptfehler: '+e.message,ctx));
 const V=[];for(const[k,s]of Object.entries(SPECIES)){const o=s.choice?Object.keys(s.choice.opts):[''];o.forEach(x=>V.push([k,x]))}
 const C=CLASSES[cls],subs=(C.subs||[C.sub]).map(s=>s.id);let vi=SEED*5;
 const mk=(sub,level,[sp,cho])=>{const sps=Object.values(SPELLS).filter(s=>s.classes.includes(cls));
  const h=normChar(newChar({name:'Test',cls,sub,level,species:sp,speciesChoice:cho,bgPlus:{},armor:pick(['none','leather','chainmail']),shield:R()<.3,weapons:[{w:'longsword'},{w:'dagger'},{w:'longbow'}],opts:C.options?Object.keys(C.options.list):[],cantrips:sps.filter(s=>!s.lvl).slice(0,4).map(s=>s.id),spells:sps.filter(s=>s.lvl).sort(()=>R()-.5).slice(0,14).map(s=>s.id),items:[{uid:'p1',id:'potion-heal',qty:3,eq:true}]}));
  h.base={str:16,dex:14,con:14,int:16,wis:16,cha:16};h.bgPlus={};S.chars={[h.id]:h};S.cur=h.id;S.rules={};S.mode='normal';S.camp='';S.combat=null;S.meta={dm:null,mercy:{}};S.dp=S.sa=S.sv=S.applyPend=S.tgtAsk=S.hitPend=null;S.hitQ=[];S.log=[];S.undo=[];S.redo=[];S.tgt='';S.table={};orbPrompt('');h.play.hp=derive(h,S.hb).hpMax;UID=UID||'ich';h.play.localFight=true;turnReset(h);S.view='sheet';return h};
 const fight=()=>{S.camp='RAUM';S.meta={dm:'sl',mercy:{}};S.combat={id:'k'+Math.floor(R()*1e9),active:true,round:1,turn:'p:'+UID,order:[],npcs:['a','b','c'].map(id=>({id,name:'Goblin '+id,v:5,hp:50,hpMax:50,ac:12,cond:[]})),log:[],effects:[]};S.combatSeen='RAUM';S.tgt='n:a';S.adjFoe=false;S.distMemo=S.atkDist=null};
 const check=(h,w)=>{let c;try{c=derive(h,S.hb)}catch(e){return hit('derive nach Aktion: '+e.message,w)}const P=h.play;
  if(P.hp!==null&&(!Number.isFinite(+P.hp)||P.hp<0||P.hp>c.hpMax))hit('TP ausserhalb: ',w+' '+P.hp+'/'+c.hpMax);
  if(!Number.isFinite(+P.temp)||P.temp<0)hit('Temp-TP kaputt',w+' '+P.temp);
  for(const[k,v]of Object.entries(P.res||{})){const r=c.res.find(x=>x.k===k);if(!Number.isFinite(+v)||v<0||(r&&v>r.max))hit('Ressource ausserhalb '+k,w+' '+v+'/'+(r&&r.max))}
  for(const k of ['ac','speed','init','hpMax'])if(!Number.isFinite(c[k]))hit('Wert kaputt '+k,w);
  for(const l of S.log.slice(0,6)){const t=[l.label,l.total,l.detail].join(' ');if(BAD.test(t))hit('Verlauf kaputt: '+String(l.label),w+' · '+t.slice(0,150))}
  const pt=document.getElementById('prompt').textContent;if(BAD.test(pt))hit('Fenster kaputt',w+' · '+pt.slice(0,160))};
 /* offenes Fenster mit sichtbaren Knöpfen abarbeiten */
 const clear=async(h,w)=>{let last='';for(let i=0;i<14;i++){await W(3);for(let q=0;q<6&&(S.dp||S.sa)&&!document.getElementById('prompt').textContent;q++)await W(5);const root=(S.modal&&!document.getElementById('modal').hidden)?document.getElementById('modal'):document.getElementById('prompt');const B=[...root.querySelectorAll('button:not([disabled])')].filter(x=>!/tip|help|info|dice3d/i.test(x.dataset.act||''));if(!B.length)return true;
   root.querySelectorAll('input[type=checkbox]').forEach(x=>{if(R()<.5){x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}))}});root.querySelectorAll('select').forEach(x=>{if(x.options.length&&R()<.5){x.selectedIndex=Math.floor(R()*x.options.length);x.dispatchEvent(new Event('change',{bubbles:true}))}});root.querySelectorAll('input[type=number]').forEach(x=>{if(!x.value){x.value=String(1+Math.floor(R()*10));x.dispatchEvent(new Event('input',{bubbles:true}))}});
   const live=[...root.querySelectorAll('button:not([disabled])')].filter(x=>!/tip|help|info|dice3d/i.test(x.dataset.act||''));if(!live.length)return true;last=root.textContent.slice(0,90);
   const g=live.find(x=>/dpRoll|saHit|Schaden|Weiter|Fertig|Bestätigen|Anwenden|Übernehmen/.test((x.dataset.act||'')+x.textContent));const neu=live.filter(x=>!acts.has((x.dataset.act||'')+':'+(x.dataset.arg||'').slice(0,14)));const x=neu.length&&R()<.7?pick(neu):(g&&R()<.6)?g:pick(live);acts.add((x.dataset.act||'')+':'+(x.dataset.arg||'').slice(0,14));try{x.click()}catch(e){hit('Klick '+(x.dataset.act||'')+': '+e.message,w)}check(h,w+' › '+(x.dataset.act||x.textContent.slice(0,20)))}
  S.dp=S.sa=S.sv=S.sc=S.applyPend=null;orbPrompt('');S.modal=null;document.getElementById('modal').hidden=true;return last};
 const zu=()=>{S.dp=S.sa=S.sv=S.sc=S.applyPend=S.tgtAsk=S.hitPend=null;orbPrompt('');S.modal=null;document.getElementById('modal').hidden=true};
 let runs=0,steps=0,opts=new Set(),stumm={};const t0=performance.now(),MAX=SEK*1000;let volk=0;
 /* 0) jede Volksvariante: alle Aktionen, die der Mensch nicht hat, dazu 0 TP, neuer Zug und Rasten */
 const own={};for(const lv of [1,5,11,17]){const h=mk(subs[0],lv,['human','']);fight();h.play.localFight=false;turnReset(h);own[lv]=new Set(turnOpts(derive(h,S.hb)).map(o=>o.id))}
 v0:for(let i=0;i<V.length*4;i++){const v=V[(i*7)%V.length],lv=[1,5,11,17][(i+Math.floor(i/V.length)+SEED)%4],sub=subs[(i+SEED)%subs.length];if(performance.now()-t0>MAX*.35){hit('Hinweis: Zeit für Völker erschöpft',i+'/'+V.length*4);break}
  for(const sl of [true,false]){const neu=()=>{const h=mk(sub,lv,v);if(sl){fight();h.play.localFight=false}h.play.hp=Math.max(1,Math.floor(h.play.hp*.6));turnReset(h);S.log=[];return h};let h=neu();
   for(const o of turnOpts(derive(h,S.hb))){if(own[lv].has(o.id)||o.id.startsWith('atk')||o.empty)continue;const sm=S.cur&&Object.values(CLASSES[cls].subs||[]).length&&!FEAT_ACTIONS.some(f=>'f:'+f.id===o.id);h=neu();volk++;ctx='Volk '+(sl?'sl ':'allein ')+cls+'/'+sub+' '+lv+' '+v.join(':')+' '+o.id;opts.add(o.id);try{turnRun(h,o.id)}catch(e){hit('Aktion wirft: '+o.id+': '+e.message,ctx);zu();continue}check(h,ctx);await clear(h,ctx)}
   h=neu();ctx='Volk 0 TP '+(sl?'sl ':'allein ')+cls+'/'+sub+' '+lv+' '+v.join(':');volk++;try{hpChange(h,'dmg',+h.play.hp);check(h,ctx);await clear(h,ctx);turnReset(h);startOfTurn(h);check(h,ctx);S.combat=null;h.play.localFight=false;d20(0,'Initiative',{kind:'init'});check(h,ctx);await clear(h,ctx);doRest(h,'short',true,true);check(h,ctx);doRest(h,'long',true,true);check(h,ctx)}catch(e){hit('Volk 0 TP wirft: '+e.message,ctx)}zu()}}
 /* 1) jede Aktion einzeln, Angriffe fünfmal hintereinander auf dasselbe Ziel */
 outer:for(const mode of ['sl','allein'])for(const lv of [20,11,5,3,1])for(const sub of subs){const v=V[vi++%V.length];
   const h0=mk(sub,lv,v);if(mode==='sl'){fight();h0.play.localFight=false}turnReset(h0);let L;try{L=turnOpts(derive(h0,S.hb))}catch(e){hit('turnOpts: '+e.message,sub+lv+v);continue}
   for(const o of L){if(o.id.startsWith('std:')||o.empty)continue;if(performance.now()-t0>MAX*.55){hit('Hinweis: Zeit für Einzelaktionen erschöpft',mode+' '+lv);break outer}
    if(o.id.startsWith('sp:')&&(lv!==20&&lv!==5))continue;
    const h=mk(sub,lv,v);h.opts=h0.opts;h.spells=h0.spells.slice();if(mode==='sl'){fight();h.play.localFight=false}h.play.hp=Math.max(1,Math.floor(h.play.hp*.6));turnReset(h);S.log=[];ctx=mode+' '+cls+'/'+sub+' '+lv+' '+v.join(':')+' '+o.id;runs++;opts.add(o.id);
    const res0=JSON.stringify(h.play.res),s0=JSON.stringify(turnSt(h));try{turnRun(h,o.id)}catch(e){hit('Aktion wirft: '+o.id+': '+e.message,ctx);zu();continue}
    const offen=document.getElementById('prompt').textContent.trim()||(S.modal&&!document.getElementById('modal').hidden);
    if(!offen&&!S.log.length&&JSON.stringify(h.play.res)===res0&&JSON.stringify(turnSt(h))===s0){await W(60);if(!S.log.length&&!document.getElementById('prompt').textContent.trim()&&!S.modal){stumm[o.id]=(stumm[o.id]||'')||ctx+' · '+(document.querySelector('.toast,.banner')?.textContent||'').slice(0,80)}}
    check(h,ctx);await clear(h,ctx);if(o.id.startsWith('atk:0'))for(let q=0;q<8;q++){if(q%2)turnReset(h);const z=Math.random;Math.random=()=>q<4?.6:.2;try{turnRun(h,o.id)}catch(e){hit('Aktion wirft: '+o.id+': '+e.message,ctx)}Math.random=z;await W(3);check(h,ctx);await clear(h,ctx)}}}
 /* 1b) Trefferfenster: vier Treffer, dann vier Fehlschläge auf dasselbe Ziel, jede Waffe und jeder Zauberangriff der Klasse */
 let treffer=0;const tEnd=performance.now()+MAX*.3;tr:for(const lv of [20,17,11,5])for(const sub of subs){const v=V[vi++%V.length],h=mk(sub,lv,v);fight();h.play.localFight=false;turnReset(h);const L=turnOpts(derive(h,S.hb)).filter(o=>!o.empty&&/^(atk:|f:hx_thread$|f:hx_mind$)/.test(o.id)).slice(0,4);
   for(const o of L){acts.clear();fight();h.play.localFight=false;h.play.res={};for(let q=0;q<10;q++){if(performance.now()>tEnd)break tr;turnReset(h);S.tgt='n:a';S.combat.npcs[0].ac=q<4?12:35;ctx='Treffer '+cls+'/'+sub+' '+lv+' '+v.join(':')+' '+o.id+' #'+q;treffer++;const z=Math.random;Math.random=()=>q<4?.7:.2;try{turnRun(h,o.id)}catch(e){hit('Angriff wirft: '+e.message,ctx)}await W(8);Math.random=z;check(h,ctx);await clear(h,ctx)}}}
 /* 2) Zufallskämpfe mit Gegenschaden, Heilung, Rasten, Aufstieg */
 while(performance.now()-t0<MAX){const v=V[vi++%V.length],sub=pick(subs),lv=1+Math.floor(R()*20),h=mk(sub,lv,v),onl=R()<.7;if(onl){fight();h.play.localFight=false}turnReset(h);const base='Zufall '+(onl?'sl ':'allein ')+cls+'/'+sub+' '+lv+' '+v.join(':');
  for(let i=0;i<26;i++){steps++;const z=R();let what='';try{if(z<.6){const L=turnOpts(derive(h,S.hb)).filter(o=>!o.empty);const o=pick(L);what=o.id;ctx=base+' '+what;turnRun(h,o.id)}
    else if(z<.72){what='Schaden';ctx=base+' '+what;hpChange(h,'dmg',Math.floor(R()*derive(h,S.hb).hpMax*.7)+1,R()<.1)}
    else if(z<.78){what='Heilung';ctx=base+' '+what;hpChange(h,'heal',Math.floor(R()*15)+1)}
    else if(z<.93){what='neuer Zug';ctx=base+' '+what;turnReset(h);if(typeof startOfTurn==='function')startOfTurn(h);if(S.combat)S.combat.round++}
    else if(z<.98){what='kurze Rast';ctx=base+' '+what;S.combat=null;h.play.localFight=false;doRest(h,'short',true,true);if(onl)fight();else h.play.localFight=true;turnReset(h)}
    else{what='lange Rast';ctx=base+' '+what;S.combat=null;h.play.localFight=false;const lebt=!h.play.dead&&h.play.hp>0;doRest(h,'long',true,true);const c=derive(h,S.hb);if(lebt&&h.play.hp!==c.hpMax)hit('lange Rast ohne volle TP',ctx+' '+h.play.hp+'/'+c.hpMax);if(lebt&&Object.values(h.play.res||{}).some(x=>+x>0))hit('lange Rast lässt Ressource verbraucht',ctx+' '+JSON.stringify(h.play.res));if(onl)fight();else h.play.localFight=true;turnReset(h)}
   }catch(e){hit('Zufallskampf wirft ('+what.split(':')[0]+'): '+e.message,ctx)}check(h,ctx);await clear(h,ctx);if(h.play.dead)break}
  try{render()}catch(e){hit('render: '+e.message,base)}
  const x=JSON.stringify(h);try{const y=normChar(JSON.parse(x));if(JSON.stringify(derive(y,{}).res)!==JSON.stringify(derive(h,{}).res))hit('Laden verändert Werte',base)}catch(e){hit('Laden wirft: '+e.message,base)}
 }
 return{treffer,volk,runs,steps,opts:opts.size,asks,stumm,F}},[cls,SEED,SEK]);
r.er=[...new Set(er)];fs.writeFileSync(OUT+'/b-'+cls+'-'+SEED+'.json',JSON.stringify(r));console.log(cls,SEED,'Treffer',r.treffer,'Volk',r.volk,'Einzel',r.runs,'verschiedene',r.opts,'Zufall',r.steps,'Auffällig',Object.keys(r.F).length,'stumm',Object.keys(r.stumm).length,'Fehler',r.er.length);await b.close()})().catch(e=>{console.log(cls,'ABBRUCH',e.message);process.exit(1)})
