'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const source=fs.readFileSync(path.join(process.argv[2]||'/tmp/fc150audit/quelle','chronik.js'),'utf8'),code=source.slice(source.indexOf('const CHR_KEY'),source.indexOf('/* Text für Claude'));
const disk=new Map(),storage={get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
// Fake transaction scheduler: snapshots and commits are serialized, aborted writes
// never alter the store. This is an integration model, NOT native browser IDB.
function database(){let tail=Promise.resolve();const state={data:new Map(),applied:new Map()};let rejectNext=false;return {state,fail(){rejectNext=true;},transaction(names,mode){const tx={error:null};let start,finish,active=false,aborted=false,requests=[],snapshot,pending=0,scheduled=false;
    function finishLater(){if(!active||pending||scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;if(pending||!active)return;active=false;if(rejectNext&&mode==='readwrite'){rejectNext=false;aborted=true;tx.error=Error('injected commit failure');}if(!aborted&&mode==='readwrite')for(const n of names)state[n]=snapshot[n];if(aborted)tx.onabort?.();else tx.oncomplete?.();finish();});}
    function execute(f){pending++;queueMicrotask(()=>{try{if(!aborted)f();}finally{pending--;finishLater();}});}
    tx.objectStore=n=>({get(k){const r={readyState:'pending'};const f=()=>{r.result=structuredClone(snapshot[n].get(k));r.readyState='done';r.onsuccess?.();};if(active)execute(f);else requests.push(f);return r;},put(v,k){if(!active||mode!=='readwrite')throw Error('inactive');execute(()=>snapshot[n].set(k,structuredClone(v)));}});
    tx.abort=()=>{aborted=true;finishLater();};tail=tail.then(()=>new Promise(r=>{finish=r;snapshot=Object.fromEntries(names.map(n=>[n,new Map(state[n])]));active=true;for(const f of requests)execute(f);finishLater();}));return tx;}};}
const db=database();function device(){const warnings=[];const ctx=vm.createContext({console,crypto:webcrypto,atomicRequired:true,localStorage:storage,db,document:{addEventListener(){}},S:{camp:'',modal:null},bannerToast:(...x)=>warnings.push(x)});vm.runInContext(code+"\n"+source.slice(source.indexOf("const ansSeen ="),source.indexOf("function ansBox("))+"\n"+source.slice(source.indexOf("function ansMark("),source.indexOf("function ansModal(")),ctx);const run=s=>vm.runInContext(s,ctx);return {run,warnings};}
const note=(id,x,t=1)=>({id,t,k:'notiz',x});let n=0;const T=(name,v)=>{assert(v,name);console.log('✔ '+name);n++};const read=async d=>JSON.parse(await d.run('chrTx(db).then(r=>JSON.stringify(r.books))'));
(async()=>{
 storage.setItem('hb_chronik',JSON.stringify({frei:[note('old','Original')]}));
 const A=device();await A.run('chrAtomicStart(db)');
 // Corrupted journal entry has a reserved inherited object key. Validated before apply.
 const bad={id:'poison',at:1,patches:[{book:'toString',id:'bad',mine:note('bad','broken')}]};disk.set('hb_chr_pending:poison',JSON.stringify(bad));
 console.log('D150-03 pending accepts:',A.run('chrPending().map(y=>y.x.id).join(",")'));
 A.run('chrAdd("notiz","valid",true,"frei")');await A.run('chrQueue');let state=await read(A);console.log(JSON.stringify({test:'D150-03',expected:'Valid pending item committed despite invalid item',actual:{validCommitted:state.frei.some(x=>x.x==='valid'),pending:[...disk.keys()].filter(x=>x.startsWith('hb_chr_pending:')),failed:A.run('chrFailed')}}));
 disk.delete('hb_chr_pending:poison');await A.run('chrFlush()');
 // Failure to durably stage a player announcement should not acknowledge it.
 A.run('S.camp="room";S.meta={};var isDM=()=>true;var players=()=>[["player",{char:"Hero",ans:[{id:"request1",t:1,x:"Open door"}]}]];var saveMeta=(m)=>Object.assign(S.meta,m);var paintCamp=()=>{};');
 const orig=storage.setItem;storage.setItem=(k,v)=>{if(k.startsWith('hb_chr_pending:'))throw Error('quota');return orig(k,v);};
 A.run('ansMark(["request1"])');await A.run('chrQueue');state=await read(A);
 console.log(JSON.stringify({test:'D150-04',expected:'Failed chronicle write leaves announcement unacknowledged',actual:{acknowledged:A.run('S.meta.ansSeen.includes("request1")'),open:A.run('ansOpenList().length'),recorded:Object.values(state).flat().some(x=>x.x.includes('Open door')),warnings:A.warnings}}));storage.setItem=orig;
 // With an imported extra-only book, UI confirms staging as completed before IDB commit.
 // Check whether a failed staging attempt disappears from later full backup status.
 storage.setItem=(k,v)=>{if(k.startsWith('hb_chr_pending:'))throw Error('quota');return orig(k,v);};const saved=A.run('chrAdd("notiz","lost note",true,"frei")');storage.setItem=orig;await A.run('chrFlush()');state=await read(A);console.log(JSON.stringify({test:'D150-05-observation',saved,flushSucceeded:true,recorded:state.frei.some(x=>x.x==='lost note')}));
})().catch(e=>{console.error(e);process.exitCode=1});