'use strict';
/* PO 30.11.: Tisch-Protokoll 6 (dev.118–dev.197) wird nicht mehr angenommen, nur noch 7. Alte Kämpfe vor dem Update abschliessen.
   Prüft: Kampfstand mit Protokoll 6 wird abgelehnt (mit Hinweis «Unterschiedliche App-Versionen»), Protokoll 7 angenommen;
   ein vor dem Update gespeicherter Kampfabschluss mit Protokoll 6 wird gehoben statt den Kampf auf dem Gerät zu sperren;
   der Wiederholungsweg für unbestätigte Abschlüsse (dev.141) schreibt Protokoll 7. Aufruf: node tests/p7-only.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function device(name){const disk=new Map(),warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...a)=>warnings.push(a),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet UID=${JSON.stringify(name)},S={camp:'audit',combat:null,meta:{dm:'sl'},combatMetaReady:true,table:{}};let callback;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);const run=s=>vm.runInContext(s,ctx),arg=(s,x)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(x))})`));run('subCombat()');return {run,arg,disk,warnings,push:x=>arg('callback({exists:true,data:()=>$ARG})',x),state:()=>JSON.parse(run('JSON.stringify(S.combat)')),writes:()=>JSON.parse(run('JSON.stringify(writes)'))};}
const base=(id,rev=1)=>({id,active:true,round:1,turn:'n:n1',npcs:[{id:'n1',name:'A',hp:10,hpMax:10}],rev,w:'sl'}),token=n=>n.toString(16).padStart(32,'0');
const life=(id,seq,t,owner='sl',closed,active=true)=>({seq,token:token(t),leader:owner,fight:id,active,...(closed?{closed}:{})});
const doc=(p,id,seq,t)=>({...base(id),hpProtocol:p,hpLifecycle:life(id,seq,t)});let n=0;function T(name,v){assert(v,name);console.log('✔ '+name);n++;}
const versions=(d)=>d.warnings.some((w)=>w[0]==='Unterschiedliche App-Versionen'),syncErr=(d)=>d.warnings.some((w)=>w[0]==='TP-Buchung nicht synchronisiert');
(async()=>{
/* 1. Kampfstand vom Netz */
const A=device('p');A.push(doc(6,'alt',1,1));T('Kampfstand mit Protokoll 6 wird abgelehnt',A.state()===null);T('… mit Hinweis «Unterschiedliche App-Versionen»',versions(A));
const B=device('p');B.push(doc(7,'neu',1,2));T('Kampfstand mit Protokoll 7 wird angenommen',B.state()?.id==='neu'&&B.state().hpProtocol===7&&!versions(B));
/* 2. Gespeicherter Abschluss aus der Zeit vor dem Update */
const C=device('sl');const l=life('',3,7,'sl','k9',false),key='hb_combat_end_pending_v1:audit:'+l.token;
C.disk.set(key,JSON.stringify({id:'',active:false,rev:1,w:'sl',hpProtocol:6,hpClosed:'k9',hpLifecycle:l}));
const rows=JSON.parse(C.run('JSON.stringify(hpEndRecords(S.camp))'));
T('Gespeicherter Abschluss mit Protokoll 6 wird gelesen statt verworfen',rows.length===1&&rows[0].doc.hpProtocol===7);
T('… und auf dem Gerät auf Protokoll 7 gehoben',JSON.parse(C.disk.get(key)).hpProtocol===7);
T('… ohne Synchronisationsfehler',!syncErr(C)&&C.run('hpEndBlocked()')===true);
/* 3. Wiederholung eines unbestätigten Abschlusses aus dev.141 */
const D=device('sl');const l2=life('',5,9,'sl','k8',false);D.run(`hpLifePersist(${JSON.stringify(l2)})`);
await D.run('hpRetryEnd()');const w=D.writes().filter((x)=>x.active===false&&x.hpClosed==='k8');
T('Wiederholter Abschluss (dev.141-Weg) wird mit Protokoll 7 gesendet',w.length>=1&&w.every((x)=>x.hpProtocol===7)&&!syncErr(D));
console.log(n+' / '+n+' bestanden');
})().catch(e=>{console.error('✘ '+e.message);process.exitCode=1});
