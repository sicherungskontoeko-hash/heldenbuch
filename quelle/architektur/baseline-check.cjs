'use strict';
// E0: assert the original counterexamples on the frozen dev.150 implementation.
// Deliberately asserts the presence of the known bugs, NOT their resolution.
const A=require('node:assert/strict'),{execFileSync}=require('node:child_process'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));const found={};
for(const file of ['combat','chronik','chronik-close','structural-property']){
 const out=execFileSync(process.execPath,[path.join(__dirname,'baseline',file+'.cjs'),root],{encoding:'utf8',timeout:60000});
 for(const line of out.split('\n'))if(line.startsWith('{')){const x=JSON.parse(line);found[x.test]=x;}
}
A.deepEqual(found['D150-01'].actual,[['e2'],['e1']]);
A.deepEqual(found['D150-02'].actual.counts,[300,300,301,301]);A.equal(found['D150-02'].actual.wireOK,false);A.equal(found['D150-02'].actual.newJoin,null);
A.equal(found['D150-03'].actual.validCommitted,false);A.equal(found['D150-03'].actual.failed,true);
A.equal(found['D150-04'].actual.acknowledged,true);A.equal(found['D150-04'].actual.recorded,false);
A.equal(found['D150-05'].actual.fightActive,true);A(Object.values(found['D150-05'].actual.chronicle).flat().some(x=>x.k==='kende'));
A.deepEqual(found['D150-06'].actual,{Ice:{used:true}});
console.log(JSON.stringify({reproduced:6,scope:'frozen dev.150 bugs, not fixes',results:found},null,2));
