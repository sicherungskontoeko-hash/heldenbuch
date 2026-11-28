'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const mutations=[
 ['wrong_member_hero','aplus-private.cjs','m.hero!==s.hero||',''],
 ['wrong_member_receipt','aplus-private.cjs','r.actionSignature!==m.actionSignature||',''],
 ['double_member_cost','aplus-private.cjs',"fail('event member already staged')","void 0"],
 ['double_member_accept','aplus-private.cjs','out.ok&&r.confirmation===key','out.ok'],
 ['wrong_hit_hero','aplus-private.cjs','r.to!==s.actor||r.hero!==s.hero||','r.to!==s.actor||'],
 ['wrong_hit_owner','aplus-table.cjs','r.to!==actor||',''],
 ['hit_eviction_guard','aplus-table.cjs',"if(Object.values(records).filter(r=>r.kind==='hit'&&!r.ack).length>=20)fail('outstanding hit capacity');",''],
 ['duplicate_attack','aplus-table.cjs','||own(records,c.attack)||','||'],
 ['premature_hit_proposal','aplus-private.cjs','||r.ack||','||']
];
let killed=0;
for(const [name,file,from,to] of mutations){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aplus-receipts-'));try{for(const f of ['aplus-kernel.cjs','aplus-area.cjs','aplus-structure.cjs','aplus-npc.cjs','aplus-turn.cjs','aplus-blight.cjs','aplus-table.cjs','aplus-private.cjs','aplus-receipts.test.cjs'])fs.copyFileSync(path.join(__dirname,f),path.join(dir,f));const p=path.join(dir,file),src=fs.readFileSync(p,'utf8');A(src.includes(from),name);fs.writeFileSync(p,src.replace(from,to));const r=spawnSync(process.execPath,[path.join(dir,'aplus-receipts.test.cjs')],{encoding:'utf8',timeout:30000});A(!r.error);A.equal(r.status,1,name+' survived');A(r.stderr.includes('AssertionError'),name+' not a behavioural failure: '+r.stderr);killed++;console.log('DETECTED '+name);}finally{fs.rmSync(dir,{recursive:true,force:true});}}
console.log(JSON.stringify({mutations:mutations.length,killed,scope:'selected isolated E1 receipt and hit mutations'}));
