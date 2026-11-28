'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');const rules=read('rules.js'),app=read('app.js');const ctx=vm.createContext({COND:{},safeImg:()=>'',console});vm.runInContext(rules.slice(rules.indexOf('const NV_BAD ='),rules.indexOf('/* ---------- Kampfrausch'))+'\n'+app.slice(app.indexOf('function playerDoc('),app.indexOf('function joinCamp(')),ctx);const run=s=>vm.runInContext(s,ctx);let n=0,f=0;function T(name,s){const pass=!!run(s);console.log((pass?'✔ ':'✘ ')+name);n++;if(!pass)f++;}
T('Invalid negative or fractional current and temporary HP omitted',`(()=>{const p=playerDoc({char:'A',hp:-1,temp:0.5,hpMax:10});return p.hp===undefined&&p.temp===undefined&&p.hpMax===10})()`);
T('Current HP above max omitted without discarding participant',`(()=>{const p=playerDoc({char:'A',hp:11,hpMax:10});return p.char==='A'&&p.hp===undefined&&p.hpMax===10})()`);
T('No initiative value is not a completed initiative roll',`playerDoc({char:'A',init:{cid:'fight'}}).init===undefined`);
T('Null initiative is not a completed initiative roll',`playerDoc({char:'A',init:{cid:'fight',v:null}}).init===undefined`);
T('Away status remains valid without roll',`playerDoc({char:'A',init:{cid:'fight',away:true}}).init.away===true`);
T('Valid initiative and HP are preserved (including negative initiative)',`(()=>{const p=playerDoc({char:'A',hp:0,hpMax:10,temp:3,init:{cid:'fight',v:-2}});return p.hp===0&&p.temp===3&&p.init.v===-2})()`);
T('Zero initiative remains a valid roll',`playerDoc({char:'A',init:{cid:'fight',v:0}}).init.v===0`);
T('No fight identifier is not a completed roll',`playerDoc({char:'A',init:{v:10}}).init===undefined`);
console.log((n-f)+'/'+n+' passed (isolated player document validation)');process.exitCode=f?1:0;
