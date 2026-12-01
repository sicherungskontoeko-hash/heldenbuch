'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),{webcrypto}=require('crypto');const root=process.argv[2]||path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const assert=require('node:assert/strict');const warnings=[],disk=new Map();const ctx=vm.createContext({console,crypto:webcrypto,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...x)=>warnings.push(x),paintCamp:()=>{},initCall:()=>true});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath(')+`\nlet callback=null;const writes=[];const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:f=>{callback=f;return ()=>{}}}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:()=>()=>{}})};let UID='ua',S={camp:'audit',combat:null};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);
vm.runInContext(`
const id=n=>n.toString(16).padStart(32,'0');const state=(id,hp=10)=>({id,active:true,round:1,turn:null,npcs:[{id:'n1',name:'Goblin',hp,hpMax:10}],effects:[],rev:1,w:'ub'});const push=c=>callback({exists:true,data:()=>c});const result=(name,expected,actual)=>{if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error(name+': '+JSON.stringify(actual));console.log('✔ '+name);};
subCombat();let a=state('k1'),op=hpTxMake(a,[{target:'n1',kind:'delta',value:-5}],id(1));let old=hpTxProject(a,[op]);push(old);let second=state('k2');saveCombat(second); // new fight pending, previous fight is combatRemote
const t=hpTxMake(second,[{target:'n1',kind:'delta',value:-2}],id(2));let incoming=hpTxProject({...second,w:'ub',rev:2},[t]);push(incoming);
result('actual snapshot callback: old journal must not appear in new fight',{id:'k2',hp:8,ops:[id(2)]},{id:S.combat.id,hp:S.combat.npcs[0].hp,ops:S.combat.hpOps.map(x=>x.id)});
// Replay a valid old snapshot after new fight is already acknowledged. No pending local write.
S.combatPend=null;push({...incoming,rev:5});push({...old,rev:1});result('stale previous fight cannot reactivate after newer fight',{id:'k2',hp:8},{id:S.combat.id,hp:S.combat.npcs[0].hp});
// Shape validator accepts out-of-range cross-field HP relationship, even without journal.
let malformed=state('k3',20);let chk=validateCombatDoc(true,malformed);result('invalid hp > hpMax rejected',false,chk.ok);
// No-op logical order replay is permitted for conflicting same ID with different content: audit ambiguity.
let conflict={...op,changes:[{...op.changes[0],value:-9}]};let rejected=false;try{hpTxUnion([op],[conflict]);}catch(e){rejected=e instanceof NvErr;}result('conflicting same-ID payloads must be surfaced as conflict',true,rejected);result('exact duplicate still idempotent',1,hpTxUnion([op],[op]).length);
// Explicitly confirmed closure, then simulated process restart with the same disk.
push({...incoming,rev:6,hpClosed:'k1'});hpStop();hpClosedSeen.clear();S.combat=S.combatRemote=S.combatPend=null;push({...old,rev:1});result('confirmed old fight remains closed after local restart',null,S.combat?.id??null);push({...incoming,rev:6,hpClosed:'k1'});result('current new fight still accepted after restart','k2',S.combat?.id);
`,ctx);
