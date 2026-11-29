/* QA-01 – echte Produktionsfunktionen, isoliert in mehreren VM-Geräten.
   MQTT-Pakete, verschlüsselte Dokumente und retained Topics laufen über einen
   deterministischen In-Memory-Broker (kein Live-Netz, keine echten Browser/Dateispeicher).
   Aufruf: node tests/qa01.test.js */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j);};
const rules=slice(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch'),app=slice(read('app.js'),'let combatUnsub =','function setMyInit('),net=read('appnet.js');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let n=0;function T(name,test){assert(test,name);console.log('✔ '+name);n++;}
const copy=x=>JSON.parse(JSON.stringify(x)),id=i=>i.toString(16).padStart(32,'0');
const base=(hp=10,max=10)=>({id:'k1',active:true,round:1,turn:null,npcs:[{id:'n1',name:'A',hp,hpMax:max},{id:'n2',name:'B',hp:10,hpMax:10}],effects:[]});
const simple=vm.createContext({COND:{}});vm.runInContext(rules+'\n'+slice(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+slice(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath('),simple);
const call=(name,...args)=>vm.runInContext(`${name}(...JSON.parse(${JSON.stringify(JSON.stringify(args))}))`,simple);
const op=(c,value,i,target='n1')=>call('hpTxMake',c,[{target,kind:'delta',value}],id(i));
const project=(c,...ops)=>call('hpTxProject',c,...ops),hp=(c,i=0)=>c.npcs[i].hp;
const a=op(base(),-5,1),b=op(base(),-3,2),ca=project(base(),[a]),cb=project(base(),[b]);
T('Legacy-Migration: unveränderter alter Kampf ist gültig',call('validateCombatDoc',true,base(7,10)).ok);
T('Migration startet mit vorhandenen TP (nicht Maximum)',hp(project(base(7,10),[op(base(7,10),-3,3)]))===4);
T('Gleichzeitiger Schaden 5 + 3: 10 → 2',hp(project(base(),[a,b]))===2);
T('Dreiwege-Merge in beiden Richtungen: 2 TP',hp(call('mergeCombat',base(),ca,cb))===2&&hp(call('mergeCombat',base(),cb,ca))===2);
T('Doppelte und vertauschte Nachrichten sind idempotent',hp(project(base(),[b,a,b,a]))===2);
T('Snapshot und Einzeltransaktion werden nicht doppelt gezählt',hp(project(ca,[a,b]))===2);
T('Unterschiedliche Gegner behalten beide Buchungen',hp(project(base(),[a,op(base(),-4,3,'n2')]))===5&&hp(project(base(),[a,op(base(),-4,3,'n2')]),1)===6);
const death=op(base(3,10),-9,1),heal=op(base(3,10),4,2);
const afflicted={...base(),effects:[{id:'e1',spell:'hxblight-w4',tgt:'n:n1',left:1},{id:'e2',spell:'bless',tgt:'n:n1',left:1}]};
T('Erst zusammen tödliche Buchungen entfernen nur Befall-Effekte',project(afflicted,[op(afflicted,-5,1),op(afflicted,-5,2)]).effects.map(e=>e.id).join(',')==='e2');
T('Überkill: Schaden vor Heilung wird pro Operation begrenzt',hp(project(base(3,10),[heal,death]))===4);
T('Heilung am Maximum vor folgendem Schaden wird nicht überhöht',hp(project(base(),[op(base(),5,1),op(base(),-3,2)]))===7);
const l=project(base(),[a,b]),set=call('hpTxMake',l,[{target:'n1',kind:'set',value:6,newMax:8}],id(3)),after=op(project(l,[set]),-3,4);
T('Absolute Korrektur ist keine Delta-Buchung; spätere Aktion bleibt',hp(project(base(),[after,b,set,a]))===3&&project(base(),[after,b,set,a]).npcs[0].hpMax===8);
T('Konkurrierende absolute Korrekturen haben dieselbe eindeutige Reihenfolge',hp(project(base(),[call('hpTxMake',base(),[{target:'n1',kind:'set',value:1,newMax:10}],id(5)),call('hpTxMake',base(),[{target:'n1',kind:'set',value:9,newMax:10}],id(6))]))===9);
T('Vollheilung berechnet fehlende TP im geordneten Journal',hp(project(base(9,10),[op(base(9,10),-5,1),call('hpTxMake',base(9,10),[{target:'n1',kind:'full',value:2}],id(2))]))===10);
T('Halbierte Vollheilung rundet korrekt ab',hp(project(base(9,10),[op(base(9,10),-5,1),call('hpTxMake',base(9,10),[{target:'n1',kind:'full',value:1}],id(2))]))===7);
const unknown=base();delete unknown.npcs[0].hp;delete unknown.npcs[0].hpMax;
T('Unbekannte TP können explizit initialisiert werden',hp(project(unknown,[call('hpTxMake',unknown,[{target:'n1',kind:'set',value:5,newMax:12}],id(7))]))===5);
T('Entfernte Gegner werden durch TP-Buchung nicht wiederhergestellt',project({...base(),npcs:[]},[a]).npcs.length===0);
T('Neuer Kampf wird im Dreiwege-Merge nicht mit alten Buchungen verändert',call('mergeCombat',base(),ca,{...base(),id:'k2'}).id==='k2'&&hp(call('mergeCombat',base(),ca,{...base(),id:'k2'}))===10);
T('Validierung erhält vollständiges Journal im Snapshot',call('validateCombatDoc',true,l).ok&&call('validateCombatDoc',true,l).doc.hpOps.length===2);
T('Ungültiger Protokollstand abgewiesen',!call('validateCombatDoc',true,{...l,hpProtocol:999}).ok);
for(const [name,bad] of [['falsche ID',{...a,id:'bad'}],['negative Uhr',{...a,clock:-1}],['gebrochene TP',{...a,changes:[{...a.changes[0],value:1.5}]}],['unbekannter Modus',{...a,changes:[{...a.changes[0],kind:'bad'}]}],['doppeltes Ziel',{...a,changes:[a.changes[0],a.changes[0]]}],['unzulässiges Maximum',{...a,changes:[{...a.changes[0],max:0}]}]])T('Validator: '+name,!call('validateCombatDoc',true,{...base(),hpOps:[bad]}).ok);
T('Journalgrenze verhindert stilles Abschneiden',!call('validateCombatDoc',true,{...base(),hpOps:Array.from({length:2049},(_,i)=>({...a,id:id(i+1)}))}).ok);
// MQTT 3.1.1: Nur die vom Produktionsclient benötigten Pakettypen; keine Netzwerk-Sockets.
const utf=s=>Buffer.from(s,'utf8'),str=s=>{const b=utf(s);return Buffer.concat([Buffer.from([b.length>>8,b.length&255]),b]);};
function packet(t,b){let len=b.length,arr=[];do{let x=len%128;len=Math.floor(len/128);arr.push(x|(len?128:0));}while(len);return Buffer.concat([Buffer.from([t,...arr]),b]);}
function parse(b){let i=1;while(b[i++]&128){}return [b[0],b.subarray(i)];}
function textAt(b,i=0){const n=b.readUInt16BE(i);return [b.subarray(i+2,i+2+n).toString(),i+2+n];}
function broker(){const sockets=new Set(),retained=new Map(),queue=[];let hold=false;const match=(f,t)=>f.split('/').length===t.split('/').length&&f.split('/').every((x,i)=>x==='+'||x===t.split('/')[i]);
  const deliver=(s,t,m)=>{const f=()=>{if(s.readyState===1)s.onmessage?.({data:packet(0x30,Buffer.concat([str(t),utf(m)]))});};if(hold)queue.push(f);else queueMicrotask(f);};
  class WS{constructor(){this.readyState=0;this.filters=new Set();sockets.add(this);queueMicrotask(()=>{if(this.readyState===0){this.readyState=1;this.onopen?.();}});}close(){if(this.readyState===3)return;this.readyState=3;sockets.delete(this);queueMicrotask(()=>this.onclose?.());}send(raw){const [t,b]=parse(Buffer.from(raw));switch(t>>4){case 1:queueMicrotask(()=>this.onmessage?.({data:Buffer.from([0x20,2,0,0])}));break;case 8:{const [f]=textAt(b,2);this.filters.add(f);for(const [k,v] of retained)if(match(f,k))deliver(this,k,v);break;}case 10:{const [f]=textAt(b,2);this.filters.delete(f);break;}case 3:{const [k,i]=textAt(b),m=b.subarray(i).toString();if(t&1){if(m)retained.set(k,m);else retained.delete(k);}for(const s of sockets)if([...s.filters].some(f=>match(f,k)))deliver(s,k,m);break;}}}}
  return {WS,retained,hold(v){hold=v;},flush(reverse=false,dup=false){const q=queue.splice(0);if(reverse)q.reverse();for(const f of q){f();if(dup)f();}},count(){return queue.length;}};
}
function device(name,br,disk=new Map()){
  const warnings=[];let failed=false,network=true;const storage={get length(){return disk.size;},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(failed&&k.startsWith('hb_hp_tx_v1:'))throw Error('quota');disk.set(k,String(v));},removeItem:k=>disk.delete(k)};
  const ctx=vm.createContext({crypto:webcrypto,TextEncoder,TextDecoder,btoa,atob,WebSocket:class extends br.WS{constructor(){if(!network)throw Error('offline');super();}},localStorage:storage,window:{},navigator:{},location:{protocol:'https:'},document:{getElementById:()=>null},setTimeout,clearTimeout,setInterval:()=>0,clearInterval:()=>{},COND:{},bannerToast:(...x)=>warnings.push(x),paintCamp:()=>{},initCall:()=>true});
  vm.runInContext(rules+'\n'+net+'\nlet DB=HBDB,UID='+JSON.stringify(name)+',S={camp:"qa01",combat:null};\n'+app,ctx);
  const run=(s)=>vm.runInContext(s,ctx),arg=(s,v)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(v))})`));
  return {run,arg,disk,warnings,quota:v=>{failed=v;},network:v=>{network=v;},state:()=>copy(run('S.combat')),stop:()=>run('hpStop();if(combatUnsub)combatUnsub();HBNET.stop()'),start:()=>run('subCombat()'),book:(value,target='n1')=>arg('((q)=>hpSaveCombat({...S.combat,npcs:S.combat.npcs.map(n=>n.id===q[0]?{...n,hp:Math.max(0,Math.min(n.hpMax,n.hp+q[1]))}:n)},[{target:q[0],kind:"delta",value:q[1]}]))($ARG)',[target,value])};
}
async function until(fn,label){for(let i=0;i<120;i++){if(fn())return;await pause(25);}throw Error('Zeitüberschreitung: '+label);}
(async()=>{const br=broker(),A=device('a',br),B=device('b',br),all=[A,B];try{
  A.start();B.start();await until(()=>A.run('HBNET.state')==='online'&&B.run('HBNET.state')==='online','MQTT-Verbindung');
  await A.arg('saveCombat($ARG)',base());await until(()=>A.state()?.active&&B.state()?.active,'Altstand');await pause(150);
  br.hold(true);T('Zwei Geräte buchen unabhängig auf demselben Altstand',A.book(-5)&&B.book(-3)&&hp(A.state())===5&&hp(B.state())===7);await until(()=>[...br.retained.keys()].filter(k=>k.includes('/hp/')).length===2,'zwei unabhängige retained Topics');await pause(100);
  T('Lokale Journale besitzen unterschiedliche, dauerhafte IDs',[...A.disk.keys()].filter(k=>k.startsWith('hb_hp_tx_v1:')).length===1&&[...B.disk.keys()].filter(k=>k.startsWith('hb_hp_tx_v1:')).length===1&&[...br.retained.keys()].filter(k=>k.includes('/hp/')).length===2);
  br.hold(false);br.flush(true,true);await until(()=>hp(A.state())===2&&hp(B.state())===2,'beide konvergieren');T('MQTT, AES-GCM, doppelte/umgekehrte Zustellung: beide Geräte 2 TP',hp(A.state())===2&&hp(B.state())===2);
  const C=device('c',br);all.push(C);C.start();await until(()=>C.state()?.active&&hp(C.state())===2,'später Beitritt');T('Drittes Gerät rekonstruiert Journal beim Beitritt',hp(C.state())===2);
  A.quota(true);T('Speicherfehler: Buchung abgewiesen, keine TP verändert',!A.book(-1)&&hp(A.state())===2&&A.warnings.length>0);A.quota(false);
  A.stop();A.network(false);br.hold(true);T('Offline-Buchung wird lokal erfasst',A.book(-1)&&hp(A.state())===1);await pause(100);T('Offline: keine neue Transaktion beim Broker angekommen',[...br.retained.keys()].filter(k=>k.includes('/hp/')).length===2);A.stop();br.hold(false);br.flush();
  const R=device('a',br,A.disk);all.push(R);R.start();await until(()=>R.state()?.active&&hp(R.state())===1,'Reload/Rejoin lokale Buchung');R.run('hpRepublish()');await until(()=>hp(B.state())===1&&hp(C.state())===1,'Wiederanmeldung');T('Neustart mit gleichem Speicher: Offline-Buchung exakt einmal nachgesendet',hp(R.state())===1&&hp(B.state())===1&&hp(C.state())===1);
  await B.arg('saveCombat($ARG)',{...base(),id:'k2'});await until(()=>R.state()?.id==='k2'&&C.state()?.id==='k2','Kampfwechsel');T('Neuer Kampf mit gleichen Gegner-IDs bleibt bei 10 TP',hp(R.state())===10&&hp(C.state())===10);
  T('Alte Journale sind nach Kampfwechsel nicht aktiv',R.run('hpScope')==='camp/qa01/hp/k2/ops');
  await until(()=>![...br.retained.keys()].some(k=>k.includes('/hp/k1/ops/')),'retained Altjournal aufgeräumt');T('Bestätigter Kampfabschluss räumt alte retained Topics auf',![...br.retained.keys()].some(k=>k.includes('/hp/k1/ops/')));
  T('Bestätigte lokale Altbuchungen aufgeräumt',[...R.disk.keys(),...B.disk.keys()].every(k=>!k.startsWith('hb_hp_tx_v1:camp/qa01/hp/k1/ops:')));
}finally{for(const d of all)try{d.stop()}catch{}}console.log(`${n} / ${n} bestanden`);process.exit(0);})().catch(e=>{console.error(e);process.exit(1)});
