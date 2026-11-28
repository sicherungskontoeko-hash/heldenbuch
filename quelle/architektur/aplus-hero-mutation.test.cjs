'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const mutants=[
 ['stale_refund','n.ledger.resources=counters(project(n.hero,legacy),v);','n.ledger.resources=counters(project(n.hero,legacy),1);'],
 ['stale_character','s.version!==version||',''],
 ['wrong_hero','if(hero.id!==s.hero.id)fail(\'wrong hero\');',''],
 ['no_counter_refund','else p[r.kind][r.field]=used;','else p[r.kind][r.field]=r.max-s.ledger.resources[d.resource].available;'],
 ['no_hit_dedupe','if(existing){','if(false&&existing){'],
 ['changed_hit_notice','existing.notice!==signature({...r,ack:null})||',''],
 ['forged_hit_receipt','r.signature!==signature(e.ack)||','']
];
let killed=0;
for(const [name,from,to] of mutants){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aplus-hero-'));try{
 for(const f of fs.readdirSync(__dirname).filter(x=>x.endsWith('.cjs')))fs.copyFileSync(path.join(__dirname,f),path.join(dir,f));
 const p=path.join(dir,'aplus-hero-adapter.cjs'),original=fs.readFileSync(p,'utf8');A(original.includes(from),name);fs.writeFileSync(p,original.replace(from,to));
 const r=spawnSync(process.execPath,[path.join(dir,'aplus-hero-adapter.test.cjs')],{encoding:'utf8',timeout:30000,env:{...process.env,FC_LEGACY_SOURCE:path.join(__dirname,'..')}});A(!r.error);A.equal(r.status,1,name+' survived');
 // Failures must be assertion errors or a rejected previously legal test path, not syntax/load errors.
 A(r.stderr.includes('AssertionError')||(/PASS /.test(r.stdout)&&/Error: (private projection drift|invalid or duplicate commit identity)/.test(r.stderr)),name+' not behavioural');killed++;console.log('DETECTED '+name);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}}
console.log(JSON.stringify({mutations:mutants.length,killed,scope:'isolated character adapter mutations'}));
