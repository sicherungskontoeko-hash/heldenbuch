'use strict';
// A+ E2 candidate. Exactly one storage transaction per domain mutation. A
// backend must serialize read/modify/write and resolve only AFTER commit.
// No network I/O in a transaction. E3 authenticates incoming actor identity.
const K=require('./aplus-kernel.cjs'),H=require('./aplus-hero-adapter.cjs');
const copy=structuredClone, own=Object.hasOwn, fail=m=>{throw Error(m)};
const id=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(s)&&!own(Object.prototype,s);
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const MAX_RECORD=16*1024*1024; // explicit candidate capacity, never prune unacked receipts
function json(v){const s=JSON.stringify(v);if(typeof s!=='string'||s.length>MAX_RECORD)fail('record capacity exceeded; export/reconcile required');return s;}
function key(kind,...parts){if(!parts.every(id))fail('invalid storage identity');return [kind,...parts].join(':');}
function assertRoom(r,room,writer){if(!r||r.v!==1||r.type!=='room'||r.state?.room!==room||r.writer!==writer||!int(r.state.seq)||!int(r.published,-1)||r.published>r.state.seq||!int(r.state.epoch,1))fail('invalid room or writer fence');}
function assertHero(r,hero){if(!r||r.v!==1||r.type!=='hero'||r.state?.hero?.id!==hero||r.state.ledger?.hero!==hero||!int(r.state.version))fail('invalid private record');}
// The actual adapter stores a single record, so the state, chronology, receipts,
// and dirty publication marker cannot become partially committed.
function create(backend){
 const write=(k,f)=>backend.mutate(k,old=>{const out=f(old);json(out.value);return out;});
 return {
  async createRoom({room,leader,writer,epoch=1,legacyBackup=null}){const k=key('room',room);if(!id(writer))fail('invalid writer');return write(k,old=>{if(old!==undefined)fail('room exists; explicit recovery required');const value={v:1,type:'room',writer,state:K.initial({room,leader,epoch}),published:-1,legacyBackup};return {value,result:copy(value)};});},
  async room(room){return backend.read(key('room',room));},
  async commit(room,writer,authenticatedActor,c,{expectedSeq}={}){return write(key('room',room),old=>{assertRoom(old,room,writer);if(old.frozen)fail('authority frozen');if(authenticatedActor!==c?.actor||!id(authenticatedActor))fail('actor mismatch');if(expectedSeq!==undefined){if(!int(expectedSeq)||expectedSeq!==c.basisSeq)fail('invalid confirmed revision');if(old.state.seq!==expectedSeq&&!own(old.state.receipts,c.intentId))fail('stale confirmed revision');}const {state,receipt}=K.command(old.state,c);if(new TextEncoder().encode(JSON.stringify(state)).length>20*1024*1024)fail('snapshot wire capacity; no commit');const value={...old,state};return {value,result:{receipt:copy(receipt),state:copy(state),duplicate:state===old.state}};});},
  // Local co-located SL + hero only. Both records commit or neither does.
  // Remote players need their own authenticated, replay-safe private turn protocol.
  async commitLocalTurn(room,writer,actor,c,{expectedSeq,hero,expectedVersion,transition,legacy}){
   if(!['turn_begin','turn_advance'].includes(c?.kind)||!int(expectedSeq)||expectedSeq!==c.basisSeq||!int(expectedVersion)||typeof transition!=='function'||typeof backend.mutateMany!=='function')fail('invalid local turn transaction');
   const rk=key('room',room),hk=key('hero',hero);return backend.mutateMany([rk,hk],rows=>{
    const old=rows.get(rk),h=rows.get(hk);assertRoom(old,room,writer);assertHero(h,hero);
    const l=h.state.ledger;if(old.frozen||actor!==old.state.leader||actor!==c.actor||l.room!==room||l.actor!==actor||l.leader!==actor||l.epoch!==old.state.epoch)fail('invalid local turn scope');
    if(old.state.seq!==expectedSeq||h.state.version!==expectedVersion)fail('stale local turn revision');
    const {state,receipt}=K.command(old.state,c);let privateState=h.state;const writes=new Map();
    if(receipt.ok&&state!==old.state&&state.fight?.turnToken!==old.state.fight?.turnToken&&state.fight?.initiative.current==='p:'+actor){
     if(state.fight.initiative.players[actor]?.hero!==hero)fail('local participant identity mismatch');
     const candidate=copy(h.state.hero);if(transition(candidate,copy(state))!==true)fail('local turn reset rejected');
     privateState=H.observe(h.state,h.state.version,candidate,legacy);const value={...h,state:privateState};json(value);writes.set(hk,value);
    }
    if(new TextEncoder().encode(JSON.stringify(state)).length>20*1024*1024)fail('snapshot wire capacity; no commit');const value={...old,state};json(value);writes.set(rk,value);
    return {writes,result:{receipt:copy(receipt),state:copy(state),privateState:copy(privateState),duplicate:state===old.state}};
   });
  },
  async pendingPublication(room,writer){const r=await backend.read(key('room',room));assertRoom(r,room,writer);return r.state.seq>r.published?copy(r.state):null;},
  async markPublished(room,writer,epoch,seq){return write(key('room',room),old=>{assertRoom(old,room,writer);if(old.state.epoch!==epoch||!int(seq)||seq>old.state.seq)fail('invalid publication acknowledgement');const value={...old,published:Math.max(old.published,seq)};return {value,result:value.published};});},
  // Cooperative handoff: freeze the old durable writer BEFORE releasing its
  // final state. No forced takeover; a disconnected old authority cannot be fenced.
  async freezeRoom(room,writer,{nextLeader,transferId,expectedEpoch,expectedSeq}){return write(key('room',room),old=>{assertRoom(old,room,writer);if(!id(nextLeader)||nextLeader===old.state.leader||!id(transferId))fail('invalid handoff');if(old.frozen){if(old.frozen.nextLeader!==nextLeader||old.frozen.transferId!==transferId||old.state.epoch!==expectedEpoch||old.state.seq!==expectedSeq)fail('conflicting handoff');return {value:old,result:copy(old.frozen)};}if(old.state.epoch!==expectedEpoch||old.state.seq!==expectedSeq||old.state.epoch===Number.MAX_SAFE_INTEGER||old.state.fight?.pendingEvent)fail('handoff not ready');const frozen={nextLeader,transferId,final:copy(old.state)};const value={...old,frozen};return {value,result:copy(frozen)};});},
  async installHandoff(room,writer,verified,proof){const f=verified?.final;if(!Array.isArray(proof)||!proof.length||proof.some(x=>typeof x!=='string')||!id(writer)||!id(verified?.nextLeader)||!id(verified?.transferId)||!f||f.room!==room||f.format!==1||!id(f.leader)||f.leader===verified.nextLeader||!int(f.epoch,1)||f.epoch===Number.MAX_SAFE_INTEGER||!int(f.seq)||f.fight?.pendingEvent)fail('invalid verified handoff');return write(key('room',room),old=>{if(old!==undefined){if(old.writer===writer&&old.handoff?.transferId===verified.transferId&&old.handoff?.fromEpoch===f.epoch&&json(old.handoff.final)===json(f))return {value:old,result:copy(old)};if(!old.frozen||old.state.epoch>=f.epoch)fail('existing authority; no overwrite');
   // Returning to an old frozen device requires a contiguous verified handoff.
   // A single certificate from a later epoch cannot prove a skipped chain.
   if(old.state.leader!==verified.nextLeader||f.epoch!==old.state.epoch+1||f.leader!==old.frozen.nextLeader)fail('returning authority chain not verified');
   if(f.seq<old.state.seq)fail('returning authority rollback');
   const inherited={...copy(old.state),leader:f.leader,epoch:f.epoch};if(inherited.fight?.decider===old.state.leader)inherited.fight.decider=f.leader;
   K.accept(inherited,f);
  }const state={...copy(f),leader:verified.nextLeader,epoch:f.epoch+1};if(state.fight?.decider===f.leader)state.fight.decider=verified.nextLeader;const value={v:1,type:'room',writer,state,published:-1,handoff:{transferId:verified.transferId,fromEpoch:f.epoch,final:copy(f),proof:copy(proof)},legacyBackup:old?.legacyBackup??null};return {value,result:copy(value)};});},
  async createHero(hero,scope,legacy){return write(key('hero',hero.id),old=>{if(old!==undefined)fail('hero exists');const value={v:1,type:'hero',state:H.open(hero,scope,legacy)};return {value,result:copy(value.state)};});},
  async hero(hero){const r=await backend.read(key('hero',hero));assertHero(r,hero);return r.state;},
  // Trusted synchronous local rule paths only. CAS prevents two tabs from
  // silently applying a stale candidate. Retry by reading and re-evaluating.
  async privateChange(hero,expected,operation,legacy){return write(key('hero',hero),old=>{assertHero(old,hero);if(old.state.version!==expected)fail('stale private revision');const s=copy(old.state),n=operation(s);if(!n||typeof n.then==='function'||n.hero?.id!==hero||n.ledger?.hero!==hero||n.ledger.actor!==old.state.ledger.actor||n.ledger.room!==old.state.ledger.room||n.ledger.epoch!==old.state.ledger.epoch||n.ledger.leader!==old.state.ledger.leader||!int(n.version)||n.version<expected||n.version>expected+1)fail('invalid private candidate');const rows=H.project(n.hero,legacy);for(const [k,r] of Object.entries(rows)){const q=n.ledger.resources[k];if(!q||q.max!==r.max||q.available!==r.available)fail('private projection drift');}if(Object.keys(rows).length!==Object.keys(n.ledger.resources).length)fail('private projection drift');if(n.version===expected&&json(n)!==json(old.state))fail('mutation without revision');const value={...old,state:n};return {value,result:copy(n)};});},
  // Explicit scope transition only after the authenticated handoff boundary.
  async privateTransfer(hero,expected,verified,legacy){return write(key('hero',hero),old=>{assertHero(old,hero);if(old.state.version!==expected)fail('stale private revision');const state=H.transfer(old.state,expected,verified,legacy);return {value:{...old,state},result:copy(state)};});},
  // Each private outbox item is checked independently; malformed entries are
  // retained in durable quarantine, not removed nor allowed to block others.
  async recoverQueue(queue,validate,apply){if(!Array.isArray(queue))fail('invalid queue container; retain original');const results=[];for(let i=0;i<queue.length;i++){const entry=queue[i];let problem=null;try{if(validate(entry)!==true)problem='invalid queue entry';}catch(e){problem=String(e.message||e);}if(problem!==null){results.push({index:i,status:'quarantine',reason:problem});continue;}try{await apply(entry);results.push({index:i,status:'committed'});}catch(e){results.push({index:i,status:'retry',reason:String(e.message||e)});}}return results;},
  async enqueueRecovery(scope,entryId,raw,order){if(!int(order))fail('explicit recovery order required');return write(key('recovery',scope,entryId),old=>{if(old!==undefined){if(json(old.raw)!==json(raw)||old.order!==order)fail('recovery ID collision');return {value:old,result:copy(old)};}const value={v:1,raw,order,status:'pending',reason:null};return {value,result:copy(value)};});},
  async recoveryStatus(scope,entryId,status,reason=null){return write(key('recovery',scope,entryId),old=>{if(!old||!['quarantine','committed','retry'].includes(status)||old.status==='committed'&&status!=='committed'||old.status==='quarantine'&&status!=='quarantine')fail('invalid recovery transition');const value={...old,status,reason};return {value,result:copy(value)};});},
  // apply MUST be idempotent with the original ID: a crash between its commit
  // and status marking causes a replay. Discover the durable queue after restart.
  async recoveryIds(scope){const prefix=key('recovery',scope)+':';const rows=[];for(const k of await backend.keys(prefix)){const r=await backend.read(k);rows.push({id:k.slice(prefix.length),order:int(r?.order)?r.order:Number.MAX_SAFE_INTEGER});}return rows.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)).map(r=>r.id);},
  async recoverDurable(scope,ids,validate,apply){const results=[];for(const entryId of ids){try{const k=key('recovery',scope,entryId),r=await backend.read(k);if(r===undefined){results.push('retry');continue;}if(r?.v!==1||!own(r,'raw')||!int(r.order)||!['pending','retry','committed','quarantine'].includes(r.status)){await write(k,old=>({value:{v:1,raw:old,order:Number.MAX_SAFE_INTEGER,status:'quarantine',reason:'damaged recovery record'},result:null}));results.push('quarantine');continue;}if(['committed','quarantine'].includes(r.status)){results.push(r.status);continue;}const [out]=await this.recoverQueue([r.raw],validate,apply);await this.recoveryStatus(scope,entryId,out.status,out.reason??null);results.push(out.status);}catch(e){results.push('retry');}}return results;},
  // Migration is deliberately non-destructive. Do not guess the meaning of
  // historical combat/receipt IDs. Caller supplies a checked, closed-session
  // export; old original remains intact until full application cutover.
  async importClosed({room,leader,writer,legacy}){if(!legacy||legacy.heldenbuch!==1||!Array.isArray(legacy.chars)||!Array.isArray(legacy.hb)||!legacy.extra||typeof legacy.extra!=='object'||Array.isArray(legacy.extra))fail('complete legacy export required');const x=legacy.extra;if(legacy.combat?.active||legacy.pending?.length||legacy.unresolved?.length)fail('finish/reconcile legacy session before migration');
   for(const k of ['hpJournal','hpEndPending','hpLifecycle','hpClosed'])if(x[k]!==undefined&&!Array.isArray(x[k]))fail('invalid legacy '+k);
   if(x.hpEndPending?.length||x.hpJournal?.some(r=>!r||r.ack!==true))fail('unconfirmed legacy commands require reconciliation');
   const latest=new Map();for(const r of x.hpLifecycle||[]){if(!r||!id(r.camp)||!int(r.life?.seq,1)||typeof r.life.active!=='boolean')fail('invalid legacy lifecycle');const prev=latest.get(r.camp);if(prev&&prev.seq===r.life.seq&&json(prev)!==json(r.life))fail('conflicting legacy lifecycle');if(!prev||prev.seq<r.life.seq)latest.set(r.camp,r.life);}if([...latest.values()].some(r=>r.active))fail('active legacy table: close before migration');
   for(const rows of [legacy.chars,legacy.hb]){const seen=new Set();for(const r of rows){if(!r||!id(r.id)||seen.has(r.id))fail('invalid or duplicate legacy identity');seen.add(r.id);}}
   // This is a lossless staged backup, not an activated migration. Do not put
   // private legacy books or heroes into the published shared state.
   return this.createRoom({room,leader,writer,legacyBackup:copy(legacy)});}
 };
}
module.exports={create,MAX_RECORD};
