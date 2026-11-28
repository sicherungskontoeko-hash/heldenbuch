'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const mutations=[
 ['wrong_save_rounding','aplus-area.cjs','Math.floor(p.amount/2)','Math.ceil(p.amount/2)'],
 ['duplicate_area','aplus-area.cjs','||own(f.resolutions||{},c.resolution)',''],
 ['wrong_root','aplus-area.cjs','||root.spell!==c.spell','||false'],
 ['dup_resource','aplus-structure.cjs','used:false','used:a.used'],
 ['wrong_reset_group','aplus-structure.cjs',"if(groups.has(n.grp)&&groups.get(n.grp)!==r.die)fail('inconsistent group initiative');",''],
 ['double_fast','aplus-blight.cjs','||own(f.blight.fastUsed,actor)',''],
 ['double_follow','aplus-turn.cjs',"||p.status!=='pending'",'']
];
let killed=0;
for(const [name,file,from,to] of mutations){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aplus-rmut-'));try{for(const f of ['aplus-kernel.cjs','aplus-area.cjs','aplus-structure.cjs','aplus-npc.cjs','aplus-turn.cjs','aplus-blight.cjs','aplus-table.cjs','aplus-resolution.test.cjs'])fs.copyFileSync(path.join(__dirname,f),path.join(dir,f));const p=path.join(dir,file),original=fs.readFileSync(p,'utf8');A(original.includes(from),name);fs.writeFileSync(p,original.replace(from,to));const r=spawnSync(process.execPath,[path.join(dir,'aplus-resolution.test.cjs')],{encoding:'utf8',timeout:30000});A(!r.error);A.equal(r.status,1,name+' survived');A(r.stderr.includes('AssertionError'),name+' not a behavioural failure');killed++;console.log('DETECTED '+name);}finally{fs.rmSync(dir,{recursive:true,force:true});}}
console.log(JSON.stringify({mutations:mutations.length,killed,scope:'selected isolated E1 resolution mutations'}));
