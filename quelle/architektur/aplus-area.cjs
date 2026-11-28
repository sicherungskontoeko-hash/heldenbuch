'use strict';
// E1 isolated resolution of a confirmed shared NPC spell result. No RNG or
// bestiary guesses. Save results, typed damage and modifiers are supplied by
// the trusted adapter (as in the existing SL confirmation dialog).
const blight=require('./aplus-blight.cjs'),turn=require('./aplus-turn.cjs');
const own=Object.hasOwn,fail=m=>{throw new Error(m)},int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(x)&&!own(Object.prototype,x)&&x!=='prototype';
const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const mods=new Set([0,.5,1,2]);
function damageParts(parts,save,half,adjustments){
 if(!Array.isArray(parts)||parts.length<1||parts.length>8||parts.some(p=>!p||!str(p.type,80)||!int(p.amount,0,1000000))||!int(parts.reduce((s,p)=>s+p.amount,0),0,1000000)||!['ok','fail'].includes(save)||typeof half!=='boolean')fail('invalid damage parts or save');
 if(!Array.isArray(adjustments)||adjustments.length!==parts.length||adjustments.some(m=>!mods.has(m)))fail('invalid damage modifiers');
 return parts.map((p,i)=>{const base=save==='ok'?(half?Math.floor(p.amount/2):0):p.amount;return {type:p.type,base,amount:Math.floor(base*adjustments[i])};});
}
const failEffects={sunbeam:{conds:['blinded'],name:'Sonnenstrahl: blind',left:1},sunburst:{conds:['blinded'],name:'Sonnenexplosion: blind',left:10,repeat:true},'black-tentacles':{conds:['restrained'],name:'Schwarze Tentakel: festgesetzt',parent:true,note:'STÄ (Athletik) als Aktion; bei Erfolg Effekt auf dem Ziel beenden.'},weird:{conds:['frightened'],name:'Grauen: verängstigt',parent:true,repeat:true,note:'Am Zugende WEI-RW; bei Misserfolg 5W10 psychischer Schaden.'}};
const abs=new Set(['str','dex','con','int','wis','cha']);
function child(f,c,t,source,leader){
 const cfg=own(failEffects,c.spell)?failEffects[c.spell]:null;
 if(!cfg||t.save!=='fail'||!id(t.effect))fail('invalid failed-save effect');
 const src='p:'+source,tgt='n:'+t.target,spell=c.spell+'-'+cfg.conds[0].replace('blinded','blind');
 let root;if(cfg.parent){root=own(f.effects,c.root)?f.effects[c.root]:null;if(!root||root.parent||root.src!==src||root.spell!==c.spell||root.tgt)fail('missing concentration root');}
 const old=Object.entries(f.effects).find(([,e])=>e.src===src&&e.tgt===tgt&&e.spell===spell&&e.parent=== (root?c.root:undefined));
 if(old&&old[0]!==t.effect)fail('existing effect ID required');
 if(cfg.repeat&&(!abs.has(c.ab)||!int(c.dc,1,100)))fail('invalid repeat save');
 const action={kind:'table_effect_add',effect:t.effect,name:cfg.name,src,tgt,left:root?root.left:cfg.left,at:'start',tick:'src',conc:false,spell,conds:cfg.conds,...(root?{parent:c.root}:{}),...(cfg.repeat?{save:{ab:c.ab,dc:c.dc,when:'end'}}:{}),...(cfg.note?{note:cfg.note}:{})};
 if(old){delete f.effects[old[0]];delete f.usedEffects[old[0]];}
 turn.apply(f,action,source,leader);
}
function resolve(f,c,actor,leader){
 if(!f.initiative||actor!==leader||!id(c.resolution)||own(f.resolutions||{},c.resolution)||!id(c.source)||!own(f.initiative.players,c.source)||!str(c.spell,81)||typeof c.half!=='boolean'||!Array.isArray(c.targets)||!c.targets.length||c.targets.length>300||new Set(c.targets.map(t=>t?.target)).size!==c.targets.length)fail('invalid or duplicate shared resolution');
 const rows=[];
 for(const [i,t] of c.targets.entries()){
  const n=t&&own(f.npcs,t.target)?f.npcs[t.target]:null;
  if(!n||n.reserve||n.compOwner||!int(n.hp,1,n.max)||typeof t.applyCondition!=='boolean')fail('unavailable damage target');
  const parts=damageParts(c.parts,t.save,c.half,t.modifiers),base=parts.reduce((s,p)=>s+p.base,0);let amount=parts.reduce((s,p)=>s+p.amount,0);
  // Explicit manual final adjustment as in legacy applyPrompt, never silently inferred.
  if(t.adjusted!==undefined){if(!int(t.adjusted,0,base*2))fail('invalid adjusted damage');amount=t.adjusted;}
  if(t.applyCondition)child(f,c,t,c.source,leader);
  else if(t.effect!==undefined)fail('unexpected effect ID');
  // Zero damage is a valid confirmed outcome, and the failed-save condition
  // remains independent of resistance/immunity to the damage itself.
  if(amount>1000000)fail('damage exceeds canonical HP action limit');
  blight.hp(f,{target:t.target,mode:'damage',amount},true,c.source,c.intentId+':'+i);
  rows.push({target:t.target,save:t.save,parts,amount,condition:t.applyCondition});
 }
 (f.resolutions??={})[c.resolution]={source:c.source,spell:c.spell,rows};
}
// Non-damaging save spells: copy duration/source from the confirmed root.
// The adapter supplies actual spell target limit and validated condition choice.
function conditions(f,c,actor,leader){
 if(!f.initiative||actor!==leader||!id(c.resolution)||own(f.resolutions||{},c.resolution)||!id(c.source)||!own(f.initiative.players,c.source)||!str(c.spell,81)||!Array.isArray(c.conds)||!Array.isArray(c.targets)||!c.targets.length||c.targets.length>300||new Set(c.targets.map(t=>t?.target)).size!==c.targets.length)fail('invalid condition resolution');
 const src='p:'+c.source,root=c.root&&own(f.effects,c.root)?f.effects[c.root]:null;
 if(c.root!==undefined&&(!root||root.parent||root.src!==src||root.spell!==c.spell||root.tgt)||!root&&c.spell!=='color-spray')fail('invalid area condition root');
 if(!root&&JSON.stringify(c.conds)!=='["blinded"]')fail('invalid color spray condition');
 for(const t of c.targets){const n=t&&own(f.npcs,t.target)?f.npcs[t.target]:null;if(!n||n.reserve||n.compOwner||!int(n.hp,1,n.max)||!['ok','fail'].includes(t.save)||typeof t.applyCondition!=='boolean'||t.save==='ok'&&t.applyCondition)fail('invalid condition target');
  if(!t.applyCondition){if(t.effect!==undefined)fail('unexpected effect ID');continue;}
  turn.apply(f,{kind:'table_effect_add',effect:t.effect,name:root?root.name:'Farbenspray',src,tgt:'n:'+t.target,left:root?root.left:2,at:root?root.at:'end',tick:root?root.tick:'src',conc:false,spell:c.spell,conds:c.conds,...(root?{parent:c.root,save:root.save}:{}),...(c.note!==undefined?{note:c.note}:{})},c.source,leader);
 }
 (f.resolutions??={})[c.resolution]={source:c.source,spell:c.spell,targets:structuredClone(c.targets)};
}
module.exports={damageParts,resolve,conditions};
