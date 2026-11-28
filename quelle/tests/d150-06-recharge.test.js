'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'rules.js'),'utf8');
const ctx=vm.createContext({console,COND:{}});vm.runInContext(src.slice(src.indexOf('const NV_BAD ='),src.indexOf('/* ---------- Kampfrausch')),ctx);
const result=vm.runInContext(`(()=>{
 const id=n=>n.toString(16).padStart(32,'0');const base={id:'k',active:true,round:1,npcs:[{id:'n1',name:'A',hp:10,hpMax:10,rech:{}}]};
 const seed=hpTxProject(base,[hpTxMake(base,[],id(1),[],null,null,null,null,hpNpcDiff([],base.npcs))]);
 const patch=(b,n,r)=>hpTxMake(b,[],id(n),[],null,null,null,null,hpNpcDiff(b.npcs,b.npcs.map(x=>({...x,rech:r}))));
 const a=patch(seed,2,{Fire:{used:true}}),b=patch(seed,3,{Ice:{used:true}});
 const check=(c,ops)=>hpTxProject(c,ops).npcs[0].rech;
 const one=hpTxProject(seed,[a]),projected=hpTxProject(one,[b]),both={...projected,npcs:projected.npcs.map(n=>({...n,rech:{Fire:{used:true},Ice:{used:true}}}))};
 const remove=patch(both,4,{Ice:{used:true}}),add=patch(both,5,{...both.npcs[0].rech,Wind:{used:true}});
 const x=patch(both,6,{...both.npcs[0].rech,Fire:{used:false,roll:6}}),y=patch(both,7,{...both.npcs[0].rech,Fire:{used:true,roll:1}});
 return [check(seed,[a,b]),check(seed,[b,a]),check(one,[b,b]),check(both,[remove,add]),check(both,[add,remove]),check(both,[x,y]),check(both,[y,x])];
})()`,ctx);const plain=JSON.parse(JSON.stringify(result));
const ab={Fire:{used:true},Ice:{used:true}},bw={Ice:{used:true},Wind:{used:true}},same={Fire:{used:true,roll:1},Ice:{used:true}};
for(const [i,expected] of [ab,ab,ab,bw,bw,same,same].entries())assert.deepEqual(plain[i],expected,'case '+(i+1));
console.log('7/7 D150-06: independent recharge keys, removal, duplicate, deterministic same-key update');
