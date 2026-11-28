'use strict';
const table=require('./aplus-table.cjs');
const own=Object.hasOwn,fail=m=>{throw new Error(m)},int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(x)&&!own(Object.prototype,x)&&x!=='prototype';
const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const copy=structuredClone;
function setup(f,c,leader){
 if(c.context!==undefined){const x=c.context;if(!x||!id(x.book)||x.encounter!==undefined&&!id(x.encounter)||x.label!==undefined&&!str(x.label,200))fail('invalid adventure context');f.context={book:x.book,...(x.encounter?{encounter:x.encounter}:{}),...(x.label?{label:x.label}:{})};}
 if(c.invited!==undefined){if(!Array.isArray(c.invited)||c.invited.length>100||c.invited.some(k=>!id(k))||new Set(c.invited).size!==c.invited.length)fail('invalid invitations');f.invited=[...c.invited];}
 if(c.entries!==undefined)table.apply(f,{kind:'npc_register_batch',entries:c.entries},leader,leader);
}
function duplicate(f,c){const n=own(f.npcs,c.source)?f.npcs[c.source]:null;
 if(!n||n.compOwner||!id(c.target)||own(f.npcs,c.target)||own(f.retired,c.target)||Object.keys(f.npcs).length>=300)fail('invalid duplicate');
 if(n.grp?c.die!==undefined:!int(c.die,1,20))fail('invalid duplicate initiative roll');
 const x=copy(n),base=n.name.replace(/ \d+$/,'');const count=Object.values(f.npcs).filter(y=>(y.mid||y.name)===(n.mid||n.name)).length+1;
 x.name=(base+' '+count).slice(0,200);x.v=n.grp?n.v:c.die+(n.dex||0);x.cond=[];
 if(n.max!==null)x.hp=n.max;
 for(const k of ['atkN','laU','lrU','recharge'])delete x[k];x.recharge={};
 if(x.monster){x.monster.abilities=x.monster.abilities.map(a=>({name:a.name,min:a.min,used:false}));x.atkN=x.laU=x.lrU=0;}
 f.npcs[c.target]=x;
}
function reset(old,f,c){
 // Reset is a new fight (legacy fightReset), not a reinitialization of the old ID.
 // Preserve survivor data/resources exactly as the old operation does, but discard
 // fight-local effects, requests, turn tokens and previous projection values.
 const survivors=Object.entries(old.npcs).filter(([,n])=>!(n.max>0&&n.hp<=0));
 if(!Array.isArray(c.rolls)||c.rolls.length!==survivors.length||new Set(c.rolls.map(r=>r?.target)).size!==c.rolls.length)fail('invalid reset dice');
 const groups=new Map();
 for(const [key,n] of survivors){const r=c.rolls.find(r=>r.target===key);if(!r||!int(r.die,1,20))fail('missing reset die');if(n.grp){if(groups.has(n.grp)&&groups.get(n.grp)!==r.die)fail('inconsistent group initiative');groups.set(n.grp,r.die);}f.npcs[key]={...copy(n),v:r.die+(n.dex||0)};}
 if(old.context)f.context=copy(old.context);
}
function apply(f,c,actor,leader){if(!f.initiative||actor!==leader)fail('SL required');
 switch(c.kind){
 case 'npc_duplicate':duplicate(f,c);break;
 case 'npc_activate_reserve':{const n=own(f.npcs,c.source)?f.npcs[c.source]:null;if(!n||!n.reserve||!int(c.die,1,20)||typeof c.group!=='boolean'||c.group&&!n.grp)fail('invalid reserve activation');const targets=c.group?Object.values(f.npcs).filter(x=>x.reserve&&x.grp===n.grp):[n];for(const x of targets){x.reserve=false;x.v=c.die+(x.dex||0);}break;}

 case 'surprise_set':if(f.initiative.started||!id(c.player)||!own(f.initiative.players,c.player)||typeof c.present!=='boolean')fail('invalid surprise selection');{const s=new Set(f.surprised||[]);if(c.present)s.add(c.player);else s.delete(c.player);f.surprised=[...s];}break;
 default:fail('unknown structure action');
 }
}
module.exports={setup,reset,apply};
