'use strict';
// Isolated fixture only: one SL, one ordinary NPC, no player or private writes.
// All semantic actions use the confirmed displayed revision, checked IN E2.
const fail=m=>{throw Error(m)};
function bind({store,room,actor,writer,book,nextId}){
 return async (view,action,amount)=>{
  if(view?.room!==room||view.leader!==actor||!Number.isSafeInteger(view.seq)||!Number.isSafeInteger(view.epoch))fail('invalid displayed scope');
  const f=view.fight;let kind,fields;
  if(action==='fightStart'){
   if(f)fail('fight already open');kind='start';fields={fight:nextId(),initiative:true,decider:actor,turnToken:nextId(),context:{book},entries:[{target:'fixture_npc',hp:10,max:10,fields:{name:'Testgegner',v:10,dex:0,ac:12}}]};
  }else{
   if(!f?.initiative||f.context?.book!==book)fail('invalid fixture fight');
   if(action==='fightGo'){if(f.initiative.started)fail('fight already started');kind='turn_begin';fields={expectedTurn:f.turnToken,turnToken:nextId(),rolls:[],book};}
   else if(action==='fightEnd'){kind='end';fields={book};}
   else if(action==='npcDamage'||action==='npcHeal'){
    if(!Number.isSafeInteger(amount)||amount<1||amount>1e6)fail('invalid HP amount');kind='npc_hp';fields={target:'fixture_npc',mode:action==='npcDamage'?'damage':'heal',amount};
   }else fail('unsupported fixture action');
   fields.fight=f.id;
  }
  return store.commit(room,writer,actor,{intentId:nextId(),room,actor,epoch:view.epoch,basisSeq:view.seq,kind,...fields},{expectedSeq:view.seq});
 };
}
module.exports={bind};
