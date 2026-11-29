'use strict';
// Run against a clean source checkout, no application modifications.
const fs=require('fs'),path=require('path'),vm=require('vm'),{webcrypto}=require('crypto');const root=process.argv[2]||path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const rules=cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch');const app=cut(read('app.js'),'let combatUnsub =','function setMyInit(');const effects=cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(');
const ctx=vm.createContext({console,crypto:webcrypto,TextEncoder,TextDecoder,atob,btoa,COND:{},setTimeout,clearTimeout,setInterval:()=>0,clearInterval:()=>{}});
vm.runInContext(rules+'\n'+effects,ctx);
vm.runInContext(`
let seed=0x85fabc01;const initialSeed=seed;function R(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;} const clone=x=>JSON.parse(JSON.stringify(x));const id=n=>n.toString(16).padStart(32,'0');
function start(h=10,m=10){return {id:'k1',active:true,round:1,turn:null,npcs:[{id:'n1',name:'A',hp:h,hpMax:m},{id:'n2',name:'B',hp:10,hpMax:10}],effects:[]};}
function build(c,val,n,t='n1'){return hpTxMake(c,[{target:t,kind:'delta',value:val}],id(n));}
function shuffle(a){let x=a.slice();for(let i=x.length-1;i>0;i--){const j=R(i+1);[x[i],x[j]]=[x[j],x[i]];}return x;}
// Independent oracle: original per-target HP, absolute sets, deltas and fractional full recovery.
// Deliberately does not read the HP seed in the operations or call the production reducer.
function oracle(base,ops){let m=Object.fromEntries(base.npcs.map(x=>[x.id,{hp:x.hp,max:x.hpMax}]));let unique={};for(const o of ops)unique[o.id]=o;for(const o of Object.values(unique).sort((a,b)=>a.clock-b.clock||a.id.localeCompare(b.id))){for(const x of o.changes){const y=m[x.target];if(x.kind==='set'){y.max=x.newMax;y.hp=x.value;}else{let d=x.kind==='full'?Math.floor((y.max-y.hp)*x.value/2):x.value;y.hp=Math.min(y.max,Math.max(0,y.hp+d));}}}return m;}
let mismatch=0,comparisons=0,opsCount=0,first=null;
for(let scenario=0;scenario<10000;scenario++){
 const base=start(R(101),100);const clients=Array.from({length:2+R(9)},()=>clone(base));let all=[];let nextId=1;const count=2+R(25);
 for(let k=0;k<count;k++){
  const d=R(clients.length),t='n'+(1+R(2));let q=R(12),spec=q<8?{target:t,kind:'delta',value:R(101)-50}:q<10?{target:t,kind:'full',value:1+R(2)}:(()=>{let max=1+R(100);return {target:t,kind:'set',newMax:max,value:R(max+1)};})();
  // Delayed/lost intermediate delivery: only a random subset is known to each replica.
  if(all.length&&R(2))clients[d]=hpTxProject(clients[d],shuffle(all).slice(0,R(all.length+1)));
  let op=hpTxMake(clients[d],[spec],id(nextId++));all.push(op);clients[d]=hpTxProject(clients[d],[op]);opsCount++;
 }
 let expect=oracle(base,all);
 for(let i=0;i<clients.length;i++){let delivery=shuffle(all.concat(all.filter(()=>R(3)===0)));let actual=hpTxProject(clients[i],delivery);comparisons++;
  if(actual.npcs.some(n=>n.hp!==expect[n.id].hp||n.hpMax!==expect[n.id].max)){mismatch++;if(!first)first={scenario,base,all,actual,expect};}
 }
}
console.log(JSON.stringify({kind:'property',initialSeed,scenarios:10000,opsCount,comparisons,mismatch,first}));if(mismatch)throw Error('Property mismatch');
const base=start();const one=build(base,-5,1);
function report(name,expect,actual){console.log(JSON.stringify({kind:'targeted',name,expect,actual,pass:JSON.stringify(expect)===JSON.stringify(actual)}));if(JSON.stringify(expect)!==JSON.stringify(actual))throw Error(name);}
// merge should never incorporate a baseline from another fight
let old=hpTxProject(base,[one]),newBase={...start(),id:'k2'};let ours=hpTxProject(newBase,[build(newBase,-1,2)]),theirs=hpTxProject(newBase,[build(newBase,-2,3)]);
report('cross-fight baseline merge: old fight operations must never change new fight',7,mergeCombat(old,ours,theirs).npcs[0].hp);
// Late earlier healing changes whether a target ever reached zero. Replay must not permanently erase a live effect.
let aff={...start(5,10),effects:[{id:'e1',spell:'hxblight-w4',tgt:'n:n1',left:1}]};let heal=build(aff,5,1),damage=build(aff,-5,2);
let immediate=hpTxProject(aff,[heal,damage]);let staged=hpTxProject(hpTxProject(aff,[damage]),[heal]);
report('same ordered journal must preserve same effects across delivery order',{hp:immediate.npcs[0].hp,effects:immediate.effects.map(x=>x.id)},{hp:staged.npcs[0].hp,effects:staged.effects.map(x=>x.id)});
// Migration and limit: conflicting replicas near the cap are both valid individually but union is rejected.
let pre=Array.from({length:2047},(_,i)=>({...one,id:id(i+1),clock:i+1}));let left=[...pre,{...one,id:id(2048),clock:2048}],right=[...pre,{...one,id:id(2049),clock:2048}];
let limits={left:hpTxUnion(left).length,right:hpTxUnion(right).length,union:null};try{limits.union=hpTxUnion(left,right).length}catch(e){limits.union=e.message;}
console.log(JSON.stringify({kind:'targeted',name:'journal saturation concurrent locally accepted transactions',actual:limits,pass:limits.union===2049}));if(limits.union!==2049)throw Error('Journal union');
// Validator accepts delta with missing max, as permitted for unknown max; verify legitimate invalids independently.
let valid=0,invalid=0;for(let i=0;i<1000;i++){let x=clone(one);switch(i%5){case 0:x.clock=-1;break;case 1:x.changes[0].value=0.5;break;case 2:x.changes[0].target='__proto__';break;case 3:x.id='bad';break;case 4:x.changes.push(clone(x.changes[0]));break;}try{hpTxValidate(x);valid++;}catch(e){invalid++;}}console.log(JSON.stringify({kind:'fuzz-invalid',count:1000,accepted:valid,rejected:invalid}));if(valid!==0||invalid!==1000)throw Error('Invalid input accepted');
`,ctx);
