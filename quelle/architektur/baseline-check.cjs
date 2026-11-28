'use strict';
// E0: assert the original counterexamples on the frozen dev.150 implementation.
// Deliberately asserts the presence of the known bugs, NOT their resolution.
const A=require('node:assert/strict'),{execFileSync}=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
// Freeze the reference even when current product sources are corrected. Explicit checkout
// path remains supported for independent reproduction; no fallback to the current tree.
const frozen='d0efc250bba71984bbaa50dd3e57b2ed9341b30e';
const temp=process.argv[2]?null:fs.mkdtempSync(path.join(os.tmpdir(),'fc150-baseline-'));
const root=path.resolve(process.argv[2]||temp),found={};
try {
if(temp)for(const f of ['rules.js','app.js','effects.js','chronik.js'])fs.writeFileSync(path.join(temp,f),execFileSync('git',['show',frozen+':quelle/'+f],{cwd:__dirname,maxBuffer:32*1024*1024}));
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

} finally { if(temp)fs.rmSync(temp,{recursive:true,force:true}); }
