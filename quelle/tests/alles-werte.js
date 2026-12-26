/* Grossprüfung Teil A (kein Teil von run-all): node tests/alles-werte.js <klasse[,klasse]> [ausgabeordner]
   alle Völker(-varianten) × Klassen × Unterklassen × Stufen 1–20, Werte gegen eigene Rechnung */
const { chromium } = require('playwright'),fs=require('fs'),path=require('path');
const K=process.env.FC_TEST_HTML||path.join(__dirname,'../index.html'),OUT=process.argv[3]||'.';
(async()=>{const b=await chromium.launch(),p=await b.newPage();await p.route('**/*',r=>r.abort());const er=[];p.on('pageerror',e=>er.push(e.message));
await p.setContent('<script>(()=>{for(const k of ["localStorage","sessionStorage"]){const m=new Map([["hb_sample_done","1"],["hb_dice_fx","aus"]]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>'+fs.readFileSync(K,'utf8'),{waitUntil:'domcontentloaded'});
const r=await p.evaluate((LIST)=>{
 const F={},hit=(k,ex)=>{(F[k]=F[k]||{n:0,ex:[]}).n++;if(F[k].ex.length<3)F[k].ex.push(ex)};let n=0,feat=0;
 const BAD=/undefined|NaN|\[object|Infinity|\bnull\b/;
 const FULL=[[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
 const HD={bar:12,fig:10,pal:10,ran:10,brd:8,cle:8,dru:8,mon:8,rog:8,wlk:8,sor:6,wiz:6};
 const V=[];for(const[k,s]of Object.entries(SPECIES)){const o=s.choice?Object.keys(s.choice.opts):[''];o.forEach(x=>V.push([k,x]))}
 for(const cls of LIST){const C=CLASSES[cls],subs=(C.subs||[C.sub]).map(s=>s.id);
  for(const sub of subs){const prev={};
   for(let l=1;l<=20;l++){let ref=null;
    for(const[sp,cho]of [['human','']].concat(V.filter(v=>v[0]!=='human'))){n++;
     const id=cls+'/'+sub+' '+l+' '+sp+(cho?':'+cho:'');let c,h;
     try{h=normChar(newChar({name:'T',cls,sub,level:l,species:sp,speciesChoice:cho,bgPlus:{},opts:C.options?Object.keys(C.options.list):[]}));h.base={str:14,dex:14,con:14,int:14,wis:14,cha:14};h.bgPlus={};h.asi={};c=derive(h,{})}catch(e){hit('Absturz derive: '+e.message,id);continue}
     const pb=2+Math.floor((l-1)/4);if(c.pb!==pb)hit('ÜB falsch',id+' '+c.pb);
     const m=Object.fromEntries(Object.entries(c.mod));
     for(const[a,v]of Object.entries(m))if(v!==2)hit('Attributsmod weicht ab ('+cls+' '+a+'='+v+')',id);
     const hd=C.hd;if(HD[cls]&&HD[cls]!==hd)hit('Trefferwürfel',id);
     let hp=hd+2+(l-1)*(hd/2+1+2)+(sp==='dwarf'?l:0);
     if(c.hpMax!==hp)hit('TP weichen ab: '+cls+'/'+sub+(sp==='dwarf'?'(Zwerg)':'')+' Stufe '+l+' um '+(c.hpMax-hp)+' ',id);
     const slots=c.spell&&(c.spell.slots||c.slots);if(slots&&['brd','cle','dru','sor','wiz'].includes(cls)){const s=[].concat(slots).filter(x=>x>0).join();if(s!==FULL[l-1].join())hit('Zauberplätze voll',id+' '+s)}
     if(slots&&['pal','ran'].includes(cls)){const s=[].concat(slots).filter(x=>x>0).join();const w=FULL[Math.ceil(l/2)-1].join();if(s!==w)hit('Zauberplätze halb',id+' '+s+' statt '+w)}
     if(c.spell&&c.spell.dc!==undefined&&c.spell.dc!==8+pb+2)hit('Zauber-SG '+cls+' '+c.spell.dc+' statt '+(10+pb),id);
     for(const k of ['hpMax','ac','speed','init','pb'])if(!Number.isFinite(c[k]))hit('Zahl fehlt: '+k,id);
     const seen=new Set();for(const r of c.res){if(seen.has(r.k))hit('Ressource doppelt '+r.k,id);seen.add(r.k);if(!Number.isInteger(r.max)||r.max<1)hit('Ressource max '+r.k+'='+r.max,id);if(!['short','long'].includes(r.reset)&&!r.reset)hit('Ressource ohne Rückkehr '+r.k,id);if(BAD.test(r.n))hit('Text kaputt Ressource '+r.k,id)}
     const fs=new Set();for(const f of c.features){feat++;if(BAD.test(f.n+' '+f.t))hit('Text kaputt: '+f.n,id+': '+f.t.match(BAD)[0]);if(/ß|&/.test(f.n+f.t))hit('ß oder Und-Zeichen: '+f.n,id);const q=f.src+f.n+f.lv;if(fs.has(q))hit('Merkmal doppelt: '+f.n+' ('+f.src+')',id);fs.add(q);if(f.lv>l)hit('Merkmal zu früh: '+f.n,id)}
     for(const x of c.dmgExtras){if(!(x.n>=0)||!(x.s>=0)||BAD.test(x.label))hit('Zusatzschaden kaputt '+x.k,id)}
     const xs=c.dmgExtras.map(x=>x.k);if(new Set(xs).size!==xs.length)hit('Zusatzschaden doppelt',id+' '+xs);
     const key=JSON.stringify([c.features.filter(f=>f.src!==c.sp.name).map(f=>f.n+f.t),c.dmgExtras.filter(x=>!x.sp).map(x=>[x.k,x.n,x.s])]);
     if(sp==='human')ref=key;else if(key!==ref)hit('Klassenmerkmale hängen vom Volk ab: '+sp,id);
     if(sp==='human'){const now={hp:c.hpMax};c.res.forEach(r=>now['res '+r.k]=r.max);c.dmgExtras.forEach(x=>now['xd '+x.k]=x.n*x.s+(x.flat||0));if(c.spell)now.sg=c.spell.dc;
       for(const k in prev)if(now[k]===undefined)hit('verschwindet beim Aufstieg: '+k+' '+cls+'/'+sub,'ab Stufe '+l);else if(now[k]<prev[k])hit('sinkt beim Aufstieg: '+k+' '+cls+'/'+sub,l+': '+prev[k]+'→'+now[k]);
       for(const k in prev)delete prev[k];Object.assign(prev,now)}
    }}}}
 return{n,feat,F}},process.argv[2].split(','));
fs.writeFileSync(OUT+'/a-'+process.argv[2].split(',')[0]+'.json',JSON.stringify(r));console.log(process.argv[2],r.n,'Kombis',r.feat,'Merkmale',Object.keys(r.F).length,'Auffälligkeiten',er.slice(0,3));await b.close()})()
