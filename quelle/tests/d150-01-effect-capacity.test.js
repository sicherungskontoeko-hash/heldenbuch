'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=process.argv[2]||path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),writes=[],warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+'\n'+cut(read('effects.js'),'function effPruneChildren(','/* Befall:')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,writes,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'});
let n=0,failed=0;function T(name,v){console.log((v?'PASS ':'FAIL ')+name);n++;if(!v)failed++;}
(async()=>{
 const sl=device('sl'),a=device('p1'),b=device('p2');const fx=id=>({id,name:id,tgt:'n:n1',left:3,at:'end',spell:'bless'});
 await sl.arg('saveCombat($ARG)',{...base('effectcap'),effects:Array.from({length:299},(_,i)=>fx('e'+i))});
 const start=sl.state();a.push(start);b.push(start);
 const add={...start,effects:[...start.effects,fx('last')]};await a.arg('saveCombat($ARG)',add);
 T('300 effects accepted by sender and receiver',a.state().effects.length===300&&a.arg('validateCombatDoc(true,$ARG).ok',a.state()));
 const A=a.state(),tooMany={...A,effects:[...A.effects,fx('overflow')]};
 let before=a.run('writes.length'),disk=a.disk.size;await a.arg('saveCombat($ARG)',tooMany);
 T('301 effects rejected before state, journal or wire write',a.state().effects.length===300&&a.run('writes.length')===before&&a.disk.size===disk);
 T('Wire refuses oversized effects',a.arg('(()=>{try{hpWire($ARG);return false}catch(e){return true}})()',tooMany));
 T('Effect UI receives synchronous rejection',a.arg('effSave({effects:$ARG})',tooMany.effects)===false);
 const rem=Array.from({length:301},(_,i)=>({id:'r'+i,eff:'e0',tgt:'n:n1',ab:'dex',dc:10}));
 T('Wire refuses oversized reminder list',a.arg('(()=>{try{hpWire({...S.combat,rem:$ARG});return false}catch(e){return true}})()',rem));
 const B={...start,effects:[...start.effects,fx('other')]};
 T('Concurrent three-way merge cannot project 301 effects',b.arg('(()=>{const x=$ARG;try{mergeCombat(x.start,x.A,x.B);return false}catch(e){return true}})()',{start,A,B}));
 T('Independent valid update at limit still works',(()=>{const c={...A,effects:A.effects.map(e=>e.id==='e0'?{...e,left:2}:e)};return b.arg('(()=>{const x=$ARG;return hpTxProject(x).effects[0].left===2})()',c)})());
 console.log(`${n-failed}/${n} passed`);if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
