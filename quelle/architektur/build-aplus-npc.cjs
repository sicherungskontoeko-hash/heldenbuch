'use strict';
// Explicitly isolated browser entry point; never writes index.html or runs legacy boot.
const fs=require('node:fs'),path=require('node:path');
const out=process.argv[2];if(!out||path.basename(out)!=='aplus-npc-test.html')throw Error('explicit output aplus-npc-test.html required');
const source=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const names=['area','blight','e2','hero-adapter','idb','item-cost','kernel','npc','private','structure','table','turn','ui-npc'];
const modules=names.map(n=>`modules['./aplus-${n}.cjs']=function(require,module,exports){\n${source('aplus-'+n+'.cjs')}\n};`).join('\n');
const enc=source('../encounter.js'),extra=source('../extra.js');
function extract(s,start,end){const a=s.indexOf(start),b=s.indexOf(end,a);if(a<0||b<a||s.indexOf(start,a+start.length)!==-1)throw Error('legacy source boundary changed: '+start);return s.slice(a,b);}
const funcs=[extract(enc,'function encInt(','function encRows('),extract(enc,'function encLead(','function encParty('),extract(enc,'function npcKnownHp(','function npcHpDelta('),extract(enc,'function npcCtxAttrs(','function npcModalOK('),extract(enc,'function npcBits(','function npcModal(')].join('\n');
const handler=extract(extra,'  npcHp:(t,a)=>{','\n  '); // handler is a single source line; validate exact cut point below
const boundary='const y=npcHpDelta(x,n,mode)';
const pos=handler.indexOf(boundary);if(pos<0||!handler.trimEnd().endsWith('},'))throw Error('npcHp source changed');
// Preserve actual UI guards, input lookup and parsing, replace ONLY the old mutation tail.
const action=handler.slice(0,pos)+'return submitHp(c,a,mode,n);},';
const js=`(()=>{'use strict';const modules=Object.create(null),cache=Object.create(null);${modules}
function load(name){if(!Object.hasOwn(modules,name))throw Error('module unavailable: '+name);if(!Object.hasOwn(cache,name)){const m=cache[name]={exports:{}};try{modules[name](load,m,m.exports);}catch(e){delete cache[name];throw e;}}return cache[name].exports;}
const E2=load('./aplus-e2.cjs'),IDB=load('./aplus-idb.cjs'),UI=load('./aplus-ui-npc.cjs');
const room='fixture_room',actor='fixture_sl',writer='fixture_writer',fight='fixture_fight';
const S={camp:room,meta:{dm:actor},combat:null},XA={},COND={};const isDM=()=>true,ownKey=Object.hasOwn;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
${funcs}\nObject.assign(XA,{${action}});
let store,adapter,busy=false;const nextId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
function project(s){if(s.room!==room||s.leader!==actor||s.fight?.id!==fight)throw Error('unexpected test fixture');S.combat={active:true,id:s.fight.id,epoch:s.epoch,basisSeq:s.seq,npcs:Object.entries(s.fight.npcs).map(([id,n])=>({id,name:n.name,hp:n.hp,hpMax:n.max,ac:n.ac,cond:n.cond}))};}
function paint(){const root=document.getElementById('npcs');root.innerHTML=S.combat.npcs.map(n=>'<section><strong>'+esc(n.name)+'</strong> '+npcBits(n)+'</section>').join('');for(const el of root.querySelectorAll('[data-act]:not([data-act="npcHp"])'))el.remove();}
function status(s){document.getElementById('status').textContent=s;}
async function submitHp(c,target,mode,amount){if(busy)return false;busy=true;try{const r=await adapter({room:S.camp,fight:c.id,epoch:c.epoch,basisSeq:c.basisSeq,target,mode,amount});project(r.state);paint();status(r.receipt.ok?'Dauerhaft gespeichert (Seq '+r.state.seq+')':'Abgelehnt: '+r.receipt.error);return r.receipt.ok;}catch(e){status('Nicht bestätigt: '+e.message);return false;}finally{busy=false;}}
async function start(backend){store=E2.create(backend);let r=await store.room(room);if(!r){await store.createRoom({room,leader:actor,writer});r=await store.room(room);}if(r.writer!==writer||r.state.leader!==actor||r.frozen)throw Error('invalid fixture writer');
const setup=async(kind,fields)=>{const v=await store.room(room);const result=await store.commit(room,writer,actor,{intentId:nextId(),room,actor,epoch:v.state.epoch,basisSeq:v.state.seq,fight,kind,...fields});if(!result.receipt.ok)throw Error(result.receipt.error);};
if(!r.state.fight&&r.state.seq===0)await setup('start',{decider:actor,turnToken:'fixture_turn'});r=await store.room(room);if(r.state.fight?.id!==fight)throw Error('unexpected fixture');if(!Object.hasOwn(r.state.fight.npcs,'fixture_npc'))await setup('npc_register',{target:'fixture_npc',hp:10,max:10,fields:{name:'Testgegner',ac:12}});r=await store.room(room);adapter=UI.bind({store,room,actor,writer,nextId});project(r.state);paint();status('Bereit – isolierter Teststand');}
// Expose only in this test build so the exact browser script can be executed in VM tests.
globalThis.FC_NPC_TEST=Object.freeze({start,action:(t,a)=>XA.npcHp(t,a),view:()=>structuredClone(S.combat)});
document.getElementById('npcs').addEventListener('click',e=>{const t=e.target.closest('[data-act="npcHp"]');if(t)XA.npcHp(t,t.dataset.arg);});
if(globalThis.indexedDB)IDB.open(indexedDB,'fablecrown-aplus-npc-test-only-v1').then(start).catch(e=>status('Teststart blockiert: '+e.message));else status('IndexedDB nicht verfügbar – kein Schreibfallback.');
})();`;
if(/<\/script/i.test(js))throw Error('unsafe inline script');new (require('node:vm').Script)(js);
fs.writeFileSync(out,'<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fablecrown A+ – isolierter TP-Test</title><h1>Fablecrown A+ – isolierter TP-Test</h1><p>Nur Testdaten. Keine echten Spielstände, keine Netzwerkverbindung, keine alte Speicherlogik.</p><p id="status" role="status">Initialisierung</p><main id="npcs"></main><script>'+js+'</script></html>');
