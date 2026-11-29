'use strict';
/* R108-05 Rest: wird eine wiederverwendete Alt-ID lokal neu vergeben, folgen Zug-, Effekt- und
   Erinnerungsverweise der neuen ID – auf dem SL-Gerät und auf dem empfangenden Gerät. Journal unverändert.
   Aufruf: node tests/dev198-r108-05-refs.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../rules.js'),'utf8');
const ctx=vm.createContext({console,COND:{},assert});
vm.runInContext(src.slice(src.indexOf('const NV_BAD ='),src.indexOf('/* ---------- Kampfrausch'))+`
const id=n=>n.toString(16).padStart(32,'0');let ok=0;const T=(name,f)=>{f();ok++;console.log('✔ '+name);};
const base={id:'k',active:true,round:1,turn:null,npcs:[{id:'n1',name:'A',hp:10,hpMax:10},{id:'n9',name:'B',hp:7,hpMax:7}]};
const dmg=hpTxMake(base,[{target:'n1',kind:'delta',value:-5}],id(1));
const old=hpTxProject(base,[dmg]);
const exit=hpTxMake(old,[],id(2),[],null,null,['n1']);
const absent=hpTxProject({...old,npcs:[old.npcs[1]]},[exit]);
const doc={...absent,npcs:[{id:'n1',name:'A',hp:10,hpMax:10},absent.npcs[0]],turn:'n:n1',
  effects:[{id:'e1',name:'Gift',tgt:'n:n1',src:'n:n9'},{id:'e2',name:'Segen',tgt:'n:n9',src:'n:n1'},{id:'e3',name:'Held',tgt:'p:u1'}],
  rem:[{id:'r1',tgt:'n:n1',eff:'e1',ab:'con',dc:12},{id:'r2',tgt:'n:n9',ab:'wis',dc:10},{id:'r3',ab:'dex',dc:11}]};
const sl=hpTxProject(doc);const nid=sl.npcs.find(n=>n.name==='A').id;
T('neue ID vergeben, 10 TP',()=>{assert.notEqual(nid,'n1');assert.equal(sl.npcs.find(n=>n.id===nid).hp,10);});
T('Zug folgt der neuen ID',()=>assert.equal(sl.turn,'n:'+nid));
T('Effektziel und -quelle folgen, andere bleiben',()=>assert.deepEqual(sl.effects.map(e=>[e.id,e.tgt,e.src]),[['e1','n:'+nid,'n:n9'],['e2','n:n9','n:'+nid],['e3','p:u1',undefined]]));
T('Erinnerung folgt, andere unverändert',()=>assert.deepEqual(sl.rem,[{id:'r1',tgt:'n:'+nid,eff:'e1',ab:'con',dc:12},{id:'r2',tgt:'n:n9',ab:'wis',dc:10},{id:'r3',ab:'dex',dc:11}]));
T('Journal unverändert',()=>assert.equal(JSON.stringify(sl.hpOps),JSON.stringify(absent.hpOps)));
T('idempotent',()=>assert.equal(JSON.stringify(hpTxProject(sl)),JSON.stringify(sl)));
const remote=hpTxProject(validateCombatDoc(true,JSON.parse(JSON.stringify(hpWire(sl)))).doc);
T('Empfänger: gleiche ID, 10 TP, gleiche Verweise',()=>{assert.deepEqual(remote.npcs.map(n=>[n.id,n.hp]),sl.npcs.map(n=>[n.id,n.hp]));assert.equal(remote.turn,sl.turn);assert.deepEqual(remote.effects,sl.effects);assert.deepEqual(remote.rem,sl.rem);});
const plain=hpTxProject({...old,turn:'n:n1',rem:[{id:'r1',tgt:'n:n1',ab:'con',dc:12}]});
T('ohne Umbenennung nichts verändert',()=>{assert.equal(plain.turn,'n:n1');assert.deepEqual(plain.rem,[{id:'r1',tgt:'n:n1',ab:'con',dc:12}]);});
console.log(ok+'/8 bestanden');
`,ctx);
