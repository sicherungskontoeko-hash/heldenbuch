'use strict';
// Test the real document adapter with controlled crypto completion, not a broker.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'..','appnet.js'),'utf8');
const body=src.slice(src.indexOf('const HB_CACHE'),src.indexOf('function hbCollection'));
const ctx=vm.createContext({console,setTimeout,clearTimeout});
vm.runInContext(`const sent=[],delays=new Map();const HBNET={publish:(topic,value,retain)=>sent.push([topic,value,retain])};const hbTopic=async path=>({topic:path,key:'k'});const hbSeal=async (key,d)=>{const v=JSON.stringify(d);if(d.wait)await new Promise(r=>delays.set(d.wait,r));if(d.fail)throw Error('seal');return v;};`+body+`;globalThis.d=hbDoc;globalThis.sent=sent;globalThis.release=k=>delays.get(k)?.();globalThis.pending=k=>delays.has(k);`,ctx);
const tick=()=>new Promise(r=>setImmediate(r));
let pass=0,fail=0;async function T(n,f){try{await f();pass++;console.log('✔ '+n)}catch(e){fail++;console.log('✘ '+n+': '+e.message)}}
const values=p=>Array.from(ctx.sent).filter(x=>x[0]===p).map(x=>x[1]?JSON.parse(x[1]).v:null);
(async()=>{
await T('Same-path retained writes preserve invocation order despite delayed encryption',async()=>{const p='camp/r/combat',a=ctx.d(p).set({v:1,wait:'a'}),b=ctx.d(p).set({v:2});await tick();ctx.release('a');await Promise.all([a,b]);assert.deepEqual(values(p),[1,2]);});
await T('Delete after delayed write stays deleted',async()=>{const p='camp/r/del',a=ctx.d(p).set({v:1,wait:'b'}),b=ctx.d(p).delete();await tick();ctx.release('b');await Promise.all([a,b]);assert.deepEqual(values(p),[1,null]);});
await T('Different document paths are independent',async()=>{const a=ctx.d('camp/r/one').set({v:1,wait:'c'}),b=ctx.d('camp/r/two').set({v:2});await b;assert.deepEqual(values('camp/r/two'),[2]);ctx.release('c');await a;});
await T('Failed encryption does not poison the next write',async()=>{const p='camp/r/fail';const a=ctx.d(p).set({v:1,fail:true}),b=ctx.d(p).set({v:2});await assert.rejects(a);await b;assert.deepEqual(values(p),[2]);});
await T('Input mutation after set does not mutate the queued write',async()=>{const p='camp/r/clone',d={v:1,wait:'e'},a=ctx.d(p).set(d);d.v=99;await tick();ctx.release('e');await a;assert.deepEqual(values(p),[1]);});
console.log(pass+'/'+(pass+fail)+' passed (actual adapter, controlled crypto/transport)');process.exitCode=fail?1:0;
})();
