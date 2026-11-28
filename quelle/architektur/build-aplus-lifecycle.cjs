'use strict';
const fs=require('node:fs'),path=require('node:path');
const out=process.argv[2];if(!out||path.basename(out)!=='aplus-lifecycle-test.html')throw Error('explicit isolated output required');
const source=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const names=['area','blight','e2','hero-adapter','idb','item-cost','kernel','npc','private','structure','table','turn','ui-lifecycle'];
const modules=names.map(n=>`modules['./aplus-${n}.cjs']=function(require,module,exports){\n${source('aplus-'+n+'.cjs')}\n};`).join('\n');
const app=source('../app.js');
// Preserve the real product action IDs and button labels. The product handlers
// themselves are NOT loaded: each formerly called saveCombat (legacy writer).
const actions={fightStart:'Kampf beginnen',fightGo:'Ersten Zug starten',fightEnd:'Kampf beenden'};
for(const [id,label] of Object.entries(actions))if(!app.includes(id+': () =>')||!new RegExp('data-act="'+id+'"[^\\n]*>'+label+'<').test(app))throw Error('legacy lifecycle action changed '+id);
const js=`(()=>{'use strict';const modules=Object.create(null),cache=Object.create(null);${modules}
function load(name){if(!Object.hasOwn(modules,name))throw Error('module unavailable: '+name);if(!Object.hasOwn(cache,name)){const m=cache[name]={exports:{}};try{modules[name](load,m,m.exports);}catch(e){delete cache[name];throw e;}}return cache[name].exports;}
const E2=load('./aplus-e2.cjs'),IDB=load('./aplus-idb.cjs'),UI=load('./aplus-ui-lifecycle.cjs');
const room='lifecycle_fixture',actor='fixture_sl',writer='fixture_writer',book='fixture_book';
const $=id=>document.getElementById(id),nextId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
let state,adapter,busy=false;function paint(){const f=state.fight;$('fight').textContent=f?'Kampf '+f.id+' | '+(f.initiative.started?'Runde '+f.round+' | '+f.initiative.current:'Vorbereitung')+' | TP '+f.npcs.fixture_npc.hp+'/10':'Kein aktiver Kampf';$('chronik').textContent=Object.values(state.books[book]||{}).map(n=>n.text).join('\\n');$('fightStart').disabled=!!f;$('fightGo').disabled=!f||f.initiative.started;$('fightEnd').disabled=!f;$('npcDamage').disabled=!f;$('npcHeal').disabled=!f;}
async function start(backend){const store=E2.create(backend);let r=await store.room(room);if(!r){await store.createRoom({room,leader:actor,writer});r=await store.room(room);}if(r.writer!==writer||r.state.leader!==actor||r.frozen)throw Error('invalid fixture authority');state=r.state;adapter=UI.bind({store,room,actor,writer,book,nextId});paint();$('status').textContent='Bereit';}
async function action(id){if(!adapter||busy)return false;busy=true;try{const raw=$('amount').value;const result=await adapter(state,id,/^[0-9]+$/.test(raw)?Number(raw):NaN);state=result.state;paint();$('status').textContent=result.receipt.ok?'Dauerhaft gespeichert (Seq '+state.seq+')':'Abgelehnt: '+result.receipt.error;return result.receipt.ok;}catch(e){$('status').textContent='Nicht bestätigt: '+e.message;return false;}finally{busy=false;}}
for(const id of ['fightStart','fightGo','fightEnd','npcDamage','npcHeal'])$(id).addEventListener('click',()=>action(id));
globalThis.FC_LIFECYCLE_TEST=Object.freeze({start,action,view:()=>structuredClone(state)});
if(globalThis.indexedDB)IDB.open(indexedDB,'fablecrown-aplus-lifecycle-test-only-v1').then(start).catch(e=>$('status').textContent='Teststart blockiert: '+e.message);})();`;
if(/<\/script/i.test(js))throw Error('unsafe inline script');new(require('node:vm').Script)(js);
fs.writeFileSync(out,'<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fablecrown A+ – isolierter Kampflebenszyklus</title><h1>Isolierter Kampflebenszyklus</h1><p>Nur Testdaten. Keine echte Spielrunde, keine alte Chronik oder Speicherlogik.</p><p id="status" role="status">Initialisierung</p><p id="fight"></p>'+Object.entries(actions).map(([id,label])=>'<button id="'+id+'" data-act="'+id+'" disabled>'+label+'</button>').join('')+'<p><label>TP-Betrag <input id="amount" value="3" inputmode="numeric"></label> <button id="npcDamage" disabled>Schaden</button> <button id="npcHeal" disabled>Heilen</button></p><h2>Bestätigte Chronik</h2><pre id="chronik"></pre><script>'+js+'</script></html>');
