'use strict';
// Candidate application boundary for confirmed combat views. No legacy writes,
// no network authentication here. Caller must obtain actor from trusted session.
const T=require('./aplus-turn.cjs');
const fail=m=>{throw Error(m)},int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(v)&&!Object.hasOwn(Object.prototype,v)&&v!=='prototype';
function scope(view,room){if(view?.room!==room||!id(view.leader)||!int(view.seq,0,Number.MAX_SAFE_INTEGER)||!int(view.epoch,1,Number.MAX_SAFE_INTEGER)||!view.fight?.initiative)fail('invalid confirmed combat scope');return view.fight;}
function die(roll,sides){const n=roll(sides);if(!int(n,1,sides))fail('invalid dice source');return n;}
function projection(f,actor,p){if(!p||!id(actor)||p.init?.cid!==f.id||typeof p.char!=='string'||!p.char.trim()||p.char.length>200||!int(p.dex??0,-100,100)||typeof p.dead!=='boolean'||p.init.away!==undefined&&typeof p.init.away!=='boolean')fail('invalid participant projection');const away=p.init.away===true;if(!away&&!int(p.init.v,-1000,1000))fail('invalid initiative');return {player:actor,name:p.char,v:away?0:p.init.v,dex:p.dex??0,away,dead:p.dead,...(p.hero!==undefined?{hero:p.hero}:{})};}
// Intent to end own turn is a request, NOT an authority command or private reset.
// This is not yet the authenticated network handler: caller supplies verified actor.
function turnRequest(view,actor){const f=scope(view,view?.room);if(!id(actor)||!f.initiative.started||f.initiative.current!=='p:'+actor||!f.initiative.players[actor]||f.initiative.players[actor].away||f.initiative.players[actor].dead)fail('not current active player');return {room:view.room,epoch:view.epoch,seq:view.seq,fight:f.id,turn:f.turnToken,actor};}
function bind({store,room,leader,writer,nextId,roll}){
 if(![room,leader,writer].every(id)||typeof nextId!=='function'||typeof roll!=='function')fail('invalid adapter configuration');
 return async (view,authenticatedActor,action,input={})=>{
  let f=scope(view,room);if(view.leader!==leader||!id(authenticatedActor))fail('invalid authority scope');let actor=authenticatedActor,kind,fields;
  // Reject a known stale view before consuming dice; E2 repeats the CAS inside the write.
  const current=await store.room(room);if(current?.writer!==writer||current.frozen||current.state.leader!==leader||current.state.epoch!==view.epoch||current.state.seq!==view.seq||current.state.fight?.id!==f.id)fail('stale confirmed revision');
  f=scope(current.state,room);view=current.state;
  if(action==='initSet'||action==='initRoll'||action==='initAway'){
   const p=input.participant;if((action==='initAway')!==(p?.init?.away===true))fail('initiative action mismatch');kind='player_projection';fields=projection(f,actor,p);
  }else if(action==='turnEnd'){
   if(actor!==leader)fail('SL commit required');if(input.request!==undefined){if(input.requestActor!==input.request.actor)fail('unverified player turn request');const wanted=turnRequest(view,input.requestActor);for(const k of Object.keys(wanted))if(input.request[k]!==wanted[k])fail('stale player turn request');}
   const next=T.preview(f,false).entry;const rolls=(next.key.startsWith('n:')?f.npcs[next.key.slice(2)]?.monster?.abilities||[]:[]).filter(a=>a.used).map(a=>({name:a.name,die:die(roll,6)}));kind='turn_advance';fields={expectedTurn:f.turnToken,turnToken:nextId(),rolls};
  }else if(action==='fightReset'){
   if(actor!==leader||!f.initiative.started)fail('SL and started encounter required');const groups=new Map();const rolls=Object.entries(f.npcs).filter(([,n])=>!(n.max>0&&n.hp<=0)).map(([target,n])=>{let d;if(n.grp){if(!groups.has(n.grp))groups.set(n.grp,die(roll,20));d=groups.get(n.grp);}else d=die(roll,20);return {target,die:d};});kind='fight_reset';fields={newFight:nextId(),turnToken:nextId(),rolls};
  }else fail('unsupported combat action');
  return store.commit(room,writer,actor,{intentId:nextId(),room,actor,epoch:view.epoch,basisSeq:view.seq,kind,fight:f.id,...fields},{expectedSeq:view.seq});
 };
}
module.exports={bind,turnRequest};
