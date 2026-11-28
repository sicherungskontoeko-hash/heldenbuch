'use strict';
// E5 conversion candidate: convert closed exports in ONE transaction, with
// exact original backup and separated private data. Does not activate the old UI.
const H=require('./aplus-hero-adapter.cjs'),K=require('./aplus-kernel.cjs'),{MAX_RECORD}=require('./aplus-e2.cjs');
const copy=structuredClone,own=Object.hasOwn,fail=m=>{throw Error(m)};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x)&&!own(Object.prototype,x)&&x!=='prototype';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const maxRaw=60e6,chunk=1000000;
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(text)))),x=>x.toString(16).padStart(2,'0')).join('');
const unique=(rows,label)=>{if(!Array.isArray(rows)||rows.some(r=>!obj(r)||!id(r.id))||new Set(rows.map(r=>r.id)).size!==rows.length)fail('invalid '+label+' identities');};
function closed(x){if(x.heldenbuch!==1||!obj(x.extra))fail('complete legacy export required');unique(x.chars,'hero');unique(x.hb,'homebrew');if(x.combat?.active||x.pending?.length||x.unresolved?.length)fail('active legacy session');const e=x.extra;for(const k of ['hpJournal','hpClosed','hpLifecycle','hpEndPending'])if(e[k]!==undefined&&!Array.isArray(e[k]))fail('invalid legacy '+k);if(e.hpEndPending?.length||e.hpJournal?.some(r=>!r||r.ack!==true))fail('unresolved legacy commands');const latest=new Map();for(const r of e.hpLifecycle||[]){if(!obj(r)||!id(r.camp)||!Number.isSafeInteger(r.life?.seq)||r.life.seq<1||typeof r.life.active!=='boolean')fail('invalid legacy lifecycle');const p=latest.get(r.camp);if(p&&p.seq===r.life.seq&&JSON.stringify(p)!==JSON.stringify(r.life))fail('conflicting legacy lifecycle');if(!p||p.seq<r.life.seq)latest.set(r.camp,r.life);}if([...latest.values()].some(r=>r.active))fail('active legacy lifecycle');}
const sameIds=(a,b)=>a.length===b.length&&a.every(x=>b.some(y=>y.id===x.id));
async function prepare({raw,profile,scope,writer,plan,legacy,confirmedClosed,queuesDrained,acceptNormalization=false}){if(typeof raw!=='string'||raw.length>maxRaw||!id(profile)||!id(scope?.actor)||!id(scope?.room)||!id(scope?.leader)||!id(writer)||scope.epoch!==1||typeof plan!=='function'||typeof legacy?.derive!=='function'||confirmedClosed!==true||queuesDrained!==true)fail('explicit closed migration prerequisites required');const old=JSON.parse(raw);closed(old);const p=plan(raw);if(!obj(p)||!Array.isArray(p.notes)||!obj(p.extra))fail('invalid legacy import plan');unique(p.chars,'normalized hero');unique(p.hb,'normalized homebrew');if(!sameIds(old.chars,p.chars)||!sameIds(old.hb,p.hb))fail('normalization changed identity set');if(p.notes.length&&!acceptNormalization)fail('review normalization: '+p.notes.join('; '));
 // Do not trust the normalization to preserve unknown extras: store original
 // extras as separate private records, preserving every legacy value verbatim.
 const digest=await hash(raw),writes=new Map(),manifest={v:1,type:'migration',profile,digest,status:'staged',scope:copy(scope),heroes:p.chars.map(h=>h.id),homebrew:p.hb.map(h=>h.id),extras:[],rawChunks:[],notes:copy(p.notes)};
 const put=(key,value)=>{if(writes.has(key))fail('duplicate migration record');const s=JSON.stringify(value);if(typeof s!=='string'||s.length>MAX_RECORD)fail('migration record capacity: '+key);writes.set(key,copy(value));};
 for(const h of p.chars){const s=H.open(h,scope,legacy);put('hero:'+h.id,{v:1,type:'hero',state:s});}
 for(const h of p.hb)put('homebrew:'+profile+':'+h.id,{v:1,type:'homebrew',value:h});
 // Books, adventure progress, monsters and archived legacy combat metadata
 // are private by default. No secrets or hero data are sent as a room snapshot.
 for(const [name,value] of Object.entries(old.extra)){if(!id(name))fail('unsafe extra identity');const k='extra:'+profile+':'+name;put(k,{v:1,type:'legacy-extra',value});manifest.extras.push({name,key:k});}
 for(let i=0;i<raw.length;i+=chunk){const k='original:'+profile+':'+manifest.rawChunks.length;put(k,{v:1,text:raw.slice(i,i+chunk)});manifest.rawChunks.push(k);}
 if(scope.actor===scope.leader)put('room:'+scope.room,{v:1,type:'room',writer,state:K.initial({room:scope.room,leader:scope.leader,epoch:1}),published:-1,legacyBackup:null});
 put('migration:'+profile,manifest);return {manifest,writes};}
async function migrate(backend,input){const p=await prepare(input);return backend.mutateMany([...p.writes.keys()],old=>{const m=old.get('migration:'+input.profile);if(m!==undefined){if(m.digest!==p.manifest.digest||JSON.stringify(m.scope)!==JSON.stringify(p.manifest.scope))fail('different migration already staged');if([...p.writes.keys()].some(k=>old.get(k)===undefined))fail('incomplete existing migration; preserve original');if(JSON.stringify(m)!==JSON.stringify(p.manifest)||p.manifest.rawChunks.some(k=>{const r=old.get(k);return r?.v!==1||r.text!==p.writes.get(k).text;}))fail('damaged existing migration; preserve original');return {writes:new Map(),result:copy(m)};}if([...old.values()].some(v=>v!==undefined))fail('migration would overwrite existing data');return {writes:p.writes,result:copy(p.manifest)};});}
async function original(backend,profile){if(!id(profile))fail('invalid profile');const m=await backend.read('migration:'+profile);if(!m||m.type!=='migration'||!Array.isArray(m.rawChunks))fail('no staged migration');const pieces=[];for(const k of m.rawChunks){const r=await backend.read(k);if(r?.v!==1||typeof r.text!=='string')fail('damaged original backup');pieces.push(r.text);}const raw=pieces.join('');if(await hash(raw)!==m.digest)fail('original backup hash mismatch');return raw;}
// No activate() function: cutover is gated by product UI parity/native tests.
module.exports={prepare,migrate,original};
