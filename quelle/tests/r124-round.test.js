'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'}),token=n=>n.toString(16).padStart(32,'0');
const life=(id,seq,t,owner='sl',closed,active=true)=>({seq,token:token(t),leader:owner,fight:id,active,...(closed?{closed}:{})});
const doc=(id,seq,t,owner='sl',closed,rev=1)=>({...base(id,rev),hpProtocol:7,hpLifecycle:life(id,seq,t,owner,closed),...(closed?{hpClosed:closed}:{})});let n=0;function T(name,v){assert(v,name);console.log('✔ '+name);n++;}
(async()=>{
 const A=device('p'),B=device('p2'),C=device('p3');
 const initial=doc('k',1,1,'sl',undefined,1);const newer={...initial,rev:3,round:3,w:'sl'},stale={...initial,rev:3,round:2,w:'p'};
 A.push(initial);A.push(newer);A.push(stale);B.push(initial);B.push(stale);B.push(newer);
 let fails=0;function check(name,v){if(v)console.log('✔ '+name);else{fails++;console.log('✘ '+name);}n++;}
 check('Same fight, equal revision, lower round cannot win by arrival order',A.state().round===3&&B.state().round===3);
 C.push(initial);C.push(newer);C.push({...stale,rev:99});check('Offline higher revision cannot roll a fight back to an earlier round',C.state().round===3);
 const D=device('p4');D.push(initial);D.push({...stale,rev:99});D.push(newer);check('Higher gameplay round wins even if the offline stale revision arrived first',D.state().round===3);
 const E=device('p5');E.push(initial);E.push({...stale,rev:99});E.run('S.combatPend={base:S.combat,ours:S.combat,at:Date.now()}');E.push(newer);check('Pending older-round structural write cannot undo accepted round progress',E.state().round===3);
 const late=A.arg('hpTxMake($ARG,[{target:"n1",kind:"delta",value:-2}],"00000000000000000000000000000002")',stale);A.push({...stale,rev:100,hpOps:[late]});check('Valid independent HP operation from older round is still applied',A.state().round===3&&A.state().npcs[0].hp===8);
 console.log((n-fails)+'/'+n+' passed (isolated authorized protocol-7 clients)');process.exitCode=fails?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
