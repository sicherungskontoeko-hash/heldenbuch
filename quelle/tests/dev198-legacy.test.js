'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'}),token=n=>n.toString(16).padStart(32,'0');
const life=(id,seq,t,owner='sl',closed,active=true)=>({seq,token:token(t),leader:owner,fight:id,active,...(closed?{closed}:{})});
const doc=(id,seq,t,owner='sl',closed,rev=1)=>({...base(id,rev),hpProtocol:7,hpLifecycle:life(id,seq,t,owner,closed),...(closed?{hpClosed:closed}:{})});let n=0;function T(name,v){assert(v,name);console.log('✔ '+name);n++;}
(async()=>{
const l=device('sl');l.run('delete DB.hpTransactions');const old={...base('legacy',3),round:2,t:100,npcs:[{id:'n1',name:'A',v:15,hp:7,hpMax:10},{id:'n2',name:'B',hp:0,hpMax:10}]};l.push(old);
const correction={...old,round:1,t:101,npcs:[{...old.npcs[0],v:-5,hp:0},{...old.npcs[1],hp:null,hpMax:null}]};l.push(correction);
/* VERALTET (PO 30.11.): «Legacy correction retains negative initiative, zero and null» und «Older transport revision cannot replace legacy correction»
   prüften die Ausnahme legacyCorrection für Kampfdokumente ganz ohne Protokoll; sie ist mit der Claude-Artifact-Fassung entfernt. */
console.log('ℹ legacyCorrection veraltet (PO 30.11.) – 2 Prüfungen entfallen');
l.run('callback({exists:false})');T('Missing retained data cannot end active combat',l.state().active===true);
l.push({id:'',active:false,rev:4,w:'sl',hpClosed:'legacy'});l.run('callback({exists:false})');T('Deletion after explicit close sets inactive combat to null',l.state()===null);
const sl=device('sl'),p=device('p2');await sl.arg('saveCombat($ARG)',base('markup'));const start=sl.state();p.push(start);
const markup='Ork<span class="gk01-marker">Test</span>';
await p.arg('saveCombat($ARG)',{...start,npcs:start.npcs.map(n=>({...n,name:markup}))});const P=p.state();sl.push(P);
T('Journaled markup remains text data',sl.state().npcs[0].name===markup);
const raw={...sl.state(),rev:sl.state().rev+6,w:'p3',npcs:sl.state().npcs.map(n=>({...n,name:'Wache'+markup}))};sl.push(raw);
T('Complete newer snapshot with a valid text-only name update is accepted',sl.state().npcs[0].name==='Wache'+markup);
const repaired=sl.state();p.push(repaired);T('Valid text-only edit is durably journaled and reaches the other device',p.state().npcs[0].name==='Wache'+markup&&repaired.hpOps.length===raw.hpOps.length+1);
const invalid={...repaired,rev:repaired.rev+1,w:'p3',npcs:repaired.npcs.map(n=>({...n,name:'Other',hp:1}))};sl.push(invalid);T('Compatibility does not accept unjournaled HP changes or mixed edits',sl.state().npcs[0].hp===10&&sl.state().npcs[0].name==='Wache'+markup);
sl.push({...raw,rev:raw.rev-1});T('Older text snapshot cannot overwrite the recorded name',sl.state().npcs[0].name==='Wache'+markup);
await sl.arg('saveCombat($ARG)',{id:'',active:false});const closed=JSON.parse(sl.run('JSON.stringify(hpEndRecords()[0]?.wire||writes[writes.length-1])'));if(closed?.active===false)sl.push(closed);sl.run('callback({exists:false})');T('Authorized close followed by deletion leaves no active state',sl.state()===null);
console.log(n+'/'+n+' passed (isolated snapshot handling; no broker)');
})().catch(e=>{console.error(e);process.exitCode=1});
