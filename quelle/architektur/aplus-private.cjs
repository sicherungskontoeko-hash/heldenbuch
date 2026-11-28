'use strict';
// Isolated E1 boundary model, NOT a replacement for the existing private hero.
// Adapter duties: derive resource costs from the real local character/action,
// commit hero mutation + outbox atomically, authenticate authoritative snapshots,
// and bind local undo to resource revisions. No private resource value is sent.
const {signature}=require('./aplus-kernel.cjs');
const own=Object.hasOwn,fail=m=>{throw new Error(m)},copy=structuredClone;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x)&&!own(Object.prototype,x)&&x!=='prototype';
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
function initial({actor,hero,room,leader,epoch,resources}){
 if(![actor,hero,room,leader].every(id)||!int(epoch,1,Number.MAX_SAFE_INTEGER)||!resources||typeof resources!=='object'||Array.isArray(resources))fail('invalid private scope');
 for(const [k,v] of Object.entries(resources))if(!id(k)||!v||!int(v.max,0,1e6)||!int(v.available,0,v.max)||!int(v.revision,0,Number.MAX_SAFE_INTEGER))fail('invalid resource');
 return {actor,hero,room,leader,epoch,resources:copy(resources),entries:{}};
}
// Control acknowledgements (event_open/confirm/commit/cancel, save_applied)
// are not final receipts for a player's resource-bearing action.
const actionKinds=new Set(['npc_hp','npc_hp_batch','table_effect_add','table_effect_remove','concentration_end','blight_mark','blight_spread','blight_heal_block','blight_death_spread']);
function stage(s,input){return stageInternal(s,input,null);}
function stageInternal(s,{hero,intent,costs},member){
 if(hero!==s.hero||!intent||intent.actor!==s.actor||intent.room!==s.room||intent.epoch!==s.epoch||!id(intent.intentId)||!id(intent.fight)||!(member?intent.kind==='event_confirm':actionKinds.has(intent.kind))||!int(intent.basisSeq,0,Number.MAX_SAFE_INTEGER-1)||!Array.isArray(costs)||costs.length>100)fail('invalid local action scope');
 // One entry per counter; the adapter supplies the actual validated spend list.
 const seen=new Set();for(const c of costs){if(!c||!id(c.resource)||seen.has(c.resource)||!own(s.resources,c.resource)||!int(c.amount,1,1e6))fail('invalid resource cost');seen.add(c.resource);}
 const ordered=[...costs].sort((a,b)=>a.resource<b.resource?-1:a.resource>b.resource?1:0).map(({resource,amount})=>({resource,amount}));
 const key=intent.intentId,sig=signature(intent),costSignature=signature(ordered);if(sig.length>128000)fail('intent too large');
 if(own(s.entries,key)){const e=s.entries[key];if(e.signature!==sig||e.costSignature!==costSignature||signature(e.member||null)!==signature(member))fail('local intent collision');return s;}
 const next=copy(s),debits=[];for(const c of ordered){const r=next.resources[c.resource];if(r.available<c.amount||r.revision===Number.MAX_SAFE_INTEGER)fail('resource exhausted');r.available-=c.amount;r.revision++;debits.push({...c,revision:r.revision,max:r.max,after:r.available});}
 next.entries[key]={intent:copy(intent),signature:sig,costSignature,debits,status:'pending',...(member?{member:copy(member)}:{})};return next;
}
// Receipts are taken only from a verified authoritative snapshot. A missing
// receipt is not rejection and cannot trigger compensation. Same-epoch only;
// transfer of unsettled receipts across epochs belongs to E4.
function settle(s,key,snapshot){
 if(!id(key)||!own(s.entries,key)||!snapshot||snapshot.room!==s.room||snapshot.leader!==s.leader||snapshot.epoch!==s.epoch||!int(snapshot.seq,0,Number.MAX_SAFE_INTEGER)||!snapshot.receipts||typeof snapshot.receipts!=='object')fail('invalid receipt scope');
 const e=s.entries[key];if(e.member)return settleMember(s,key,snapshot);if(!own(snapshot.receipts,key))return s;
 const r=snapshot.receipts[key];if(!r||r.signature!==e.signature||!int(r.seq,1,snapshot.seq)||typeof r.ok!=='boolean'||r.ok&&r.seq<=e.intent.basisSeq||(r.ok?r.error!==null:typeof r.error!=='string'||!r.error))fail('invalid receipt');
 const status=r.ok?'accepted':'rejected';
 if(e.status!=='pending'){if(e.receiptSeq!==r.seq||e.outcome!==status||e.error!==r.error)fail('conflicting terminal receipt');return s;}
 const next=copy(s);Object.assign(next.entries[key],{status,outcome:status,receiptSeq:r.seq,error:r.error});return next;
}
// A resource-bearing member must be staged against the authenticated manifest,
// not against a free-form effect. One local debit per fight/event/member.
function stageMember(s,{hero,intent,costs,snapshot,action}){
 if(!snapshot||snapshot.room!==s.room||snapshot.leader!==s.leader||snapshot.epoch!==s.epoch||!int(snapshot.seq,0,Number.MAX_SAFE_INTEGER)||!intent||intent.kind!=='event_confirm'||!id(intent.ereignisId)||!id(intent.memberId)||intent.basisSeq!==snapshot.seq||own(intent,'action')||own(intent,'members'))fail('invalid event snapshot');
 const f=snapshot.fight,p=f?.pendingEvent;
 const m=p?.members.find(x=>x.memberId===intent.memberId);
 if(!m||f.id!==intent.fight||p.id!==intent.ereignisId||p.turn!==intent.turnToken||m.actor!==s.actor||m.hero!==s.hero||signature(m.action)!==signature(action)||!actionKinds.has(action.kind))fail('invalid event member');
 const member={event:p.id,member:m.memberId,turn:p.turn,actionSignature:signature(m.action)};
 for(const [key,e] of Object.entries(s.entries))if(key!==intent.intentId&&e.intent.fight===f.id&&e.member?.event===member.event&&e.member.member===member.member)fail('event member already staged');
 if(own(p.confirmed,m.memberId)&&!own(s.entries,intent.intentId))fail('event member already confirmed');
 return stageInternal(s,{hero,intent,costs},member);
}
function settleMember(s,key,snapshot){
 const e=s.entries[key],m=e.member,byFight=snapshot.eventOutcomes?.[e.intent.fight],out=byFight?.[m.event];
 if(!out)return s; // control receipt alone is never final
 const r=out.members?.[m.member];
 if(!r||r.actor!==s.actor||r.hero!==s.hero||r.actionSignature!==m.actionSignature||out.turnToken!==m.turn||!int(out.seq,1,snapshot.seq)||out.seq<=e.intent.basisSeq||typeof out.ok!=='boolean'||(out.ok?out.error!==null:typeof out.error!=='string'||!out.error))fail('invalid member outcome');
 const accepted=out.ok&&r.confirmation===key;
 if(accepted){const control=snapshot.receipts[key];if(!control||!control.ok||control.signature!==e.signature||!int(control.seq,e.intent.basisSeq+1,out.seq-1))fail('missing member confirmation receipt');}
 const status=accepted?'accepted':'rejected',error=accepted?null:out.ok?'member confirmed by another intent':out.error;
 if(e.status!=='pending'){if(e.receiptSeq!==out.seq||e.outcome!==status||e.error!==error)fail('conflicting terminal receipt');return s;}
 const next=copy(s);Object.assign(next.entries[key],{status,outcome:status,receiptSeq:out.seq,error});return next;
}
function undo(s,key,confirmed){
 if(!id(key)||!own(s.entries,key)||confirmed!==true)fail('explicit undo required');const e=s.entries[key];if(e.status==='undone')return s;if(e.status!=='rejected')fail('only rejected actions may be undone');
 // Conservative compensation: never restore a stale whole-character snapshot,
 // nor blindly refund after a rest, a subsequent spend or another edit.
 for(const d of e.debits){const r=s.resources[d.resource];if(!r||r.revision!==d.revision||r.max!==d.max||r.available!==d.after||r.revision===Number.MAX_SAFE_INTEGER||r.available+d.amount>r.max)fail('resource changed: manual reconciliation required');}
 const next=copy(s);for(const d of e.debits){const r=next.resources[d.resource];r.available+=d.amount;r.revision++;}next.entries[key].status='undone';return next;
}
const disabled=new Set(['incapacitated','paralyzed','stunned','unconscious','petrified']);
// The old app passes this amount to the private hit prompt, where resistance,
// vulnerability, reactions etc. are confirmed. Do not apply HP here.
function saveProposal(request,result,profile){
 if(!request||!result||!profile||!['str','dex','con','int','wis','cha'].includes(request.ab)||!int(request.dc,1,30)||!int(request.amount,0,1e6)||typeof request.half!=='boolean'||!int(result.total,-1000,1000)||result.success!==(result.total>=request.dc)||!int(profile.rog,0,20)||!int(profile.mon,0,20)||!Array.isArray(profile.conditions)||profile.conditions.some(x=>typeof x!=='string'))fail('invalid local save input');
 const normal=result.success?(request.half?Math.floor(request.amount/2):0):request.amount;
 if(result.baseDamage!==normal)fail('inconsistent confirmed save damage');
 const evasion=request.ab==='dex'&&request.half&&(profile.rog>=7||profile.mon>=7)&&!profile.conditions.some(k=>disabled.has(k));
 return {amount:evasion?(result.success?0:Math.floor(request.amount/2)):normal,evasion,conditions:result.success?[]:[...(result.conditions||[])],followText:result.success?'':result.followText||''};
}
// Build a private candidate for the legacy hit dialog; no shared HP write.
// A real adapter must atomically commit HP, reactions, rider and local receipt
// before sending hit_applied; this function does not claim to implement them.
function hitProposal(s,snapshot,attack,multiplier){
 if(!snapshot||snapshot.room!==s.room||snapshot.leader!==s.leader||snapshot.epoch!==s.epoch||!id(attack)||![0,.5,1].includes(multiplier))fail('invalid hit proposal');
 const f=snapshot.fight,r=f&&snapshot.attackRecords?.[f.id]?.[attack];
 if(!r||r.kind!=='hit'||r.to!==s.actor||r.hero!==s.hero||r.ack||!int(r.amount,0,1e6)||typeof r.crit!=='boolean')fail('unknown or resolved hit');
 return {fight:f.id,attack,hero:s.hero,hitIntent:r.intent,amount:Math.floor(r.amount*multiplier),crit:r.crit,by:r.by,dtype:r.dtype,rider:multiplier===0?null:copy(r.rider),outcome:multiplier===0?'declined':'applied'};
}
module.exports={initial,stage,stageMember,settle,undo,saveProposal,hitProposal};
