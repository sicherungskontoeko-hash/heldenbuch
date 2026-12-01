'use strict';
// Isolated application queue with actual merge model, controlled DB and localStorage.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const root=path.join(__dirname,'..'),app=fs.readFileSync(path.join(root,'app.js'),'utf8'),core=fs.readFileSync(path.join(root,'atomicstore.js'),'utf8');
const disk=new Map(),ctx=vm.createContext({console:{warn(){},log:console.log},document:{activeElement:null},crypto:require('node:crypto').webcrypto,render(){},paintSave(){},bannerToast(){},setTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i],getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}});
vm.runInContext(core+`\nconst S={chars:{},hb:{},cur:null,broken:new Map()};let LS_LAST=null;
const nvPlain=x=>x&&typeof x==='object'&&!Array.isArray(x),nvProto=k=>k in Object.prototype,normChar=c=>c,charShapeErrors=()=>[],charsSafe=x=>x;\n`+app.slice(app.indexOf('let atomicDB = null'),app.indexOf('// about:blank is the explicit legacy test fixture')),ctx);
(async()=>{const result=await vm.runInContext(`(async()=>{
let committed={v:2,chars:{a:{id:'a',name:'A'},b:{id:'b',name:'B'}},hb:{},cur:'a',atomicRevision:0};const applied=new Set();
atomicDB={};atomicBase=atomicClone(committed);S.chars=atomicClone(committed.chars);S.cur='a';
atomicCommit=async(db,i)=>{if(applied.has(i.id))return {state:atomicClone(committed),conflicts:[],duplicate:true};let r=atomicApply(committed,i);committed=r.state;committed.atomicRevision++;applied.add(i.id);return {state:atomicClone(committed),conflicts:r.conflicts};};atomicRead=async()=>atomicClone(committed);
S.chars.a.name='A changed';const p=atomicStage(['c_a']);
const store=localStorage.setItem;localStorage.setItem=()=>{throw Error('quota')};S.chars.b.name='B changed';atomicStage(['c_b']);localStorage.setItem=store;
await p;const interim={warn:S.saveErr===true,committed:committed.chars.b.name,visible:S.chars.b.name};
await atomicStage(['c_a']);return {interim,final:committed.chars.b.name,warning:S.saveErr===true};})()`,ctx);console.log(JSON.stringify(result));assert.equal(result.interim.committed,'B');assert.equal(result.interim.visible,'B changed');assert.equal(result.interim.warn,true,'older commit must not clear the warning for an unstaged newer edit');assert.equal(result.final,'B changed','retry on another record must include unstaged changes');assert.equal(result.warning,false);console.log('2/2 passed (queue failure and retry, simulated DB)');})().catch(e=>{console.error(e);process.exitCode=1});
