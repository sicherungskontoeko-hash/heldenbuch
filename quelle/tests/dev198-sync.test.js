'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'}),token=n=>n.toString(16).padStart(32,'0');
const life=(id,seq,t,owner='sl',closed,active=true)=>({seq,token:token(t),leader:owner,fight:id,active,...(closed?{closed}:{})});
const doc=(id,seq,t,owner='sl',closed,rev=1)=>({...base(id,rev),hpProtocol:7,hpLifecycle:life(id,seq,t,owner,closed),...(closed?{hpClosed:closed}:{})});let n=0;function T(name,v){assert(v,name);console.log('✔ '+name);n++;}
(async()=>{
const sl=device('sl'),a=device('p2'),b=device('p3'),observer=device('p4');
const fx=id=>({id,name:id,tgt:'n:n1',left:3,at:'end',spell:'bless'});
await sl.arg('saveCombat($ARG)',{...base('sync'),npcs:[{id:'n1',name:'A',hp:10,hpMax:10},{id:'n2',name:'B',hp:10,hpMax:10}],effects:[fx('removed')]});const start=sl.state();
for(const d of [a,b,observer])d.push(start);
await a.arg('saveCombat($ARG)',{...start,effects:[fx('addedA')]});await b.arg('saveCombat($ARG)',{...start,effects:[...start.effects,fx('addedB')]});const A=a.state(),B=b.state();
a.push(A);b.push(B);for(const d of [a,b])d.run('S.combatPend=null');a.push(B);b.push(A);observer.push(A);observer.push(B);
T('Equal-revision siblings after own echo and on observer: additions survive, removal stays removed',[a,b,observer].every(d=>d.state().effects.map(e=>e.id).sort().join(',')==='addedA,addedB'));
const ar=a.state(),br=b.state();a.push(br);b.push(ar);T('Merged siblings do not keep raising revisions',a.state().rev===ar.rev&&b.state().rev===br.rev);
const h=device('sl'),p=device('p2'),q=device('p3');await h.arg('saveCombat($ARG)',{...base('hp'),npcs:start.npcs,effects:[]});const hs=h.state();p.push(hs);q.push(hs);
p.arg('hpSaveCombat($ARG,[{target:"n1",kind:"delta",value:-5}])',{...hs,npcs:hs.npcs.map(n=>n.id==='n1'?{...n,hp:5}:n)});await q.arg('saveCombat($ARG)',{...hs,npcs:hs.npcs.map(n=>n.id==='n2'?{...n,hp:7}:n)});const P=p.state(),Q=q.state();p.push(Q);q.push(P);
T('Explicit TP journal and direct snapshot TP delta both survive',[p,q].every(d=>d.state().npcs.map(n=>n.hp).join(',')==='5,7'));
T('Direct delta is recorded once',q.state().hpOps.flatMap(x=>x.changes).filter(x=>x.target==='n2').length===1);
const m=device('sl'),u=device('p2'),v=device('p3');await m.arg('saveCombat($ARG)',{...base('turn'),npcs:start.npcs,turn:'n:n1',saveRes:[]});const ms=m.state();u.push(ms);v.push(ms);
u.arg('saveCombat(hpPrepareEffects(S.combat,$ARG,null,{old:"n:n1",next:"n:n2",fromRound:1,round:1}))',{...ms,turn:'n:n2'});await v.arg('saveCombat($ARG)',{...ms,saveRes:[{id:'r1',uid:'p3',total:12,ok:true,t:1}]});const U=u.state(),V=v.state();u.push(V);v.push(U);
T('Proven turn advancement and independent save result survive',[u,v].every(d=>d.state().turn==='n:n2'&&d.state().saveRes.length===1));
console.log(n+'/'+n+' passed (isolated snapshot and journal functions; no browser/broker)');
})().catch(e=>{console.error(e);process.exitCode=1});
