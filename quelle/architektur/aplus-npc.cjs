'use strict';
// Isolated E1 domain slice. No UI, network, storage, or snapshot diff.
// Canonical NPC data uses max (legacy wire hpMax is an adapter responsibility).
const own=(o,k)=>Object.hasOwn(o,k);
const validId=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(k)&&!own(Object.prototype,k)&&k!=='prototype';
const num=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const fail=m=>{throw new Error(m)};
const conditions=new Set(['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious']);
const tracked=e=>/^hxblight-w(4|6|8|10)$/.test(e.spell||'')||String(e.spell||'').startsWith('hxb-');
function npc(f,key){if(!validId(key)||!own(f.npcs,key))fail('unknown target');return f.npcs[key];}
function pruneEffects(f){
 for(const [k,e] of Object.entries(f.effects))if(tracked(e)){const n=f.npcs[e.target];if(!n||n.reserve||n.ally||!(n.hp>0))delete f.effects[k];}
 // Parent effects can only reference roots, matching effPruneChildren.
 for(const [k,e] of Object.entries(f.effects))if(e.parent&&(!own(f.effects,e.parent)||f.effects[e.parent].parent))delete f.effects[k];
}
function setHealth(n,hp,max){if(!num(max,1,1e6)||!num(hp,0,max))fail('invalid HP pair');n.hp=hp;n.max=max;}
function edit(n,fields,registering=false){
 if(!fields||typeof fields!=='object'||Array.isArray(fields))fail('invalid NPC fields');
 for(const [k,v] of Object.entries(fields)){
  if(k==='name'){if(typeof v!=='string'||!v.trim()||v.length>200)fail('invalid name');}
  else if(k==='note'){if(typeof v!=='string'||v.length>4000)fail('invalid note');}
  else if(k==='v'){if(!num(v,-1000,1000))fail('invalid initiative');}
  else if(k==='dex'){if(!num(v,-100,100))fail('invalid dexterity');}
  else if(k==='ac'){if(!num(v,0,100))fail('invalid AC');}
  else if(k==='mid'||k==='grp'){if(!registering||!validId(v))fail('invalid monster or group ID');}
  else if(k==='reserve'||k==='ally'){if(typeof v!=='boolean')fail('invalid flag');}
  else fail('unsupported NPC field');
  n[k]=v;
 }
}
function register(f,c){
 if(!validId(c.target)||own(f.npcs,c.target)||own(f.retired,c.target))fail('invalid or duplicate ID');
 if(Object.keys(f.npcs).length>=300)fail('capacity reached');
 const n={hp:null,max:null,recharge:{},cond:[]};edit(n,c.fields,true);if(!n.name)fail('NPC name required');
 if(c.hp!==null||c.max!==null)setHealth(n,c.hp,c.max);
 f.npcs[c.target]=n;
}
function hp(f,c,isSL){
 const n=npc(f,c.target);
 if(c.mode==='set'){if(!isSL)fail('SL required');if(n.compOwner)fail('companion HP belongs to private hero');setHealth(n,c.hp,c.max);}
 else {
  if(!num(n.max,1,1e6)||!num(n.hp,0,n.max))fail('unknown HP');
  const half=Object.values(f.effects).some(e=>e.target===c.target&&e.spell==='hxb-heal'&&e.left>0);
  let delta;
  if(c.mode==='healFull')delta=Math.floor((n.max-n.hp)*(half?.5:1));
  else if(c.mode==='heal'||c.mode==='damage'||c.mode==='halfDamage'){
   if(!num(c.amount,0,1e6))fail('invalid HP amount');
   delta=c.mode==='heal'?Math.floor(c.amount*(half?.5:1)):-(c.mode==='halfDamage'?Math.floor(c.amount/2):c.amount);
  }else fail('unsupported HP mode');
  n.hp=Math.max(0,Math.min(n.max,n.hp+delta));
 }
 pruneEffects(f);
}
function condition(f,c){const n=npc(f,c.target);if(!conditions.has(c.condition)||typeof c.present!=='boolean')fail('invalid condition');const set=new Set(n.cond||[]);if(c.present)set.add(c.condition);else set.delete(c.condition);n.cond=[...set];}
function effect(f,c){
 const n=npc(f,c.target);
 if(!validId(c.effect)||own(f.effects,c.effect))fail('invalid or duplicate effect ID');
 if(Object.keys(f.effects).length>=300)fail('capacity reached');
 if(typeof c.name!=='string'||!c.name.trim()||c.name.length>200||typeof c.spell!=='string'||c.spell.length>81||!num(c.left,1,100000))fail('invalid effect');
 const e={target:c.target,name:c.name,spell:c.spell,left:c.left};
 if(c.parent!==undefined){if(!validId(c.parent)||!own(f.effects,c.parent)||f.effects[c.parent].parent)fail('unknown effect root');e.parent=c.parent;}
 if(tracked(e)&&(!(n.hp>0)||n.ally||n.reserve))fail('ineligible Befall target');
 f.effects[c.effect]=e;
}
function apply(f,c,isSL){
 switch(c.kind){
 case 'npc_register':if(!isSL)fail('SL required');register(f,c);break;
 case 'npc_edit':if(!isSL)fail('SL required');{const n=npc(f,c.target);if(n.compOwner&&c.fields?.ally===false)fail('companion must remain allied');edit(n,c.fields);}pruneEffects(f);break;
 case 'npc_hp':hp(f,c,isSL);break;
 case 'npc_hp_batch':{
  if(!Array.isArray(c.changes)||!c.changes.length||c.changes.length>300||new Set(c.changes.map(x=>x?.target)).size!==c.changes.length)fail('invalid HP batch');
  for(const x of c.changes)hp(f,x,isSL);break;
 }
 case 'npc_condition':condition(f,c);break;
 case 'npc_effect_register':effect(f,c);break;
 default:fail('unsupported NPC action');
 }
}
module.exports={apply,pruneEffects};
