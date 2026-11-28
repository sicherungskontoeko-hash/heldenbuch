'use strict';
// E1 candidate adapter for actual legacy character objects. Not wired into the
// product. Trusted local rule callbacks only; no callback may publish or persist.
// Caller must commit the returned hero + private ledger + outbound ack together.
const P=require('./aplus-private.cjs'),{signature}=require('./aplus-kernel.cjs');
const I=require('./aplus-item-cost.cjs');
const own=Object.hasOwn,copy=structuredClone,fail=m=>{throw Error(m)};
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const id=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(k)&&!own(Object.prototype,k)&&k!=='prototype';
const map=x=>x&&typeof x==='object'&&!Array.isArray(x);
const nextRev=n=>int(n,0,Number.MAX_SAFE_INTEGER-1)?n+1:fail('private revision exhausted');
function project(hero,legacy){
 if(!hero||!id(hero.id)||!hero.play||!map(hero.play.slots)||!map(hero.play.res))fail('invalid hero');
 // derive must be called on a private clone: legacy derive has normalization side effects.
 const h=copy(hero),c=legacy.derive(h),p=hero.play,rows={};
 const put=(key,max,used,kind,field)=>{if(!id(key)||own(rows,key)||!int(max,0,1e6)||!int(used,0,max))fail('invalid character counter: '+key);rows[key]={max,available:max-used,kind,field};};
 for(const [i,max] of (c.spell?.slots||[]).entries())put('slot_'+(i+1),max,p.slots[i+1]??0,'slots',i+1);
 if(c.spell?.pact)put('pact',c.spell.pact.n,p.pact??0,'pact',null);
 for(const r of c.res||[])put('res_'+r.k,r.max,p.res[r.k]??0,'res',r.k);
 // Legacy HD distributions are read by the actual hdPools rule, including old total-only saves.
 if(typeof legacy.hdPools==='function'){
  const total=p.hdUsed??0,by=p.hdBy??{};
  if(!int(total,0,c.level)||!by||typeof by!=='object'||Array.isArray(by))fail('invalid hit dice');
  for(const [key,n] of Object.entries(by)){const pool=c.hdPool.find(x=>String(x.d)===key);if(!pool||!int(n,0,pool.n))fail('invalid hit dice pool');}
  if(Object.values(by).reduce((a,b)=>a+b,0)>total)fail('inconsistent hit dice total');
  const pools=legacy.hdPools(c,p);if(pools.reduce((a,b)=>a+b.used,0)!==total)fail('unassigned hit dice');
  for(const r of pools)put('hd_'+r.d,r.n,r.used,'hd',r.d);
 }
 return rows;
}
function counters(rows,revision){return Object.fromEntries(Object.entries(rows).map(([key,r])=>[key,{max:r.max,available:r.available,revision}]));}
function open(hero,scope,legacy){const h=copy(hero);return {hero:h,version:0,itemRevision:0,ledger:P.initial({...scope,hero:h.id,resources:counters(project(h,legacy),0)}),hits:{}};}
function guard(s,version,legacy){if(s.version!==version||s.hero.id!==s.ledger.hero)fail('stale private character');const rows=project(s.hero,legacy);if(Object.keys(rows).length!==Object.keys(s.ledger.resources).length)fail('private projection drift');for(const [k,r] of Object.entries(rows)){const q=s.ledger.resources[k];if(!q||q.max!==r.max||q.available!==r.available)fail('private projection drift');}return rows;}
// Every committed external edit/rest must cross this boundary, even if the
// numbers end up identical. Conservatively invalidate ALL previous refunds.
function observe(s,version,hero,legacy){guard(s,version,legacy);if(hero.id!==s.hero.id)fail('wrong hero');const v=nextRev(version),n=copy(s);n.hero=copy(hero);n.version=v;n.itemRevision=v;n.ledger.resources=counters(project(n.hero,legacy),v);return n;}
function stage(s,version,{intent,transition,snapshot,action},legacy){
 const before=guard(s,version,legacy);if(!intent||!id(intent.intentId)||own(s.ledger.entries,intent.intentId)||Object.values(s.hits).some(x=>x.ack.intentId===intent.intentId))fail('already staged or invalid: resend existing intent');
 if(typeof transition!=='function'||s.hero.play.dead)fail('invalid local action');
 const hero=copy(s.hero);if(transition(hero)!==true||hero.id!==s.hero.id)fail('local action rejected');
 const after=project(hero,legacy),costs=[];
 if(Object.keys(before).length!==Object.keys(after).length)fail('resource set changed during action');
 for(const [k,r] of Object.entries(before)){const q=after[k];if(!q||q.max!==r.max||q.available>r.available)fail('unsupported resource change');if(q.available<r.available)costs.push({resource:k,amount:r.available-q.available});}
 // Do not silently stage costs in counters outside this adapter's scope.
 for(const kind of ['slots','res']){const a=s.hero.play[kind],b=hero.play[kind];for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if((a[k]??0)!==(b[k]??0)&&!Object.values(before).some(r=>r.kind===kind&&String(r.field)===k))fail('untracked resource change');}}
 if((s.hero.play.pact??0)!==(hero.play.pact??0)&&!own(before,'pact'))fail('untracked pact change');
 if(JSON.stringify(s.hero.inv)!==JSON.stringify(hero.inv))fail('inventory costs require explicit adapter');
 const itemDebits=I.debits(s.hero,hero,legacy.itemPolicy);
 const input={hero:hero.id,intent,costs};const ledger=intent.kind==='event_confirm'?P.stageMember(s.ledger,{...input,snapshot,action}):P.stage(s.ledger,input);
 const v=nextRev(version);if(itemDebits.length)Object.assign(ledger.entries[intent.intentId],{itemDebits,itemRevision:v});return {...s,hero,version:v,itemRevision:v,ledger};
}
function settle(s,version,key,snapshot,legacy){guard(s,version,legacy);const ledger=P.settle(s.ledger,key,snapshot);return ledger===s.ledger?s:{...s,version:nextRev(version),ledger};}
function undo(s,version,key,confirmed,legacy){
 const rows=guard(s,version,legacy),ledger=P.undo(s.ledger,key,confirmed);if(ledger===s.ledger)return s;const hero=copy(s.hero),p=hero.play;
 const e=s.ledger.entries[key];if(e.itemDebits?.length){if(s.itemRevision!==e.itemRevision)fail('item changed: manual reconciliation required');hero.items=I.refund(hero.items,e.itemDebits);}
 // Only counters actually debited are restored, never the entire old hero.
 let hd=false;for(const d of s.ledger.entries[key].debits){const r=rows[d.resource],used=r.max-ledger.resources[d.resource].available;if(r.kind==='pact')p.pact=used;else if(r.kind==='hd')hd=true;else p[r.kind][r.field]=used;}
 if(hd){p.hdBy={};p.hdUsed=0;for(const [k,r] of Object.entries(rows))if(r.kind==='hd'){const used=r.max-ledger.resources[k].available;p.hdBy[r.field]=used;p.hdUsed+=used;}}
 const n={...s,hero,version:nextRev(version),itemRevision:nextRev(version),ledger};guard(n,n.version,legacy);return n;
}
function outbox(s){return [...Object.values(s.ledger.entries).filter(e=>e.status==='pending').map(e=>copy(e.intent)),...Object.values(s.hits).filter(e=>e.status==='pending').map(e=>copy(e.ack))];}
// A private companion is located by persisted identity, never by its UI index.
function companionHp(s,version,{companion,mode,amount},legacy){guard(s,version,legacy);if(!id(companion)||!['dmg','heal'].includes(mode)||!int(amount,1,Number.MAX_SAFE_INTEGER))fail('invalid companion change');const h=copy(s.hero),matches=(h.comps||[]).filter(x=>x.compId===companion);if(matches.length!==1)fail('ambiguous or missing companion');const x=matches[0],stat=legacy.compStat(legacy.derive(h),x),old=legacy.compHpValue(x,stat);if(!int(stat.hpMax,1,1e6)||!int(old,0,stat.hpMax))fail('invalid companion HP');x.hp=mode==='dmg'?Math.max(0,old-amount):Math.min(stat.hpMax,old+amount);return {state:observe(s,version,h,legacy),fell:old>0&&x.hp===0};}
// The private effect transition is the real local rule path, injected as a
// synchronous candidate-only callback. No ack is publishable before commit.
function hit(s,version,{snapshot,attack,multiplier,privateCommit,intentId,transition},legacy){
 guard(s,version,legacy);if(!id(privateCommit)||!id(intentId)||!id(attack)||!snapshot||snapshot.room!==s.ledger.room||snapshot.leader!==s.ledger.leader||snapshot.epoch!==s.ledger.epoch)fail('invalid private commit');
 const f=snapshot.fight,key=f?.id&&f.id+':'+attack,existing=key&&own(s.hits,key)?s.hits[key]:null;
 if(existing){if(existing.ack.epoch!==s.ledger.epoch)fail('prior epoch hit requires reconciliation');const r=snapshot.attackRecords?.[f.id]?.[attack];if(!r||existing.notice!==signature({...r,ack:null})||existing.ack.hitIntent!==r.intent||existing.multiplier!==multiplier||existing.ack.privateCommit!==privateCommit||existing.ack.intentId!==intentId)fail('conflicting private hit');return {state:s,ack:copy(existing.ack)};}
 const proposal=P.hitProposal(s.ledger,snapshot,attack,multiplier);if(!int(snapshot.seq,0,Number.MAX_SAFE_INTEGER)||Object.values(s.hits).some(x=>x.ack.privateCommit===privateCommit||x.ack.intentId===intentId)||own(s.ledger.entries,intentId))fail('invalid or duplicate commit identity');
 const h=copy(s.hero);if(multiplier!==0&&(typeof transition!=='function'||transition(h,copy(proposal))!==true||h.id!==s.hero.id))fail('private hit rejected');
 const ack={intentId,actor:s.ledger.actor,room:s.ledger.room,epoch:s.ledger.epoch,basisSeq:snapshot.seq,fight:proposal.fight,kind:'hit_applied',attack,hero:h.id,hitIntent:proposal.hitIntent,privateCommit,outcome:proposal.outcome};
 // Only the exact pre-hit concentration instance may end. A later cast cannot
 // be removed by a delayed hit acknowledgement. Keep the effect ID with the
 // same private HP commit, rather than publishing from the legacy callback.
 const ended=s.hero.play.concEff;if(multiplier!==0&&ended&&ended!==h.play.concEff&&own(f.effects,ended)){const fx=f.effects[ended];if(!fx.conc||fx.src!=='p:'+s.ledger.actor)fail('foreign concentration binding');ack.endedConcentration=ended;}
 const n=multiplier===0?{...s,version:nextRev(version)}:observe(s,version,h,legacy);n.hits={...s.hits,[key]:{ack:copy(ack),multiplier,notice:signature({...snapshot.attackRecords[f.id][attack],ack:null}),status:'pending'}};return {state:n,ack};
}
function settleHit(s,version,privateCommit,snapshot,legacy){
 guard(s,version,legacy);if(!snapshot||snapshot.room!==s.ledger.room||snapshot.leader!==s.ledger.leader||snapshot.epoch!==s.ledger.epoch||!int(snapshot.seq,0,Number.MAX_SAFE_INTEGER))fail('invalid hit receipt scope');
 const key=Object.keys(s.hits).find(k=>s.hits[k].ack.privateCommit===privateCommit);if(!key)fail('unknown local hit');const e=s.hits[key],r=snapshot.receipts?.[e.ack.intentId];if(!r)return s;
 if(r.signature!==signature(e.ack)||!int(r.seq,1,snapshot.seq)||typeof r.ok!=='boolean'||(r.ok?(r.seq<=e.ack.basisSeq||r.error!==null):typeof r.error!=='string'||!r.error))fail('invalid hit receipt');
 const status=r.ok?'accepted':'rejected';if(e.status!=='pending'){if(e.status!==status||e.receiptSeq!==r.seq||e.error!==r.error)fail('conflicting hit receipt');return s;}
 const n=copy(s);n.version=nextRev(version);Object.assign(n.hits[key],{status,receiptSeq:r.seq,error:r.error});return n;
}
// The authenticated final snapshot is produced by the old authority AFTER its
// durable freeze. Absence of a receipt is only decisive at this explicit fence.
// Already applied private HP is never silently rolled back.
function transfer(s,version,cert,legacy){guard(s,version,legacy);const f=cert?.final;if(!f||!id(cert.transferId)||!id(cert.nextLeader)||cert.nextLeader===s.ledger.leader||f.room!==s.ledger.room||f.leader!==s.ledger.leader||f.epoch!==s.ledger.epoch||!int(f.epoch,1,Number.MAX_SAFE_INTEGER-1)||!int(f.seq,0,Number.MAX_SAFE_INTEGER)||f.fight?.pendingEvent)fail('invalid private transfer');let n=s;for(const [key,e] of Object.entries(n.ledger.entries))if(e.status==='pending'){n=settle(n,n.version,key,f,legacy);}for(const e of Object.values(n.hits))if(e.status==='pending')n=settleHit(n,n.version,e.ack.privateCommit,f,legacy);n=copy(n);for(const e of Object.values(n.ledger.entries))if(e.status==='pending')Object.assign(e,{status:'rejected',outcome:'rejected',error:'not committed before authority transfer',transferId:cert.transferId});for(const e of Object.values(n.hits))if(e.status==='pending')Object.assign(e,{status:'reconcile',error:'private hit applied without shared confirmation at transfer',transferId:cert.transferId});n.ledger.leader=cert.nextLeader;n.ledger.epoch=f.epoch+1;n.version=nextRev(version);return n;}
module.exports={open,project,observe,stage,settle,undo,outbox,companionHp,hit,settleHit,transfer};
