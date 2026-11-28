'use strict';
// First isolated UI integration slice. No legacy writer, network or hero edits.
// The caller passes the confirmed view scope, not a mutable snapshot or HP diff.
const fail=m=>{throw Error(m)};
function bind({store,room,actor,writer,nextId}){
 return async ({room:shownRoom,fight,epoch,basisSeq,target,mode,amount})=>{
  if(shownRoom!==room||!['dmg','heal'].includes(mode)||!Number.isSafeInteger(amount)||amount<1||amount>1e6)fail('invalid HP action');
  const r=await store.room(room);
  if(!r||r.writer!==writer||r.frozen||r.state.leader!==actor||r.state.epoch!==epoch||r.state.fight?.id!==fight||!Number.isSafeInteger(basisSeq)||basisSeq<0||basisSeq>r.state.seq)fail('stale or unauthorized HP action');
  const n=r.state.fight.npcs[target];
  if(!Object.hasOwn(r.state.fight.npcs,target)||n.compOwner||!Number.isSafeInteger(n.hp)||!Number.isSafeInteger(n.max))fail('unsupported HP target');
  // A test-only room has no private hero, effects or turns. Never route a
  // live fight through this slice; those actions require their own adapters.
  if(r.state.fight.initiative||Object.keys(r.state.fight.effects).length)fail('not an isolated HP fixture');
  const c={intentId:nextId(),room,epoch,basisSeq,actor,kind:'npc_hp',fight,target,mode:mode==='dmg'?'damage':'heal',amount};
  return store.commit(room,writer,actor,c);
 };
}
module.exports={bind};
