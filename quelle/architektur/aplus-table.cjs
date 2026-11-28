'use strict';
// E1 table requests / companion projection. Local hero and companion HP remain
// owned by the player. No private character write in the shared reducer.
const npc=require('./aplus-npc.cjs');
const own=Object.hasOwn,fail=m=>{throw new Error(m)},int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(x)&&!own(Object.prototype,x)&&x!=='prototype';
const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const abs=new Set(['str','dex','con','int','wis','cha']);
const conditions=new Set(['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious']);
function init(f){f.requests={};f.requestOrder=[];f.usedRequests={};}
// A result alone is not proof that the private hero has applied its consequences.
// Evict only terminal requests; never silently drop an outstanding save.
const terminal=r=>r.targets.every(k=>own(r.applied,k)||own(r.cancelled,k));
function roomForRequest(f){if(f.requestOrder.length<10)return;const old=f.requestOrder.find(k=>terminal(f.requests[k]));if(!old)fail('save request capacity: outstanding requests');delete f.requests[old];f.requestOrder=f.requestOrder.filter(k=>k!==old);}
function apply(f,c,actor,leader){if(!f.initiative)fail('table domain not active');const sl=()=>{if(actor!==leader)fail('SL required');};
 switch(c.kind){
 case 'npc_register_batch':{sl();if(!Array.isArray(c.entries)||!c.entries.length||c.entries.length>300||Object.keys(f.npcs).length+c.entries.length>300||new Set(c.entries.map(x=>x?.target)).size!==c.entries.length)fail('invalid registration batch');for(const e of c.entries)npc.apply(f,{...e,kind:'npc_register'},true);break;}
 case 'npc_condition_batch':{sl();if(!Array.isArray(c.targets)||!c.targets.length||c.targets.length>300||new Set(c.targets).size!==c.targets.length)fail('invalid target batch');for(const target of c.targets)npc.apply(f,{kind:'npc_condition',target,condition:c.condition,present:c.present},true);break;}
 case 'companion_join':{if(!own(f.initiative.players,actor)||f.initiative.players[actor].away||!id(c.hero)||!id(c.companion)||!int(c.privateHp,1,1000000)||!int(c.v,-1000,1000)||!int(c.dex,-100,100)||!str(c.name,200))fail('invalid companion projection');if(Object.values(f.npcs).some(n=>n.compOwner===actor&&n.compHero===c.hero&&n.compId===c.companion))fail('companion already linked');npc.apply(f,{kind:'npc_register',target:c.target,hp:null,max:null,fields:{name:c.name,v:c.v,dex:c.dex,ally:true}},true);Object.assign(f.npcs[c.target],{compOwner:actor,compHero:c.hero,compId:c.companion});break;}
 case 'save_request':{sl();if(!id(c.request)||own(f.usedRequests,c.request)||!str(c.by,200)||!abs.has(c.ab)||!int(c.dc,1,30)||!int(c.amount,0,1000000)||typeof c.half!=='boolean'||typeof c.dtype!=='string'||c.dtype.length>80||!Array.isArray(c.targets)||!c.targets.length||c.targets.length>100||new Set(c.targets).size!==c.targets.length||c.targets.some(k=>!id(k)||!own(f.initiative.players,k)))fail('invalid save request');if(c.conds!==undefined&&(!Array.isArray(c.conds)||new Set(c.conds).size!==c.conds.length||c.conds.some(k=>!conditions.has(k))))fail('invalid conditions');if(c.fx!==undefined&&(typeof c.fx!=='string'||c.fx.length>2000))fail('invalid follow-up text');roomForRequest(f);f.usedRequests[c.request]=true;f.requests[c.request]={by:c.by,ab:c.ab,dc:c.dc,amount:c.amount,dtype:c.dtype,half:c.half,targets:[...c.targets],conds:c.conds||[],fx:c.fx||'',results:{},resultIntents:{},applied:{},cancelled:{}};f.requestOrder.push(c.request);break;}
 case 'save_result':{if(!id(c.request)||!own(f.requests,c.request))fail('unknown or expired request');const r=f.requests[c.request];if(!r.targets.includes(actor)||own(r.results,actor)||own(r.cancelled,actor)||!int(c.total,-1000,1000))fail('invalid or duplicate result');const success=c.total>=r.dc; // Evasion and other private character modifiers belong to local hero logic.
 r.results[actor]={total:c.total,success,baseDamage:success?(r.half?Math.floor(r.amount/2):0):r.amount,conditions:success?[]:[...r.conds],followText:success?'':r.fx};r.resultIntents[actor]=c.intentId;break;}
 case 'save_applied':{if(!id(c.request)||!own(f.requests,c.request))fail('unknown request');const r=f.requests[c.request];if(!own(r.results,actor)||r.resultIntents[actor]!==c.resultIntent)fail('result receipt required');r.applied[actor]=true;break;}
 case 'save_cancel':{sl();if(!id(c.request)||!own(f.requests,c.request)||!str(c.reason,400))fail('invalid cancellation');const r=f.requests[c.request];if(!r.targets.includes(c.player)||own(r.results,c.player)||own(r.cancelled,c.player))fail('cannot cancel resolved save');r.cancelled[c.player]=c.reason;break;}
 default:fail('unsupported table action');
 }
}
const kinds=new Set(['npc_register_batch','npc_condition_batch','companion_join','save_request','save_result','save_applied','save_cancel']);
module.exports={init,apply,kinds};
