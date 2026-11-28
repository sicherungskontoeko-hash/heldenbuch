'use strict';
// E1 candidate only. Pure reducer; no I/O, clock, RNG, UI, MQTT or storage.
// An adapter must authenticate actor/epoch, serialize commits and persist receipts.
const npcDomain=require('./aplus-npc.cjs');
const turnDomain=require('./aplus-turn.cjs');
const blight=require('./aplus-blight.cjs');
const tableDomain=require('./aplus-table.cjs');
const area=require('./aplus-area.cjs');
const structure=require('./aplus-structure.cjs');
const own=(o,k)=>Object.hasOwn(o,k);
const id=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(k)&&!['__proto__','prototype','constructor'].includes(k)&&!own(Object.prototype,k);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const err=message=>{throw new Error(message)};
const copy=x=>structuredClone(x);
function canonical(x,depth=0){
  if(depth>16)err('payload too deep');
  if(x===null||typeof x==='boolean'||typeof x==='string'||(typeof x==='number'&&Number.isFinite(x)))return x;
  if(Array.isArray(x)){if(x.length>1000)err('payload array too large');return x.map(v=>canonical(v,depth+1));}
  if(x&&typeof x==='object'&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null)){
    const keys=Object.keys(x).sort();if(keys.length>1000||keys.some(k=>!id(k)))err('invalid payload keys');
    return Object.fromEntries(keys.map(k=>[k,canonical(x[k],depth+1)]));
  }err('invalid JSON value');
}
const sig=x=>JSON.stringify(canonical(x));
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const get=(o,k)=>id(k)&&own(o,k)?o[k]:err('unknown target');
const add=(o,k,v,limit)=>{if(!id(k)||own(o,k))err('invalid or duplicate ID');if(Object.keys(o).length>=limit)err('capacity reached');o[k]=v;};
function initial({room,leader,epoch=1}){
  if(!id(room)||!id(leader)||!int(epoch,1,Number.MAX_SAFE_INTEGER))err('invalid authority');
  return {format:1,room,leader,epoch,seq:0,fight:null,closed:{},books:{},receipts:{},eventOutcomes:{},attackRecords:{}};
}
function envelope(s,c){
  if(!c||!id(c.intentId)||!id(c.actor)||!id(c.room)||!int(c.epoch,1,Number.MAX_SAFE_INTEGER)||!int(c.basisSeq,0,Number.MAX_SAFE_INTEGER)||!id(c.kind))err('invalid envelope');
  const signature=sig(c);if(signature.length>128000)err('payload too large');
  if(c.room!==s.room||c.epoch!==s.epoch)err('wrong room or epoch');
  return signature;
}
function appendNote(s,book,key,value,metadata={}){if(!id(book)||!id(key)||!text(value,400))err('invalid note');if(!own(s.books,book))s.books[book]={};add(s.books[book],key,{text:value,...metadata},10000);}
// Pure confirmed-result record: no UI click, timer or wall clock drives the log.
// The later commit adapter stores this candidate with state and receipt together.
function combatNote(s,f,c,begin){
 const book=f.context?.book||c.book;if(!book){if(begin)return;err('fight book required');}
 if(c.book!==undefined&&book!==c.book)err('wrong fight book');
 const foes=Object.values(f.npcs).filter(n=>!n.reserve&&!n.ally);
 let value;
 if(begin){const players=Object.values(f.initiative.players).filter(p=>!p.away).map(p=>p.name);const counts=new Map();for(const n of foes){const name=n.name.replace(/\s+\d+$/,'');counts.set(name,(counts.get(name)||0)+1);}const labels=[...counts].map(([name,n])=>(n>1?n+'× ':'')+name);value='Kampf beginnt'+(players.length?': '+players.join(', '):'')+(labels.length?' gegen '+labels.join(', '):'');}
 else {const known=foes.filter(n=>n.max>0),down=known.filter(n=>n.hp<=0).length,pcs=Object.values(f.initiative.players).filter(p=>p.dead).map(p=>p.name);value='Kampf vorbei nach '+f.round+(f.round===1?' Runde':' Runden')+(known.length?': '+down+' von '+known.length+' Gegnern besiegt':'')+(pcs.length?'; am Boden/tot: '+pcs.join(', '):'');}
 appendNote(s,book,c.intentId,value.slice(0,400),{kind:begin?'kampf':'kende',fight:f.id});
}
const effectKinds=new Set(['hp_delta','effect_add','effect_remove','recharge_use']);
function applyEffect(f,e,actor,leader,ref){
  if(f.initiative){
    if(e?.kind==='npc_hp'&&e.mode!=='set'){blight.hp(f,e,actor===leader,actor,ref);return;}
    if(['table_effect_add','table_effect_remove','concentration_end','monster_use','legendary_adjust'].includes(e?.kind)){turnDomain.apply(f,e,actor,leader);return;}
    if(e?.kind==='area_resolve'){area.resolve(f,{...e,intentId:ref},actor,leader);return;}
    if(e?.kind==='area_conditions'){area.conditions(f,e,actor,leader);return;}
    err('use typed event action');
  }
  if(!e||!effectKinds.has(e.kind))err('unsupported effect');
  switch(e.kind){
    case 'hp_delta':{const n=get(f.npcs,e.target);if(!int(e.amount,-1000000,1000000))err('invalid HP delta');if(!int(n.max,1,1000000)||!int(n.hp,0,n.max))err('unknown HP');n.hp=Math.max(0,Math.min(n.max,n.hp+e.amount));npcDomain.pruneEffects(f);break;}
    case 'effect_add':get(f.npcs,e.target);if(!text(e.name,200))err('invalid effect');add(f.effects,e.effect,{target:e.target,name:e.name},300);break;
    case 'effect_remove':get(f.effects,e.effect);delete f.effects[e.effect];npcDomain.pruneEffects(f);break;
    case 'recharge_use':{if(actor!==leader)err('SL required');const n=get(f.npcs,e.target);if(!id(e.ability)||own(n.recharge,e.ability))err('unavailable ability');n.recharge[e.ability]=true;break;}
  }
}
// Manifest MUST originate from a single identified game event; never infer membership from arrival time.
// Incomplete collections return null. A conflicting duplicate is rejected, not silently selected.
function assembleGroup(manifest,fragments){
  if(!Array.isArray(manifest)||manifest.length<2||manifest.length>100||manifest.some(k=>!id(k))||new Set(manifest).size!==manifest.length||!Array.isArray(fragments)||fragments.length>1000)err('invalid group manifest');
  const byId=new Map();for(const e of fragments){if(!e||!manifest.includes(e.memberId))err('unexpected group member');const signature=sig(e);if(byId.has(e.memberId)&&byId.get(e.memberId).signature!==signature)err('conflicting group member');byId.set(e.memberId,{signature,e});}
  if(byId.size!==manifest.length)return null;
  return [...manifest].sort().map(k=>copy(byId.get(k).e));
}
function groupOrder(c,f,leader){
  if(!id(c.ereignisId)||!id(c.turnToken)||c.turnToken!==f.turnToken)err('stale or invalid event');
  if(own(f.events,c.ereignisId))err('event already processed');
  const members=assembleGroup(c.manifest,c.members);if(!members)err('incomplete event');
  const ids=members.map(e=>e.memberId);
  let order;
  // Explicit default, never a timeout. Semantic priority (remove, spend, damage,
  // heal, add), with ties resolved by the pre-authored manifest order, NOT random
  // IDs or arrival. The event adapter must establish that manifest at trigger time.
  // SL may confirm no selection; only the current turn holder may choose a permutation.
  if(c.orderMode==='default'){
    if(c.actor!==f.decider&&c.actor!==leader)err('order decision required');
    if(own(c,'order'))err('default may not supply an order');
    const priority=e=>e.kind==='effect_remove'?0:e.kind==='recharge_use'?1:e.kind==='hp_delta'?(e.amount<=0?2:3):e.kind==='npc_hp'?(['damage','halfDamage'].includes(e.mode)?2:3):4;
    order=[...members].sort((a,b)=>priority(a)-priority(b)||c.manifest.indexOf(a.memberId)-c.manifest.indexOf(b.memberId)).map(e=>e.memberId);
  }else if(c.orderMode==='chosen'){
    if(c.actor!==f.decider)err('order decision required');
    if(!Array.isArray(c.order)||c.order.length!==ids.length||new Set(c.order).size!==ids.length||c.order.some(k=>!ids.includes(k)))err('invalid order');order=c.order;
  }else err('order mode required');
  return order.map(k=>members.find(e=>e.memberId===k));
}
// Typed events: only the authority defines the immutable event membership and
// values. Each source confirms its own registered member; the turn holder only
// selects an order, never supplies effect data. Authentication remains an adapter duty.
const eventKinds=new Set(['event_open','event_confirm','event_commit','event_cancel']);
function priority(a){
  if(['table_effect_remove','concentration_end'].includes(a.kind))return 0;
  if(['monster_use','legendary_adjust'].includes(a.kind))return 1;
  if(a.kind==='npc_hp'&&['damage','halfDamage'].includes(a.mode))return 2;
  if(a.kind==='npc_hp'&&['heal','healFull'].includes(a.mode))return 3;
  if(a.kind==='area_resolve')return 2;
  if(a.kind==='table_effect_add'||a.kind==='area_conditions')return 4;
  err('unsupported event member');
}
// Terminal outcomes are retained outside the fight, including after reset/end.
// The authenticated adapter must eventually implement safe receipt retention.
function finishEvent(state,f,p,order,reason){
  const byFight=state.eventOutcomes[f.id]??={};
  if(own(byFight,p.id))err('event outcome already exists');
  byFight[p.id]={seq:state.seq+1,turnToken:p.turn,ok:reason===null,error:reason,order:order.map(m=>m.memberId),members:Object.fromEntries(p.members.map(m=>[m.memberId,{actor:m.actor,hero:m.hero??null,actionSignature:sig(m.action),confirmation:p.confirmations[m.memberId]||null}]))};
}
function typedEvent(state,f,c,leader){
  if(!f.initiative?.started||!id(c.ereignisId)||c.turnToken!==f.turnToken)err('stale or invalid event');
  if(c.kind==='event_open'){
    if(c.actor!==leader||f.pendingEvent||own(f.events,c.ereignisId))err('event cannot be opened');
    if(!Array.isArray(c.members)||c.members.length<2||c.members.length>100)err('invalid event manifest');
    const ids=new Set();
    for(const m of c.members){
      if(!m||!id(m.memberId)||ids.has(m.memberId)||!id(m.actor)||m.actor!==leader&&!own(f.initiative.players,m.actor)||!m.action||typeof m.action!=='object'||Array.isArray(m.action))err('invalid event member');
      // No envelope embedded in a member. The source is supplied exclusively by the manifest.
      if(['actor','intentId','memberId','room','epoch','basisSeq','fight','ereignisId'].some(k=>own(m.action,k)))err('invalid member envelope');
      priority(m.action);ids.add(m.memberId);
    }
    f.pendingEvent={id:c.ereignisId,turn:f.turnToken,decider:f.decider,members:c.members.map(m=>({memberId:m.memberId,actor:m.actor,action:copy(m.action),hero:f.initiative.players[m.actor]?.hero??null})),confirmed:{},confirmations:{}};return;
  }
  const p=f.pendingEvent;if(!p||p.id!==c.ereignisId||p.turn!==f.turnToken)err('unknown event');
  if(c.kind==='event_confirm'){
    const m=p.members.find(m=>m.memberId===c.memberId);
    if(!m||m.actor!==c.actor||own(c,'action')||own(c,'members'))err('invalid member confirmation');
    p.confirmed[m.memberId]=true;if(!own(p.confirmations,m.memberId))p.confirmations[m.memberId]=c.intentId;return;
  }
  if(c.kind==='event_cancel'){
    if(c.actor!==leader||!text(c.reason,400))err('SL cancellation reason required');
    finishEvent(state,f,p,[],c.reason);f.events[p.id]={turnToken:p.turn,cancelled:true,reason:c.reason};f.pendingEvent=null;return;
  }
  if(c.kind!=='event_commit')err('invalid event action');
  if(own(c,'members')||own(c,'manifest')||own(c,'action'))err('immutable event manifest');
  if(p.members.some(m=>!own(p.confirmed,m.memberId)))err('incomplete event');
  let order;
  if(c.orderMode==='chosen'){
    if(c.actor!==p.decider||!Array.isArray(c.order)||c.order.length!==p.members.length||new Set(c.order).size!==p.members.length||c.order.some(k=>!p.members.some(m=>m.memberId===k)))err('invalid order decision');
    order=c.order.map(k=>p.members.find(m=>m.memberId===k));
  }else if(c.orderMode==='default'){
    if(c.actor!==p.decider&&c.actor!==leader||own(c,'order'))err('invalid default decision');
    // Stable sort preserves the authoritative manifest order for equal priorities.
    order=[...p.members].sort((a,b)=>priority(a.action)-priority(b.action));
  }else err('order mode required');
  for(const m of order)applyEffect(f,m.action,m.actor,leader,c.intentId+':'+m.memberId);
  finishEvent(state,f,p,order,null);f.events[p.id]={turnToken:p.turn,order:order.map(m=>m.memberId)};f.pendingEvent=null;
}
function newFight(key,decider,token,typed){const f={id:key,round:1,decider,turnToken:token,usedTurns:{[token]:true},npcs:{},retired:{},effects:{},events:{}};if(typed){turnDomain.init(f);blight.init(f);tableDomain.init(f);}return f;}
function command(state,c){
  const signature=envelope(state,c);
  // Replays are checked before current-state validation, even after a fight ended.
  if(own(state.receipts,c.intentId)){
    const r=state.receipts[c.intentId];if(r.signature!==signature)err('intent ID collision');return {state,receipt:r};
  }
  if(state.seq>=Number.MAX_SAFE_INTEGER)err('sequence exhausted');
  let next=copy(state),error=null;
  const sl=()=>{if(c.actor!==state.leader)err('SL required');};
  const fight=()=>{if(!next.fight||next.fight.id!==c.fight)err('stale fight');return next.fight;};
  try{
    if(c.basisSeq>state.seq)err('future basis');
    if(next.fight?.pendingEvent&&!eventKinds.has(c.kind))err('event resolution pending');
    if(eventKinds.has(c.kind)){typedEvent(next,fight(),c,state.leader);}
    else
    switch(c.kind){
      case 'start':sl();if(next.fight||!id(c.fight)||own(next.closed,c.fight)||!id(c.decider)||!id(c.turnToken))err('invalid fight start');next.fight=newFight(c.fight,c.decider,c.turnToken,c.initiative===true);if(c.initiative===true)structure.setup(next.fight,c,state.leader);break;
      case 'end':{sl();const f=fight();if(f.context&&f.context.book!==c.book)err('wrong fight book');if(f.initiative)combatNote(next,f,c,false);else appendNote(next,c.book,c.intentId,'Kampf vorbei nach '+f.round+' Runde(n)');next.closed[f.id]=true;next.fight=null;break;}
      case 'npc_add':{sl();const f=fight();if(f.initiative)err('use typed NPC registration');if(!int(c.max,1,1000000)||own(f.retired,c.target))err('invalid NPC');add(f.npcs,c.target,{hp:c.max,max:c.max,recharge:{}},300);break;}
      case 'npc_remove':{sl();const f=fight();get(f.npcs,c.target);delete f.npcs[c.target];f.retired[c.target]=true;for(const k of Object.keys(f.effects))if(f.effects[k].target===c.target)delete f.effects[k];npcDomain.pruneEffects(f);if(f.initiative)turnDomain.pruneRemoved(f,'n:'+c.target);break;}
      case 'npc_register':case 'npc_edit':case 'npc_hp':case 'npc_hp_batch':case 'npc_condition':case 'npc_effect_register':{const f=fight();if(f.initiative&&c.kind==='npc_effect_register')err('use typed table effect');if(f.initiative&&c.kind==='npc_hp')blight.hp(f,c,c.actor===state.leader,c.actor,c.intentId);else if(f.initiative&&c.kind==='npc_hp_batch'){if(!Array.isArray(c.changes)||!c.changes.length||c.changes.length>300||new Set(c.changes.map(x=>x?.target)).size!==c.changes.length)err('invalid HP batch');for(const [i,x] of c.changes.entries())blight.hp(f,x,c.actor===state.leader,c.actor,c.intentId+':'+i);}else npcDomain.apply(f,c,c.actor===state.leader);break;}
      case 'hp_delta':case 'effect_add':case 'effect_remove':case 'recharge_use':applyEffect(fight(),c,c.actor,state.leader);break;
      case 'simultaneous':{const f=fight();if(f.initiative)err('use registered typed event');const ordered=groupOrder(c,f,state.leader);for(const e of ordered)applyEffect(f,e,c.actor,state.leader,c.intentId+':'+e.memberId);f.events[c.ereignisId]={order:ordered.map(e=>e.memberId),turnToken:f.turnToken};break;}
      case 'turn_next':{sl();const f=fight();if(f.initiative)err('use authoritative turn advance');if(c.expectedTurn!==f.turnToken||!id(c.turnToken)||own(f.usedTurns,c.turnToken)||!id(c.decider)||!int(c.round,f.round,f.round+1))err('stale or invalid turn');f.turnToken=c.turnToken;f.usedTurns[c.turnToken]=true;f.round=c.round;f.decider=c.decider;break;}
      case 'fight_reset':{sl();const old=fight();if(!old.initiative||!id(c.newFight)||c.newFight===old.id||own(next.closed,c.newFight)||!id(c.turnToken)||own(old.usedTurns,c.turnToken))err('invalid fight reset');const f=newFight(c.newFight,state.leader,c.turnToken,true);structure.reset(old,f,c);next.closed[old.id]=true;next.fight=f;break;}
      case 'npc_duplicate':case 'surprise_set':case 'npc_activate_reserve':structure.apply(fight(),c,c.actor,state.leader);break;
      case 'area_conditions':area.conditions(fight(),c,c.actor,state.leader);break;
      case 'area_resolve':area.resolve(fight(),c,c.actor,state.leader);break;
      case 'turn_begin':{const f=fight();turnDomain.apply(f,c,c.actor,state.leader);combatNote(next,f,c,true);break;}
      case 'hit_notify':case 'attack_miss':case 'hit_applied':tableDomain.attack(next,fight(),c,c.actor,state.leader);break;
      case 'note':sl();appendNote(next,c.book,c.intentId,c.text);break;
      case 'announcement_done':sl();if(!id(c.announcement))err('invalid announcement');appendNote(next,c.book,c.announcement,c.text);break;
      default:if(tableDomain.kinds.has(c.kind)){tableDomain.apply(fight(),c,c.actor,state.leader);break;}if(blight.kinds.has(c.kind)){blight.apply(fight(),c,c.actor,state.leader);break;}if(turnDomain.kinds.has(c.kind)){turnDomain.apply(fight(),c,c.actor,state.leader);break;}err('unknown command');
    }
    if(next.fight?.initiative){npcDomain.pruneEffects(next.fight);turnDomain.clean(next.fight);}
  }catch(e){error=e.message;next=copy(state);}
  const receipt={seq:++next.seq,ok:error===null,error,signature};next.receipts[c.intentId]=receipt;return {state:next,receipt};
}
// No implicit leadership transfer; only same-authority replicas in this stage.
function accept(current,incoming){
  if(!incoming||incoming.format!==current.format||incoming.room!==current.room||incoming.epoch!==current.epoch||incoming.leader!==current.leader||!int(incoming.seq,0,Number.MAX_SAFE_INTEGER))err('invalid replica authority');
  // Canonical compare unrestricted by envelope size (a full snapshot is much larger).
  const sort=x=>Array.isArray(x)?x.map(sort):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])])):x;
  if(incoming.seq===current.seq&&JSON.stringify(sort(incoming))!==JSON.stringify(sort(current)))err('conflicting authoritative snapshot');
  // Receipts are append-only until an explicit retention protocol exists. A
  // higher signed sequence must not erase evidence used for private settlement.
  if(incoming.seq>current.seq){
    if(!incoming.receipts||typeof incoming.receipts!=='object'||Array.isArray(incoming.receipts))err('invalid receipt history');
    for(const [key,r] of Object.entries(current.receipts))if(!own(incoming.receipts,key)||JSON.stringify(sort(incoming.receipts[key]))!==JSON.stringify(sort(r)))err('conflicting receipt history');
    return copy(incoming);
  }
  return current;
}
module.exports={initial,command,accept,assembleGroup,signature:sig};
