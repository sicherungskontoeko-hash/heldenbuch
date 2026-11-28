'use strict';
// E1 only. Authoritative initiative/effects/monster resource slice. No I/O or RNG.
// Player status is a projection, never writes the private hero. The SL adapter must
// authenticate that projection and supply dice/results and trusted bestiary metadata.
const own=Object.hasOwn, fail=m=>{throw new Error(m)},int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(x)&&!own(Object.prototype,x)&&x!=='prototype';
const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const coll=new Intl.Collator('de');
const cmp=(a,b)=>b.v-a.v||b.dex-a.dex||coll.compare(a.name,b.name)||(a.key<b.key?-1:a.key>b.key?1:0);
const conditions=new Set(['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious']);
const abs=new Set(['str','dex','con','int','wis','cha']);
const sl=(actor,leader)=>{if(actor!==leader)fail('SL required');};
function init(f){f.initiative={players:{},current:null,anchor:null,started:false};f.reminders={};f.reminderSeq=0;f.usedEffects={};}
function entry(f,key){if(typeof key!=='string'||!id(key.slice(2)))return null;const k=key.slice(2);if(key.startsWith('n:')&&own(f.npcs,k))return f.npcs[k];if(key.startsWith('p:')&&own(f.initiative.players,k))return f.initiative.players[k];return null;}
function order(f){return [...Object.entries(f.initiative.players).filter(([,p])=>!p.away).map(([id,p])=>({...p,key:'p:'+id,skip:p.dead})),...Object.entries(f.npcs).filter(([,n])=>!n.reserve&&int(n.v,-1000,1000)).map(([id,n])=>({...n,key:'n:'+id,name:n.name||id,dex:n.dex||0,skip:n.max>0&&n.hp<=0}))].sort(cmp);}
function preview(f,begin=false){const i=f.initiative,o=order(f);if(begin){if(i.started)fail('already started');const x=o.find(x=>!x.skip);if(!x)fail('no eligible turn');return {entry:x,round:1};}if(!i.started)fail('turn not started');let idx=o.findIndex(x=>x.key===i.current),round=f.round;if(idx<0&&i.anchor){idx=-1;for(let j=0;j<o.length;j++)if(cmp(o[j],i.anchor)<=0)idx=j;}for(let t=0;t<o.length;t++){if(++idx>=o.length){idx=0;round++;}if(!o[idx].skip)return {entry:o[idx],round};}fail('no eligible turn');}
function clean(f){for(const [k,r] of Object.entries(f.reminders||{})){const e=f.effects[r.effect];if(!e||e.tgt!==r.tgt)delete f.reminders[k];}}
function pruneRemoved(f,key){for(const [k,e] of Object.entries(f.effects))if(e.src===key||e.tgt===key)delete f.effects[k];require('./aplus-npc.cjs').pruneEffects(f);clean(f);}
function effectOwner(e,actor,leader){if(actor!==leader&&e.src!=='p:'+actor)fail('effect owner required');}
function endpoint(f,key){if(key!==''&&!entry(f,key))fail('unknown participant');return key;}
function effectValue(f,c,actor,leader){const src=endpoint(f,c.src??''),tgt=endpoint(f,c.tgt??'');effectOwner({src},actor,leader);
 if(!id(c.effect)||!str(c.name,200)||!(c.left===null||int(c.left,1,100000))||!['start','end'].includes(c.at)||!['src','tgt'].includes(c.tick)||typeof c.conc!=='boolean'||(c.left!==null&&!(src||tgt))||(c.conc&&!src))fail('invalid effect');
 if(c.tick==='tgt'&&c.left!==null&&!tgt)fail('missing duration target');
 if(c.note!==undefined&&(typeof c.note!=='string'||c.note.length>2000))fail('invalid effect note');
 if(c.spell!==undefined&&(typeof c.spell!=='string'||c.spell.length>81))fail('invalid spell');
 if(c.conds!==undefined&&(!Array.isArray(c.conds)||c.conds.some(k=>!conditions.has(k))||new Set(c.conds).size!==c.conds.length))fail('invalid conditions');
 if(c.save!=null&&(!tgt||!abs.has(c.save.ab)||!int(c.save.dc,1,100)||!['start','end'].includes(c.save.when)))fail('invalid save');
 if(c.parent!==undefined){const root=f.effects[c.parent];if(!id(c.parent)||!own(f.effects,c.parent)||root.parent)fail('unknown root');effectOwner(root,actor,leader);}
 const e={name:c.name,src,tgt,target:tgt.startsWith('n:')?tgt.slice(2):null,left:c.left,at:c.at,tick:c.tick,conc:c.conc,spell:c.spell||'',conds:c.conds||[],save:c.save==null?null:{ab:c.save.ab,dc:c.save.dc,when:c.save.when},...(c.parent?{parent:c.parent}:{}),...(c.note!==undefined?{note:c.note}:{})};
 if(/^hxblight-w(4|6|8|10)$/.test(e.spell)||e.spell.startsWith('hxb-'))fail('Befall requires typed domain action');
 return e;
}
function effectsTick(f,oldKey,newKey){for(const [k,e] of Object.entries(f.effects)){
  // Prior NPC slice lacks source data. A legacy NPC-only mark ticks on its target.
  const tgt=e.tgt??(e.target?'n:'+e.target:''),owner=e.tick==='tgt'?tgt:(e.src||tgt);
  if(e.left!=null&&owner&&((e.at==='end'&&owner===oldKey)||(e.at!=='end'&&owner===newKey)))e.left--;
  if(e.left!=null&&e.left<=0){delete f.effects[k];continue;}
  if(e.save&&tgt&&!Object.values(f.reminders).some(r=>r.effect===k&&r.tgt===tgt)&&((e.save.when==='start'&&tgt===newKey)||(e.save.when!=='start'&&tgt===oldKey)))f.reminders['r'+ ++f.reminderSeq]={effect:k,tgt,ab:e.save.ab,dc:e.save.dc,name:e.name};
 }require('./aplus-npc.cjs').pruneEffects(f);clean(f);}
function monster(f,target){if(!id(target)||!own(f.npcs,target))fail('unknown NPC');const n=f.npcs[target];if(n.reserve||!(n.hp>0)||!n.monster)fail('inactive or unknown monster');return n;}
function ability(n,name){const a=n.monster.abilities.find(x=>x.name===name);if(!a)fail('unknown ability');return a;}
function recharge(a,die){if(!int(die,1,6)||!a.used)fail('invalid recharge roll');a.roll=die;a.used=die<a.min;}
function turnStart(f,key,rolls){if(!Array.isArray(rolls))fail('missing recharge dice');let n=key.startsWith('n:')?entry(f,key):null;if(n){n.atkN=0;}const needed=n?.monster&&n.hp>0?n.monster.abilities.filter(x=>x.used):[];if(rolls.length!==needed.length||new Set(rolls.map(x=>x?.name)).size!==rolls.length||rolls.some(r=>!needed.some(a=>a.name===r.name)||!int(r.die,1,6)))fail('incorrect recharge dice');for(const r of rolls)recharge(ability(n,r.name),r.die);if(n?.monster&&n.hp>0)n.laU=0;}
function apply(f,c,actor,leader){if(!f.initiative)fail('initiative model not active');const i=f.initiative;
 switch(c.kind){
 case 'player_projection':{if(!id(c.player)||actor!==leader&&actor!==c.player||!str(c.name,200)||!int(c.v,-1000,1000)||!int(c.dex,-100,100)||typeof c.away!=='boolean'||typeof c.dead!=='boolean'||c.hero!==undefined&&!id(c.hero))fail('invalid player projection');if(!own(i.players,c.player)&&Object.keys(i.players).length>=100)fail('player capacity');i.players[c.player]={name:c.name,v:c.v,dex:c.dex,away:c.away,dead:c.dead,...(c.hero?{hero:c.hero}:{})};break;}
 case 'turn_begin':case 'turn_advance':{sl(actor,leader);if(c.expectedTurn!==f.turnToken||!id(c.turnToken)||own(f.usedTurns,c.turnToken))fail('stale or invalid turn');const begin=c.kind==='turn_begin',p=preview(f,begin);if(!begin){effectsTick(f,i.current,p.entry.key);require('./aplus-blight.cjs').advance(f,p.entry.key,c.turnToken);turnStart(f,p.entry.key,c.rolls);}else if(!Array.isArray(c.rolls)||c.rolls.length)fail('unexpected initial recharge dice');i.started=true;i.current=p.entry.key;i.anchor={key:p.entry.key,v:p.entry.v,dex:p.entry.dex,name:p.entry.name};f.round=p.round;f.decider=p.entry.key.startsWith('p:')?p.entry.key.slice(2):leader;f.turnToken=c.turnToken;f.usedTurns[c.turnToken]=true;break;}
 case 'table_effect_add':{const e=effectValue(f,c,actor,leader);if(own(f.usedEffects,c.effect)||own(f.effects,c.effect)||Object.keys(f.effects).length>=300)fail('effect capacity or duplicate');f.effects[c.effect]=e;f.usedEffects[c.effect]=true;break;}
 case 'table_effect_edit':{if(!id(c.effect)||!own(f.effects,c.effect))fail('unknown effect');const e=f.effects[c.effect];effectOwner(e,actor,leader);if(!own(e,'src'))fail('unsupported legacy effect edit');if(c.left===0){delete f.effects[c.effect];break;}const v=effectValue(f,{...e,effect:c.effect,tgt:c.tgt,left:c.left},actor,leader);f.effects[c.effect]=v;break;}
 case 'table_effect_remove':{if(!id(c.effect)||!own(f.effects,c.effect))fail('unknown effect');effectOwner(f.effects[c.effect],actor,leader);delete f.effects[c.effect];break;}
 case 'concentration_end':{if(!id(c.effect)||!own(f.effects,c.effect))fail('unknown effect');const e=f.effects[c.effect];if(!e.conc)fail('not concentration');effectOwner(e,actor,leader);delete f.effects[c.effect];break;}
 case 'reminder_resolve':{if(!id(c.reminder)||!own(f.reminders,c.reminder)||typeof c.success!=='boolean')fail('unknown or invalid reminder');const r=f.reminders[c.reminder];if(actor!==leader&&r.tgt!=='p:'+actor)fail('target owner required');const ef=f.effects[r.effect];delete f.reminders[c.reminder];if(c.success)delete f.effects[r.effect];else if(ef?.spell==='weird-frightened'&&r.tgt.startsWith('n:')){(f.followUps??={})[c.reminder]={target:r.tgt.slice(2),source:ef.src,status:'pending'};}break;}
 case 'weird_follow':{sl(actor,leader);const p=id(c.reminder)&&own(f.followUps||{},c.reminder)?f.followUps[c.reminder]:null;if(!p||p.status!=='pending'||typeof c.apply!=='boolean')fail('invalid follow-up reference');if(c.apply){const n=f.npcs[p.target];if(!n||n.reserve||n.compOwner||!int(n.hp,1,n.max)||!Array.isArray(c.rolls)||c.rolls.length!==5||c.rolls.some(d=>!int(d,1,10)))fail('invalid Grauen follow-up');const total=c.rolls.reduce((a,b)=>a+b,0);if(!int(c.amount,0,total*2))fail('invalid confirmed follow-up damage');require('./aplus-blight.cjs').hp(f,{target:p.target,mode:'damage',amount:c.amount},true,p.source.startsWith('p:')?p.source.slice(2):leader,c.intentId);p.roll=total;p.amount=c.amount;}else if(c.rolls!==undefined||c.amount!==undefined)fail('unexpected declined damage');p.status=c.apply?'applied':'declined';break;}
 case 'monster_configure':{sl(actor,leader);if(!id(c.target)||!own(f.npcs,c.target)||!Array.isArray(c.abilities)||c.abilities.length>100||new Set(c.abilities.map(x=>x?.name)).size!==c.abilities.length||c.abilities.some(a=>!str(a.name,200)||!int(a.min,1,6))||!int(c.la,0,100)||!int(c.lr,0,100))fail('invalid monster definition');const n=f.npcs[c.target];if(n.monster)fail('already configured');n.monster={abilities:c.abilities.map(a=>({name:a.name,min:a.min,used:false})),la:c.la,lr:c.lr};n.laU=0;n.lrU=0;n.atkN=0;break;}
 case 'monster_use':{sl(actor,leader);const n=monster(f,c.target),a=ability(n,c.ability);if(a.used)fail('ability already used');a.used=true;delete a.roll;break;}
 case 'monster_recharge':{sl(actor,leader);const n=monster(f,c.target),a=ability(n,c.ability);if(a.roll!==undefined&&c.confirmed!==true)fail('another valid recharge trigger required');recharge(a,c.die);break;}
 case 'legendary_adjust':{sl(actor,leader);const n=monster(f,c.target);if(!['la','lr'].includes(c.resource)||![1,-1].includes(c.delta))fail('invalid resource change');const k=c.resource+'U',v=n[k]+c.delta;if(!int(v,0,n.monster[c.resource]))fail('resource limit');n[k]=v;break;}
 case 'monster_attack_count':{sl(actor,leader);const n=monster(f,c.target);if(i.current!=='n:'+c.target||c.expectedTurn!==f.turnToken)fail('not current turn');if(!int(n.atkN+1,1,1000000))fail('attack counter limit');n.atkN++;break;}
 default:fail('unsupported turn action');
 }require('./aplus-npc.cjs').pruneEffects(f);clean(f);
}
const kinds=new Set(['player_projection','turn_begin','turn_advance','table_effect_add','table_effect_edit','table_effect_remove','concentration_end','reminder_resolve','weird_follow','monster_configure','monster_use','monster_recharge','legendary_adjust','monster_attack_count']);
module.exports={init,apply,kinds,order,preview,clean,pruneRemoved};
