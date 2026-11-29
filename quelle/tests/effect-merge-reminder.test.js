'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=process.argv[2]||path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+'\n'+cut(read('effects.js'),'function effPruneChildren(','/* Befall:')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'});
let n=0,failed=0;function T(name,v){console.log((v?'PASS ':'FAIL ')+name);n++;if(!v)failed++;}
(async()=>{
 const fx=(id,tgt='n:n1')=>({id,name:id,tgt,left:3,at:'end',spell:'bless'});
 const rem=(id,eff,tgt='n:n1')=>({id,eff,tgt,ab:'dex',dc:10,name:'Test'});
 const sl=device('sl'),a=device('p1'),b=device('p2');
 await sl.arg('saveCombat($ARG)',{...base('effectmerge'),effects:[fx('e1'),fx('e2')],rem:[]});
 const start=sl.state();a.push(start);b.push(start);
 const merge=(x,y)=>a.arg('((q)=>JSON.stringify(mergeCombat(q.base,q.x,q.y)))($ARG)',{base:start,x,y});
 const project=(x,y)=>JSON.parse(merge(x,y));
 const del={...start,effects:[fx('e2')]},due={...start,rem:[rem('r1','e1'),rem('r2','e2')]};
 for(const [x,y] of [[del,due],[due,del]]){const m=project(x,y);T('Removed effect cannot leave a concurrent save reminder '+(x===del?'A':'B'),m.effects.length===1&&m.rem.map(r=>r.id).join(',')==='r2');}
 const move={...start,effects:[fx('e1','p:p1'),fx('e2')]};
 for(const [x,y] of [[move,due],[due,move]]){const m=project(x,y);T('Retargeted effect cannot leave a reminder for old target '+(x===move?'A':'B'),m.effects.find(e=>e.id==='e1').tgt==='p:p1'&&m.rem.map(r=>r.id).join(',')==='r2');}
 const add={...start,effects:[...start.effects,fx('e3')],rem:[rem('r3','e3')]};
 T('New unrelated effect and reminder retained',project(add,due).rem.length===3);
 const legacy={...start,rem:[{id:'r0',ab:'dex',dc:10}]};T('Unlinked historical reminder not silently removed',project(del,legacy).rem.some(r=>r.id==='r0'));
 await a.arg('saveCombat($ARG)',del);await b.arg('saveCombat($ARG)',due);const B=b.state();a.push(B);
 T('Original snapshot path removes orphan, keeps other reminder and emits valid wire',a.state().effects.length===1&&a.state().rem.map(r=>r.id).join(',')==='r2'&&a.arg('validateCombatDoc(true,$ARG).ok',a.state()));
 console.log(`${n-failed}/${n} passed`);if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
