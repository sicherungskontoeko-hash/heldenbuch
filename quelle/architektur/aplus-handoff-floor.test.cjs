'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const W=require('./aplus-wire.cjs'),S=require('./aplus-session.cjs'),E=require('./aplus-e2.cjs'),{open}=require('./aplus-sqlite.cjs');
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fc-handoff-floor-')),dbs={},stores={},channels={},ids={},pins={},room='room',actors=['sl','next','third','p'];let rep,groups=0;
const pass=n=>{groups++;console.log('PASS '+n);};
try{const key=await W.roomKey('test-room-code',room);for(const actor of actors){ids[actor]=await W.identity();pins[actor]=await W.publicKey(ids[actor].pin);dbs[actor]=open(path.join(dir,actor+'.sqlite'));stores[actor]=E.create(dbs[actor]);}for(const actor of actors)channels[actor]=W.channel({room,actor,privateKey:ids[actor].privateKey,key,pins});
const frames={};const auth=actor=>S.authority({room,actor,writer:'w_'+actor,store:stores[actor],channel:channels[actor],send:async f=>{(frames[actor]??=[]).push(f);return {};},canTransfer:()=>true});
const make=()=>S.replica({room,actor:'p',leader:'sl',epoch:1,backend:dbs.p,channel:channels.p,send:async()=>({}),canTransfer:()=>true});
const receive=async list=>{for(const f of list)await rep.receive(f);};
const signed=(actor,kind,state,value=state)=>channels[actor].seal(kind,state.epoch,state.seq,value);
const transfer=async(actor,next,epoch,seq)=>{frames[actor]=[];await auth(actor).handoff({confirmed:true,nextLeader:next,transferId:'t'+epoch,expectedEpoch:epoch,expectedSeq:seq});return frames[actor].filter(x=>JSON.parse(x).kind==='handoff'&&JSON.parse(x).epoch===epoch);};
const activate=async(actor,prev,epoch,proof)=>S.activateHandoff({room,actor,writer:'w_'+actor,previousLeader:prev,previousEpoch:epoch,frames:proof,channel:channels[actor],store:stores[actor],confirmed:true});
await stores.sl.createRoom({room,leader:'sl',writer:'w_sl'});rep=make();await rep.init();await auth('sl').local({intentId:'note',kind:'note',actor:'sl',room,epoch:1,basisSeq:0,fight:'f',book:'b',text:'durable'});await receive(frames.sl);const proof=await transfer('sl','next',1,1);await receive(proof);const v=(await activate('next','sl',1,proof)).state;A.equal((await rep.read()).snapshot,null);
// Signed by the authorized successor, but older than the confirmed transfer boundary.
const stale={...v,seq:0,books:{},receipts:{}};await A.rejects(receive(await signed('next','snapshot',stale)),/handoff rollback/);A.equal((await rep.read()).snapshot,null);pass('first successor snapshot cannot roll back confirmed sequence');
const changed=structuredClone(v);changed.books.b.note.text='changed';await A.rejects(receive(await signed('next','snapshot',changed)),/conflicting authoritative snapshot/);A.equal((await rep.read()).snapshot,null);pass('same sequence must preserve the transferred state');
const missing=structuredClone(v);missing.seq++;missing.receipts={};await A.rejects(receive(await signed('next','snapshot',missing)),/handoff receipt/);pass('later successor snapshot cannot erase existing receipts');
const bogus={nextLeader:'third',transferId:'bogus',final:stale};await A.rejects(receive(await signed('next','handoff',stale,bogus)),/handoff rollback/);A.equal((await rep.read()).epoch,2);pass('second transfer cannot roll back even without a successor snapshot');
// Legitimate second transfer without receiving any intermediate snapshot, then restart.
await auth('next').local({intentId:'note2',kind:'note',actor:'next',room,epoch:2,basisSeq:1,fight:'f',book:'b',text:'next'});const proof2=await transfer('next','third',2,2);await receive(proof2);const third=(await activate('third','next',2,proof2)).state;dbs.p.close();dbs.p=open(path.join(dir,'p.sqlite'));rep=make();await rep.init();await A.rejects(receive(await signed('third','snapshot',{...third,seq:1})),/handoff rollback/);await receive(await signed('third','snapshot',third));A.equal((await rep.read()).snapshot.books.b.note2.text,'next');A.equal((await rep.read()).epoch,3);pass('two ordered signed transfers, restart, valid successor and stale rejection');
console.log(`${groups}/${groups} E4 handoff floor groups PASS`);
}finally{for(const db of Object.values(dbs))db.close();fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
