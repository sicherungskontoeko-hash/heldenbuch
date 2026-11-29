'use strict';
// Isolated app-level regression: real atomicAdopt/atomicStage, controlled DOM and DB boundaries.
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const app=read('app.js'),core=read('atomicstore.js');
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const ctx=vm.createContext({console,document:{activeElement:null},render(){},paintSave(){},bannerToast(){},crypto:require('node:crypto').webcrypto});
vm.runInContext(core+`\nconst S={chars:{},hb:{},cur:null,broken:new Map(),view:'sheet'};let LS_LAST=null;
const nvPlain=x=>x&&typeof x==='object'&&!Array.isArray(x);const nvProto=k=>k in Object.prototype;
const normChar=c=>({...c,notes:c.notes??'',updated:c.updated??12345});const charShapeErrors=c=>[];
function charsSafe(map){return Object.fromEntries(Object.entries(map).map(([id,c])=>[id,normChar(c)]));}\n`+cut(app,'let atomicDB = null','async function atomicStart()'),ctx);
const evalIn=s=>vm.runInContext(s,ctx);let n=0,f=0;function T(name,fn){try{assert(fn());console.log('✔ '+name);n++}catch(e){console.log('✘ '+name+' '+e.message);f++}}
evalIn(`const old={v:2,chars:{a:{id:'a',name:'A',notes:'',updated:1},b:{id:'b',name:'B',notes:'',updated:1}},hb:{},cur:'a',atomicRevision:1};
const deleted={...old,chars:{b:old.chars.b},atomicRevision:2};function reset(){S.chars=atomicClone(old.chars);S.hb={};S.cur='a';S.view='sheet';atomicBase=atomicClone(old);atomicSeenRevision=1;atomicWanted=null;document.activeElement=null;}`);
T('remote deletion must not retarget an active text input to a different hero',()=>evalIn(`reset();document.activeElement={tagName:'INPUT',type:'text'};atomicAdopt(deleted);S.cur==='a'&&!!S.chars.a&&atomicWanted===deleted`));
T('remote deletion may be adopted after focus leaves',()=>evalIn(`document.activeElement=null;atomicAdopt(deleted);S.cur==='b'&&!S.chars.a`));
T('legacy defaults must not prevent adoption of an external update',()=>evalIn(`{const raw={v:2,chars:{legacy:{id:'legacy',name:'Alt'}},hb:{},cur:'legacy',atomicRevision:3};const baseline=typeof atomicNormalizeState==='function'?atomicNormalizeState(raw):raw;atomicBase=atomicClone(baseline);S.chars=charsSafe(atomicClone(baseline.chars));S.cur='legacy';atomicSeenRevision=3;const remote=atomicClone(baseline);remote.chars.legacy.name='Neu';remote.atomicRevision=4;atomicAdopt(remote);S.chars.legacy.name==='Neu'&&atomicSeenRevision===4}`));
T('legacy normalization is deterministic and preserves original record',()=>evalIn(`{const raw={v:2,chars:{legacy:{id:'legacy',name:'Alt'}},hb:{},cur:'legacy'};const normalized=atomicNormalizeState(raw);atomicEqual(normalized,atomicNormalizeState(raw))&&normalized.chars.legacy.notes===''&&normalized.chars.legacy.updated===0&&raw.chars.legacy.notes===undefined}`));
T('normalized database baseline accepts subsequent remote refresh',()=>evalIn(`{const raw={v:2,chars:{legacy:{id:'legacy',name:'Alt'}},hb:{},cur:'legacy',atomicRevision:3};const normalized=atomicNormalizeState(raw);atomicBase=atomicClone(normalized);S.chars=charsSafe(atomicClone(normalized.chars));S.cur='legacy';atomicSeenRevision=3;const remote=atomicClone(normalized);remote.chars.legacy.name='Neu';remote.atomicRevision=4;atomicAdopt(remote);S.chars.legacy.name==='Neu'&&atomicSeenRevision===4}`));
console.log(n+'/'+(n+f)+' passed (isolated app state, not native IndexedDB)');process.exitCode=f?1:0;
