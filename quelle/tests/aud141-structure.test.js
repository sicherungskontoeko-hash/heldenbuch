'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'}),token=n=>n.toString(16).padStart(32,'0');
const life=(id,seq,t,owner='sl',closed,active=true)=>({seq,token:token(t),leader:owner,fight:id,active,...(closed?{closed}:{})});
const doc=(id,seq,t,owner='sl',closed,rev=1)=>({...base(id,rev),hpProtocol:7,hpLifecycle:life(id,seq,t,owner,closed),...(closed?{hpClosed:closed}:{})});let n=0;function T(name,v){assert(v,name);console.log('✔ '+name);n++;}
(async()=>{
const A=device('p'),B=device('p2'),C=device('p3');const start=doc('k',1,1);for(const d of [A,B,C])d.push(start);
const npc=(id,name)=>({id,name,hp:8,hpMax:8});
await A.arg('saveCombat($ARG)',{...start,npcs:[...start.npcs,npc('n2','B')]});
await B.arg('saveCombat($ARG)',{...start,npcs:[...start.npcs,npc('n3','C')]});
const a=A.state(),b=B.state();T('Local additions create structural events',a.hpOps.some(o=>o.npcPatch?.length)&&b.hpOps.some(o=>o.npcPatch?.length));
T('Structural wire version announced',a.hpProtocol===7&&b.hpProtocol===7);
A.push(b);B.push(a);C.push({...a,rev:8});C.push(b);
const ids=d=>d.state().npcs.map(n=>n.id).sort().join(',');T('Concurrent additions retained at equal and different revisions', [A,B,C].every(d=>ids(d)==='n1,n2,n3'));
const common=C.state();const D=device('p4'),E=device('p5');D.push(common);E.push(common);
await D.arg('saveCombat($ARG)',{...common,npcs:common.npcs.map(n=>n.id==='n1'?{...n,name:'New name'}:n)});
await E.arg('saveCombat($ARG)',{...common,npcs:common.npcs.map(n=>n.id==='n1'?{...n,note:'New note'}:n)});
const d=D.state(),e=E.state();D.push(e);E.push(d);T('Independent fields on same NPC survive both orders',[D,E].every(x=>x.state().npcs.find(n=>n.id==='n1').name==='New name'&&x.state().npcs.find(n=>n.id==='n1').note==='New note'));
const F=device('p6'),G=device('p7'),H=device('p8');F.push(D.state());G.push(D.state());H.push(D.state());
await F.arg('saveCombat($ARG)',{...F.state(),npcs:F.state().npcs.filter(n=>n.id!=='n2')});
await G.arg('saveCombat($ARG)',{...G.state(),npcs:[...G.state().npcs,npc('n4','D')]});const f=F.state(),g=G.state();F.push(g);G.push(f);H.push(g);H.push(f);
T('Concurrent retirement and addition survive both orders',[F,G,H].every(x=>ids(x)==='n1,n3,n4'));
const x=H.state();H.arg('hpSaveCombat($ARG,[{target:"n1",kind:"set",value:6,newMax:10}])',{...x,npcs:x.npcs.map(n=>n.id==='n1'?{...n,hp:6,note:'Combined'}:n)});T('Combined metadata and HP edit survives projection',H.state().npcs.find(n=>n.id==='n1').note==='Combined'&&H.state().npcs.find(n=>n.id==='n1').hp===6);
const I=device('p9');I.push(H.state());T('New join reconstructs structural journal',ids(I)==='n1,n3,n4'&&I.state().npcs.find(n=>n.id==='n1').note==='Combined');
const SL=device('sl'),J=device('p10');await SL.arg('saveCombat($ARG)',base('initial'));const initial=SL.state();T('New fight records the initial NPC baseline',initial.hpProtocol===7&&initial.hpOps.some(o=>o.npcPatch?.some(p=>p.id==='n1')));J.push(initial);J.push({...initial,rev:9,w:'p10',npcs:[]});T('Initial NPC baseline survives incomplete later snapshot',ids(J)==='n1');
console.log(n+'/'+n+' passed (isolated devices, real application functions; no broker)');
})().catch(e=>{console.error(e);process.exitCode=1});
