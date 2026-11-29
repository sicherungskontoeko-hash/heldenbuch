'use strict';
// Actual charSafe, isolated validation and normalization boundaries.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({});vm.runInContext(`const S={broken:new Map()};const nvProto=k=>k in Object.prototype;const nvPlain=v=>v&&typeof v==='object'&&!Array.isArray(v);const charShapeErrors=()=>[];const normChar=c=>({...c,id:c.id??'generated-id'});`+app.slice(app.indexOf('function charSafe('),app.indexOf('function brokenHtml(')),ctx);
let n=0,f=0;const T=(name,expr)=>{try{assert(vm.runInContext(expr,ctx));console.log('✔ '+name);n++}catch(e){console.log('✘ '+name+' '+e.message);f++}};
T('Stored hero with mismatched ID is quarantined, not editable through another key',`{const raw={id:'b',name:'A'};const v=charSafe('a',raw,'Gerät');v===null&&S.broken.get('a')?.c===raw&&raw.id==='b'}`);
T('Legacy hero without ID uses original storage key rather than a new random ID',`{const raw={name:'Alt'};const v=charSafe('legacy',raw,'Gerät');v.id==='legacy'&&raw.id===undefined}`);
T('Matching ID remains editable',`charSafe('b',{id:'b',name:'B'},'Gerät').id==='b'`);
console.log(n+'/'+(n+f)+' passed (isolated stored-character identity)');process.exitCode=f?1:0;
