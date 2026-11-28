'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const mutants=[
 ['manifest_actor','aplus-kernel.cjs','m.actor!==c.actor||','', 'aplus-event.test.cjs'],
 ['decider','aplus-kernel.cjs','c.actor!==p.decider||!Array.isArray(c.order)','!Array.isArray(c.order)','aplus-event.test.cjs'],
 ['partial_commit','aplus-kernel.cjs',"if(p.members.some(m=>!own(p.confirmed,m.memberId)))err('incomplete event');",'', 'aplus-event.test.cjs'],
 ['pending_lock','aplus-kernel.cjs',"if(next.fight?.pendingEvent&&!eventKinds.has(c.kind))err('event resolution pending');",'', 'aplus-event.test.cjs'],
 ['unsafe_refund','aplus-private.cjs','r.revision!==d.revision||r.max!==d.max||r.available!==d.after||','', 'aplus-private.test.cjs'],
 ['wrong_receipt','aplus-private.cjs','r.signature!==e.signature||','', 'aplus-private.test.cjs'],
 ['premature_request_eviction','aplus-table.cjs','f.requestOrder.find(k=>terminal(f.requests[k]))','f.requestOrder[0]', 'aplus-table.test.cjs']
];
let killed=0;
for(const [name,file,from,to,test] of mutants){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aplus-boundary-'));try{for(const f of ['aplus-kernel.cjs','aplus-area.cjs','aplus-structure.cjs','aplus-npc.cjs','aplus-turn.cjs','aplus-blight.cjs','aplus-table.cjs','aplus-private.cjs','aplus-event.test.cjs','aplus-private.test.cjs','aplus-table.test.cjs'])fs.copyFileSync(path.join(__dirname,f),path.join(dir,f));const p=path.join(dir,file),original=fs.readFileSync(p,'utf8');A(original.includes(from),name);fs.writeFileSync(p,original.replace(from,to));const r=spawnSync(process.execPath,[path.join(dir,test)],{encoding:'utf8',timeout:30000});A(!r.error);A.equal(r.status,1,name+' survived');A(r.stderr.includes('AssertionError'),name+' not a behavioural failure');killed++;console.log('DETECTED '+name);}finally{fs.rmSync(dir,{recursive:true,force:true});}}
console.log(JSON.stringify({mutations:mutants.length,killed,scope:'selected isolated E1 boundary mutations'}));
