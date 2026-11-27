/* MAX-03: deterministic overflow, byte boundaries, manifest hydration, backup/migration.
   Actual production functions, simulated transport and storage. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const disk=new Map(),warnings=[],writes=[];let sub=null,opsCb=null;
const ctx=vm.createContext({console,crypto:webcrypto,TextEncoder,COND:{},setTimeout,clearTimeout,localStorage:{get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},bannerToast:(...x)=>warnings.push(x),paintCamp:()=>{},initCall:()=>true,writes,subCb:f=>{sub=f;return()=>{}},opCb:f=>{opsCb=f;return()=>{}}});
vm.runInContext(cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch')+'\n'+`const DB={doc:()=>({set:async x=>writes.push(x),onSnapshot:subCb}),hpTransactions:()=>({doc:()=>({set:async()=>{},delete:async()=>{}}),onSnapshot:opCb})};let UID='ua',S={camp:'audit',combat:null};`+'\n'+cut(read('app.js'),'let combatUnsub =','function setMyInit('),ctx);
const run=s=>vm.runInContext(s,ctx);let n=0;function T(label,s){assert(run(s),label);console.log('✔ '+label);n++;}
run(`const id=n=>n.toString(16).padStart(32,'0');const base={id:'k1',active:true,round:1,turn:null,npcs:[{id:'n1',name:'A',hp:10000,hpMax:10000}],effects:[],rev:1,w:'ub'};const one=hpTxMake(base,[{target:'n1',kind:'delta',value:-1}],id(1));const mk=(i)=>({...one,id:id(i),clock:i});const pre=Array.from({length:2047},(_,i)=>mk(i+1));const left=[...pre,mk(2048)],right=[...pre,mk(2049)],both=hpTxUnion(left,right);const projected=hpTxProject(base,both),wire=hpWire(projected);`);
T('Original MAX-03: beide unabhängigen Buchungen jenseits 2048 bleiben erhalten',`both.length===2049&&projected.npcs[0].hp===7951`);
T('Segmentformat überträgt 2049 Operationen ohne Abschneiden',`wire.hpSegments.length>=2&&wire.hpSegments.flat().length===2049&&validateCombatDoc(true,wire).doc.hpOps.length===2049`);
T('Jedes einzelne Segment hält Anzahl und UTF-8-Bytegrenze ein',`wire.hpSegments.every(s=>s.length<=HP_TX_LIMIT&&hpBytes(s)<=HP_TX_BYTES)`);
T('Historisches übergrosses Einzelsegment bleibt ungültig',`!validateCombatDoc(true,{...base,hpOps:both}).ok`);
T('Doppelte IDs über Segmentgrenzen und gemischte Formate werden abgewiesen',`!validateCombatDoc(true,{...base,hpSegments:[left.slice(0,1),left.slice(0,1)]}).ok&&!validateCombatDoc(true,{...wire,hpOps:[one]}).ok`);
T('Grosse Segmente nach Byte- statt Anzahlgrenze getrennt',`(()=>{let many=Array.from({length:100},(_,i)=>({target:'t'+i,hp:100,max:100,kind:'delta',value:-1}));let x=hpTxValidate({id:id(1),clock:1,changes:many});let ops=Array.from({length:200},(_,i)=>({...x,id:id(i+1),clock:i+1}));let segments=hpTxSegments(ops);return segments.length>1&&segments.flat().length===200&&segments.every(s=>hpBytes(s)<=HP_TX_BYTES)})()`);
run(`const bigOps=Array.from({length:9000},(_,i)=>mk(i+1));const bigState=hpTxProject({...base,id:'k2',rev:2},bigOps);const bigWire=hpWire(bigState);const decoded=validateCombatDoc(true,bigWire).doc;`);
T('Grosses Journal wird durch segmentierte Manifest-IDs referenziert',`!!bigWire.hpManifest&&!bigWire.hpOps&&!bigWire.hpSegments&&bigWire.hpManifest.flat().length===9000&&hpBytes(bigWire)<HP_WIRE_BYTES`);
T('Doppelte IDs im Manifest werden abgewiesen',`!validateCombatDoc(true,{...base,hpManifest:[[one.id],[one.id]]}).ok`);
run(`subCombat();`);sub({exists:true,data:()=>run('bigWire')});
T('Unvollständiger Kampf-Snapshot wird nicht aktiviert',`S.combat===null&&hpAwaitSnapshot.id==='k2'`);
T('Während Hydrierung werden neue Buchungen nicht akzeptiert',`!hpSaveCombat({...base,id:'k2'},[{target:'n1',kind:'delta',value:1}])`);
function send(from,to){const list=run(`bigOps.slice(${from},${to})`);opsCb({docs:list.map(x=>({id:x.id,data:()=>x}))});}
send(0,4500);
T('Teilweise empfangene Segmente bleiben gespeichert, Kampf noch nicht aktiv',`S.combat===null&&hpAwaitSnapshot.id==='k2'&&hpLocalOps('camp/audit/hp/k2/ops').length===4500`);
send(4500,9000);
T('Nach vollständigem Empfang wird exakt der Sollzustand hergestellt',`S.combat.id==='k2'&&S.combat.npcs[0].hp===1000&&S.combat.hpOps.length===9000&&!hpAwaitSnapshot`);
T('Empfangene Operationen sind dauerhaft vorhanden',`hpLocalOps('camp/audit/hp/k2/ops').length===9000`);
send(0,10);T('Erneute Zustellung verändert keine TP',`S.combat.npcs[0].hp===1000&&S.combat.hpOps.length===9000`);
run(`hpStop();S.combat=null;S.combatRemote=null;S.combatPend=null;`);sub({exists:true,data:()=>run('bigWire')});
T('Wiederanmeldung mit vorhandenem Journal benötigt keinen erneuten Voll-Empfang',`S.combat.id==='k2'&&S.combat.npcs[0].hp===1000&&S.combat.hpOps.length===9000`);
T('Alte, unsegmentierte Sicherung bleibt lesbar',`validateCombatDoc(true,{...base,hpProtocol:2,hpOps:[one]}).ok`);
T('Offene lokale Buchung wird beim bestätigten Kampfabschluss nicht entfernt',`(()=>{let scope='camp/audit/hp/k2/ops',op=mk(9001),key=hpDiskPrefix(scope)+op.id;localStorage.setItem(key,JSON.stringify({op,ack:false}));hpConfirmClosed({id:'k3',active:true,hpClosed:'k2',w:'other'});return !!localStorage.getItem(key)&&hpLocalOps(scope).length===1})()`);
console.log(n+'/'+n+' bestanden');
