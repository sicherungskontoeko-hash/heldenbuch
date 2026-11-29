'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'}),token=n=>n.toString(16).padStart(32,'0');
const life=(id,seq,t,owner='sl',closed,active=true)=>({seq,token:token(t),leader:owner,fight:id,active,...(closed?{closed}:{})});
const doc=(id,seq,t,owner='sl',closed,rev=1)=>({...base(id,rev),hpProtocol:6,hpLifecycle:life(id,seq,t,owner,closed),...(closed?{hpClosed:closed}:{})});let n=0;function T(name,v){assert(v,name);console.log('✔ '+name);n++;}
(async()=>{
const A=device('p'),B=device('p2'),C=device('p3');
const initial=doc('k',1,1,'sl',undefined,1);
const move=A.arg('hpTxMake($ARG,[],"00000000000000000000000000000002",[],null,{old:"n:n1",next:"p:p2",fromRound:1,round:1})',initial);
const next={...initial,turn:'p:p2',rev:2,hpOps:[move]},late={...initial,rev:99,w:'p3'};
A.push(initial);A.push(next);A.push(late);
B.push(initial);B.push(late);B.push(next);
const hp=A.arg('hpTxMake($ARG,[{target:"n1",kind:"delta",value:-2}],"00000000000000000000000000000003")',late);
C.push(initial);C.push(next);C.push({...late,hpOps:[hp]});
let fails=0;function check(name,v){console.log((v?'✔ ':'✘ ')+name);if(!v)fails++;n++;}
check('Stale same-round high-revision snapshot cannot undo a journal-proven turn transition',A.state().turn==='p:p2');
check('Journal-proven turn transition wins even when the higher old revision arrived first',B.state().turn==='p:p2');
check('Late same-round snapshot contributes valid damage without undoing the turn',C.state().turn==='p:p2'&&C.state().npcs[0].hp===8);
const D=device('p4'),E=device('p5');const endOp=A.arg('hpTxMake($ARG,[],"00000000000000000000000000000004",[],null,{old:"p:p2",next:"p:p3",fromRound:1,round:1})',next);const end={...next,turn:'p:p3',rev:3,hpOps:[move,endOp]};D.push(initial);D.push(end);D.push(late);E.push(initial);E.push(late);E.push(end);check('A two-transition journal path protects progress in both delivery orders',D.state().turn==='p:p3'&&E.state().turn==='p:p3');
const cycle=A.arg('hpTxMake($ARG,[],"00000000000000000000000000000005",[],null,{old:"p:p2",next:"n:n1",fromRound:1,round:1})',next);check('Cyclic history is not treated as proof of a unique transition',A.arg('hpCompareTurnProgress($ARG,S.combat)',{...late,hpOps:[move,cycle]})===0);
console.log((n-fails)+'/'+n+' passed (isolated protocol-6 clients)');process.exitCode=fails?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
