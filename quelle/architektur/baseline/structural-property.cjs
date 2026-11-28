'use strict';
// Run against a clean source checkout, no application modifications.
const fs=require('fs'),path=require('path'),vm=require('vm'),{webcrypto}=require('crypto');const root=process.argv[2]||'/tmp/fc150audit/quelle';const read=f=>fs.readFileSync(path.join(root,f),'utf8');const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const rules=cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch');const app=cut(read('app.js'),'let combatUnsub =','function setMyInit(');const effects=cut(read('effects.js'),'const hxBlightDie=','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(');
const ctx=vm.createContext({console,crypto:webcrypto,TextEncoder,TextDecoder,atob,btoa,COND:{},setTimeout,clearTimeout,setInterval:()=>0,clearInterval:()=>{}});
vm.runInContext(rules+'\n'+effects,ctx);
vm.runInContext(`
const id=n=>n.toString(16).padStart(32,'0');let seed=0x150fa001;function R(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;}
const clone=x=>JSON.parse(JSON.stringify(x));function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){let j=R(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
const normal=c=>Object.fromEntries(c.npcs.map(n=>[n.id,{name:n.name,hp:n.hp,hpMax:n.hpMax,note:n.note??null,ac:n.ac??null}]).sort(([a],[b])=>a.localeCompare(b)));
let mismatch=0,comparisons=0,first=null;for(let i=0;i<1000;i++){
 const base={id:'k',active:true,round:1,npcs:[{id:'a',name:'A',hp:10,hpMax:10},{id:'b',name:'B',hp:20,hpMax:20},{id:'c',name:'C',hp:30,hpMax:30}]};
 const seedOp=hpTxMake(base,[],id(1),[],null,null,null,null,hpNpcDiff([],base.npcs));const seeded=hpTxProject(base,[seedOp]);
 const spec=[{...base.npcs[0],name:'name'+R(10000)},{...base.npcs[1],ac:10+R(20)},{...base.npcs[0],note:'note'+R(10000)}];const add={id:'d',name:'D',hp:1+R(20),hpMax:20};const dmg=1+R(10);
 const edits=spec.map((n,j)=>hpTxMake(seeded,[],id(j+2),[],null,null,null,null,hpNpcDiff(seeded.npcs,seeded.npcs.map(x=>x.id===n.id?n:x))));
 edits.push(hpTxMake(seeded,[],id(5),[],null,null,null,null,hpNpcDiff(seeded.npcs,[...seeded.npcs,add])));
 edits.push(hpTxMake(seeded,[],id(6),[],null,null,['c'],['c'],null));
 edits.push(hpTxMake(seeded,[{target:'b',kind:'delta',value:-dmg}],id(7)));
 const expected=normal({npcs:[{...base.npcs[0],name:spec[0].name,note:spec[2].note},{...base.npcs[1],ac:spec[1].ac,hp:20-dmg},add]});
 for(let j=0;j<5;j++){let state=seeded;for(const op of shuffle(edits.concat(edits.filter(()=>R(2)))))state=hpTxProject(state,[op]);const actual=normal(state);comparisons++;if(JSON.stringify(actual)!==JSON.stringify(expected)){mismatch++;if(!first)first={i,actual,expected};}}
}
console.log(JSON.stringify({test:'structural-independent',seed:0x150fa001,scenarios:1000,comparisons,mismatch,first}));
const base={id:'k',active:true,round:1,npcs:[{id:'a',name:'A',hp:10,hpMax:10,rech:{}}]};const seedOp=hpTxMake(base,[],id(1),[],null,null,null,null,hpNpcDiff([],base.npcs));const seeded=hpTxProject(base,[seedOp]);
const A=hpTxMake(seeded,[],id(2),[],null,null,null,null,hpNpcDiff(seeded.npcs,[{...seeded.npcs[0],rech:{Fire:{used:true}}}]));const B=hpTxMake(seeded,[],id(3),[],null,null,null,null,hpNpcDiff(seeded.npcs,[{...seeded.npcs[0],rech:{Ice:{used:true}}}]));
console.log(JSON.stringify({test:'D150-06',expected:{Fire:{used:true},Ice:{used:true}},actual:hpTxProject(seeded,[A,B]).npcs[0].rech}));
`,ctx);
