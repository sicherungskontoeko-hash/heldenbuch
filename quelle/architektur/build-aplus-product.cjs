'use strict';
// Full ORIGINAL UI, internal build only. Never writes a distributable app.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const out=process.argv[2];if(!out||path.basename(out)!=='aplus-product-test.html')throw Error('explicit aplus-product-test.html output required');
const source=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
let html=source('../app/Heldenbuch.html');
function replace(a,b){if(html.split(a).length!==2)throw Error('source anchor not unique: '+a.slice(0,110));html=html.replace(a,()=>b);}
function hook(a,b){replace(a,a+b);}
const modules=['area','blight','combat-adapter','e2','hero-adapter','idb','item-cost','kernel','npc','private','structure','table','turn'].map(n=>`modules['./aplus-${n}.cjs']=function(require,module,exports){\n${source('aplus-'+n+'.cjs')}\n};`).join('\n');
// Forbid any external traffic, even if a legacy view tries to start it.
replace('<title>Fablecrown</title>','<title>Fablecrown – A+ interner Test</title><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; connect-src \'none\'; worker-src \'none\'; form-action \'none\'; base-uri \'none\'">');
// Refuse the document before any product script runs on a different origin.
hook(`</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'">`,`<script>if(!(location.href==='about:blank'&&globalThis.FC_APLUS_TEST_BACKEND)&&!(location.protocol==='http:'&&location.hostname==='127.0.0.1'&&location.pathname.endsWith('/aplus-product-test.html'))){document.write('<p>Interner Testbuild: nur in isolierter Testumgebung öffnen.</p><plaintext hidden>');}</script>`);
// Remove normal app boot (character storage, network, vault, and resume) entirely.
const boot=html.indexOf('(async function boot() {'),end=html.indexOf('/* Leerlauf: Monsterbilder',boot);if(boot<0||end<0)throw Error('boot anchor missing');
const bridge=source('aplus-product-bridge.js');
const bootcode=`const FC_AP=(function(){'use strict';const modules=Object.create(null),cache=Object.create(null);${modules}\nfunction load(n){if(!Object.hasOwn(modules,n))throw Error('unknown A+ module '+n);if(!Object.hasOwn(cache,n)){const m=cache[n]={exports:{}};try{modules[n](load,m,m.exports);}catch(e){delete cache[n];throw e;}}return cache[n].exports;}\n${bridge}\n})();\nFC_AP.boot();\n`;
html=html.slice(0,boot)+bootcode+html.slice(end);
// Reuse actual handler input parsing. Branch only at the semantic mutation boundary.
for(const [a,b] of [
 ['fightStart: () => {','return FC_AP.start();'],['fightGo: () => {','return FC_AP.begin();'],['fightEnd: () => {','return FC_AP.end();'],['turnEnd: () => {','return FC_AP.advance();'],['fightReset: () => {','return FC_AP.reset();'],
 ["if(!npcKnownHp(x)||!['dmg','heal'].includes(mode)||n===null)return false;const y=npcHpDelta(x,n,mode)",null],
 ['if(!rows?.length)return encWarn();if(!encInsert(rows,E.name,encOpts()))return false;S.modal=null;',null],
 ['const e={id:effUid(),name,cond:condK,src,tgt,left,at:v(\'effAt\')===\'end\'?\'end\':\'start\',conc,save:ab?{ab,dc,when:v(\'effWhen\')===\'start\'?\'start\':\'end\'}:null,t:Date.now()};','return FC_AP.addEffect(e);'],
 ]){if(b!==null)hook(a,b);}
replace("if(!npcKnownHp(x)||!['dmg','heal'].includes(mode)||n===null)return false;const y=npcHpDelta(x,n,mode)","if(!npcKnownHp(x)||!['dmg','heal'].includes(mode)||n===null)return false;return FC_AP.hp(a,mode,n);const y=npcHpDelta(x,n,mode)");
replace('if(!rows?.length)return encWarn();if(!encInsert(rows,E.name,encOpts()))return false;S.modal=null;','if(!rows?.length)return encWarn();return FC_AP.addNpcs(rows,E.name,encOpts());if(!encInsert(rows,E.name,encOpts()))return false;S.modal=null;');
replace("S.modal=null;$('#modal').hidden=true;const effects=(c.effects||[]).map(x=>x.id===a?{...x,tgt:tg,left}:x)","return FC_AP.editEffect(a,tg,left);S.modal=null;$('#modal').hidden=true;const effects=(c.effects||[]).map(x=>x.id===a?{...x,tgt:tg,left}:x)");
replace("if(!e)return; S.modal = null; $('#modal').hidden = true; effSave({ effects:","if(!e)return;return FC_AP.removeEffect(a); S.modal = null; $('#modal').hidden = true; effSave({ effects:");
// Route manual counters through the actual original rules on a detached candidate.
// No legacy commit or log publication from inside the private transaction.
for(const act of ['pip','resUse','pool']){
 const pattern=new RegExp('    '+act+':\\s*\\(\\)\\s*=>\\s*\\{([\\s\\S]*?)\\},\\n(?=    [A-Za-z0-9_]+:)','g');
 const matches=[...html.matchAll(pattern)];if(matches.length!==1)throw Error('resource anchor not unique: '+act);
 const original=matches[0][0];let body=matches[0][1];
 if(act==='pool')body=body.replace(/pushLog\(\{ label: 'Pool ausgegeben',[^;]+\); commit\(\);/,'return true;');
 else body=body.replace('commitChar(ch);','return true;');
 if(!body.includes('return true;')||/commit(?:Char)?\(|pushLog\(/.test(body))throw Error('unhandled resource side effect: '+act);
 // Capture inputs synchronously at the UI boundary; IDB callbacks may run later.
 const capture=act==='pool'?"const raw=document.getElementById('pool_'+arg)?.value,owner=t.dataset.owner;":act==='resUse'?"const delta=t.dataset.d;":"";
 if(act==='pool')body=body.replace("document.getElementById('pool_'+arg)?.value","raw").replaceAll('t.dataset.owner','owner');
 if(act==='resUse')body=body.replace('t.dataset.d','delta');
 if(/document\.|t\.dataset/.test(body))throw Error('uncaptured resource input: '+act);
 replace(original,'    '+act+': () => {'+capture+'return FC_AP.resource(ch=>{'+body+'});},\n');
}
const toggle="if(!['a','b','r'].includes(a))return;const st = turnSt(ch); if (a === 'a') st.a = st.a >= st.aMax ? 0 : st.aMax; else st[a] = st[a] ? 0 : 1; commit(); openTurnPicker(a);";
replace(toggle,"if(!['a','b','r'].includes(a))return;return FC_AP.toggleAction(a,ch=>{"+toggle.slice(0,toggle.indexOf('commit();'))+"return true;});");
replace("setMyInit(+v); pushLog({ label: 'Initiative (eingetragen)', total: +v, detail: 'von Hand', share: true });","return FC_AP.initiative(+v,false);");
hook('initAway: () => {','return FC_AP.initiative(0,true);');
// The co-located turn reset is atomic; never run the old asynchronous reset/commit.
replace("if (mine && !wasMyTurn && S.chars[S.cur] && typeof turnReset === 'function') { const me = S.chars[S.cur]; setTimeout(() => { turnReset(me); if (S.chars[S.cur] === me) commit(); }, 0); }","/* A+ test: co-located private turn reset commits with the room; remote and automated actions remain blocked. */");
// The original reset is executed only on the detached candidate in the local
// multi-record transaction. Never swallow a missing side effect or schedule undo.
replace("if (!keepReaction && typeof startOfTurn === 'function') { try { startOfTurn(ch); } catch (e) {} }","if (!keepReaction && typeof startOfTurn === 'function') { if(FC_AP.inReset())startOfTurn(ch);else {try { startOfTurn(ch); } catch (e) {}} }");
replace("if (!keepReaction && typeof turnMark === 'function') setTimeout(() => turnMark(ch), 40);","if (!keepReaction && typeof turnMark === 'function' && !FC_AP.inReset()) setTimeout(() => turnMark(ch), 40);");
hook('function pushLog(e) {',"if(FC_AP.inReset())throw Error('Zugbeginn-Protokoll noch nicht integriert');");
hook('function effConcEnd(spellId, effectId) {',"if(FC_AP.inReset())throw Error('Konzentrationsende noch nicht integriert');");
// Block all unsupported handlers at the event boundary and every known old writer.
hook('const act = t.dataset.act, arg = t.dataset.arg, path = t.dataset.path, ch = cur();','if(!FC_AP.allowed(t)){ev.preventDefault();return;}');
for(const a of ['function persist(kind, id) {','function lsSet(keys) {','async function connectDb() {','function joinCamp(v, silent) {','function queueMe() {','async function writeMe() {','async function saveMeta(patch) {','function hpSaveCombat(c,changes){','function hpPrepareEffects(previous,c,cause=null,turn=null){','async function saveCombat(c) {','function chrTx(db,intent=null,init=false){','function atomicStage(keys){'])hook(a,"throw Error('legacy writer disabled in A+ product test');");
// Do not write legacy resume/character defaults or register the legacy SW.
hook('function resumeSave() {','return;');
replace("if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)","if (false && 'serviceWorker' in navigator && /^https?:/.test(location.protocol)");
replace('let first = false; try { first = !localStorage.getItem(\'hb_sample_done\') && !Object.keys(S.chars).length; }','let first = false; try { first = false; }');
// The full product script remains a single valid script after modification.
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);
fs.writeFileSync(out,html);
