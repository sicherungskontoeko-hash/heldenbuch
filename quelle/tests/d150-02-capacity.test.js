'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=process.argv[2]||path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'});
let n=0;function T(name,v){assert(v,name);console.log('✔ '+name);n++;}
(async()=>{
 const sl=device('sl'),a=device('p1'),b=device('p2');const npc=id=>({id,name:id,hp:10,hpMax:10});
 const seed={...base('capacity'),npcs:Array.from({length:299},(_,i)=>npc('n'+(i+1)))};
 await sl.arg('saveCombat($ARG)',seed);const start=sl.state();a.push(start);b.push(start);
 await a.arg('saveCombat($ARG)',{...start,npcs:[...start.npcs,npc('newa')]});
 await b.arg('saveCombat($ARG)',{...start,npcs:[...start.npcs,npc('newb')]});
 const A=a.state(),B=b.state();T('Both independently legal additions retained locally',A.npcs.length===300&&B.npcs.length===300);
 const tooMany={...A,npcs:[...A.npcs,npc('overflow')]};
 const before=a.disk.size,writes=a.run('writes.length');await a.arg('saveCombat($ARG)',tooMany);
 T('Local overflow rejected before journal or snapshot write',a.state().npcs.length===300&&a.disk.size===before&&a.run('writes.length')===writes);
 T('Oversized raw snapshot rejected before wire emission',a.arg('(()=>{try{hpWire($ARG);return false;}catch(e){return true;}})()',tooMany));
 for(const [d,other] of [[a,B],[b,A]]){d.run('S.combatPend=null');const w=d.warnings.length;d.push(other);T('Concurrent overflow does not replace last legal state '+other.w,d.state().npcs.length===300&&d.warnings.length>w&&d.warnings.at(-1)[0]==='Gegnerlimit überschritten');T('Conflicting remote operation retained for reconciliation '+other.w,d.run('hpLocalOps(hpScopeOf(S.camp,S.combat.id)).length')===3);}
 T('Last accepted state remains reconstructable on fresh device',(()=>{const fresh=device('p3');fresh.push(a.state());return fresh.state()?.npcs.length===300;})());
 await a.arg('saveCombat($ARG)',{...a.state(),npcs:a.state().npcs.map(n=>n.id==='n1'?{...n,note:'later'}:n)});T('Known conflicting journal blocks additional structural writes',!a.state().npcs.find(n=>n.id==='n1').note);
 console.log(n+'/'+n+' capacity containment; no conflict resolution claimed');
})().catch(e=>{console.error(e);process.exitCode=1});
