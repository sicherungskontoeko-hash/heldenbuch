'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync(path.join(__dirname,'../atomicstore.js'),'utf8')+`
const a={v:2,chars:{c:{name:'Original',notes:'vorher'}},hb:{},cur:'c'};
const m1=atomicClone(a),m2=atomicClone(a);m1.chars.c.notes='Notiz A';m2.chars.c.name='Name B';
const i1=atomicIntent(a,m1,['c_c'],'a'),i2=atomicIntent(a,m2,['c_c'],'b');
const x=atomicApply(atomicApply(a,i1).state,i2),y=atomicApply(atomicApply(a,i2).state,i1);
const m3=atomicClone(a);m3.chars.c.name='Name C';const z=atomicApply(atomicApply(a,i2).state,atomicIntent(a,m3,['c_c'],'c'));
const del=atomicClone(a);delete del.chars.c;const d=atomicApply(atomicApply(a,i2).state,atomicIntent(a,del,['c_c'],'d'));
const add=atomicClone(a);add.hb.h={name:'H'};const h=atomicApply(atomicApply(a,i1).state,atomicIntent(a,add,['h_h'],'e'));
JSON.stringify({x,y,z,d,h});`,ctx);const r=JSON.parse(vm.runInContext('JSON.stringify({x,y,z,d,h})',ctx));let n=0;const T=(name,v)=>{assert(v,name);console.log('✔ '+name);n++};
T('R108-06 disjoint fields survive both commit orders',r.x.state.chars.c.name==='Name B'&&r.x.state.chars.c.notes==='Notiz A'&&JSON.stringify(r.x)===JSON.stringify(r.y));
T('same-field conflict retains both values',r.z.conflicts.length===1&&r.z.conflicts[0].theirs.name==='Name B'&&r.z.conflicts[0].mine.name==='Name C');
T('concurrent delete does not destroy changed record',r.d.state.chars.c.name==='Name B'&&r.d.conflicts.length===1);
T('independent homebrew and character updates retained',r.h.state.hb.h.name==='H'&&r.h.state.chars.c.notes==='Notiz A');
console.log(n+'/'+n+' passed (pure merge model; not browser IndexedDB)');
