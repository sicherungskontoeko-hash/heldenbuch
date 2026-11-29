/* MAX-02/03: actual localhost TCP/WebSocket transport and filesystem-backed test storage.
   Uses a minimal MQTT 3.1.1 fixture, not a public/full production broker or browser storage. */
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{webcrypto}=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const rules=cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch'),effects=cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath('),app=cut(read('app.js'),'let combatUnsub =','function setMyInit('),net=read('appnet.js');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'fc-live-'));const child=spawn('python',[path.join(__dirname,'local-mqtt-fixture.py')],{stdio:['ignore','pipe','pipe']});let n=0,devices=[];
const pause=ms=>new Promise(r=>setTimeout(r,ms));async function wait(f,why,ms=15000){let end=Date.now()+ms;while(Date.now()<end){if(f())return;await pause(30);}throw Error('Zeitüberschreitung: '+why);}
function T(label,v){assert(v,label);n++;console.log('✔ '+label);}
function storage(dir){fs.mkdirSync(dir,{recursive:true});let names=new Set(fs.readdirSync(dir));const file=k=>Buffer.from(k).toString('base64url');return {get length(){return names.size},key:i=>{const f=[...names][i];return f?Buffer.from(f,'base64url').toString():null},getItem:k=>{const f=file(k);return names.has(f)?fs.readFileSync(path.join(dir,f),'utf8'):null},setItem:(k,v)=>{const f=file(k);fs.writeFileSync(path.join(dir,f+'.tmp'),String(v));fs.renameSync(path.join(dir,f+'.tmp'),path.join(dir,f));names.add(f)},removeItem:k=>{const f=file(k);if(names.delete(f))fs.unlinkSync(path.join(dir,f));}};}
function dev(port,name,dir=path.join(root,name)){
 let online=true;const disk=storage(dir),warnings=[];disk.setItem('hb_server','custom');disk.setItem('hb_server_url',`ws://127.0.0.1:${port}/mqtt`);
 const ctx=vm.createContext({crypto:webcrypto,TextEncoder,TextDecoder,btoa,atob,WebSocket:class extends WebSocket{constructor(...a){if(!online)throw Error('offline');super(...a)}},localStorage:disk,window:{},navigator:{},location:{protocol:'http:'},document:{getElementById:()=>null},setTimeout,clearTimeout,setInterval,clearInterval,COND:{},bannerToast:(...x)=>warnings.push(x),paintCamp:()=>{},initCall:()=>true});
 vm.runInContext(rules+'\n'+effects+'\n'+net+'\nlet DB=HBDB,UID='+JSON.stringify(name)+',S={camp:"qa-local",combat:null};\n'+app,ctx);
 const run=s=>vm.runInContext(s,ctx),arg=(s,v)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(v))})`));
 const o={run,arg,disk,warnings,dir,state:()=>JSON.parse(JSON.stringify(run('S.combat'))),start:()=>run('subCombat()'),stop:()=>{online=false;run('hpStop();if(combatUnsub)combatUnsub();HBNET.stop()')},book:v=>arg('((v)=>hpSaveCombat(S.combat,[{target:"n1",kind:"delta",value:v}]))($ARG)',v)};devices.push(o);return o;
}
const base=(id,hp=10,max=10,effects=[])=>({id,active:true,round:1,turn:null,npcs:[{id:'n1',name:'A',hp,hpMax:max}],effects});
const hp=d=>d.state()?.npcs?.[0]?.hp;
const portPromise=new Promise((res,rej)=>{child.stdout.once('data',b=>res(Number(b.toString().trim())));child.once('error',rej);child.once('exit',c=>rej(Error('MQTT-Fixture beendet: '+c)));child.stderr.on('data',b=>process.stderr.write(b));});
(async()=>{let port=await portPromise;const A=dev(port,'a'),B=dev(port,'b'),C=dev(port,'c');A.start();B.start();C.start();await wait(()=>[A,B,C].every(x=>x.run('HBNET.state')==='online'),'Verbindungen');
 await A.arg('saveCombat($ARG)',base('k1'));await wait(()=>[A,B,C].every(x=>hp(x)===10),'Kampfstart');T('Drei getrennte Instanzen über echte Loopback-WebSockets verbunden',true);
 T('Gleichzeitige unabhängige Buchung',A.book(-5)&&B.book(-3));await wait(()=>[A,B,C].every(x=>hp(x)===2),'konvergenter Schaden');T('Alle drei Geräte ergeben 2 TP',true);
 A.stop();T('Offline-Buchung vor Prozess-/Instanzwechsel lokal gespeichert',A.book(-1)&&hp(A)===1);A.stop();const R=dev(port,'a',A.dir);R.start();await wait(()=>[R,B,C].every(x=>hp(x)===1),'Wiederanmeldung');T('Dateispeicher-Neuanmeldung: Buchung genau einmal nachgesendet',true);
 const e={id:'e1',src:'p:a',tgt:'n:n1',spell:'hxblight-w4',left:2};await B.arg('saveCombat($ARG)',base('k2',5,10,[e]));await wait(()=>[R,B,C].every(x=>x.state()?.id==='k2'),'Kampfwechsel');
 const mk=(d,v,i)=>d.arg('(q=>hpTxMake(S.combat,[{target:"n1",kind:"delta",value:q[0]}],q[1]))($ARG)',[v,i.toString(16).padStart(32,'0')]);
 const heal=mk(B,5,1),damage=mk(R,-5,2);await R.arg('(q=>DB.hpTransactions(hpScope).doc(q.id).set(q))($ARG)',damage);await wait(()=>[R,B,C].every(x=>hp(x)===0&&!x.state().effects.length),'vorläufiger Tod');
 await B.arg('(q=>DB.hpTransactions(hpScope).doc(q.id).set(q))($ARG)',heal);await wait(()=>[R,B,C].every(x=>hp(x)===5&&x.state().effects.some(e=>e.id==='e1')),'wiederhergestellter Befall');T('Verspätete frühere Heilung stellt Befall auf allen drei Instanzen wieder her',true);
 const big=R.arg(`(b=>{const op=hpTxMake(b,[{target:'n1',kind:'delta',value:-1}],'00000000000000000000000000000001');const ops=Array.from({length:2047},(_,i)=>({...op,id:(i+1).toString(16).padStart(32,'0'),clock:i+1}));return hpTxProject(b,ops)})($ARG)`,base('k3',10000,10000));
 await R.arg('saveCombat($ARG)',big);await wait(()=>[R,B,C].every(x=>x.state()?.id==='k3'&&hp(x)===7953),'segmentierter Ausgangsstand',35000);T('Segmentierter Kampfstand über echten Socket geladen',true);
 T('Parallele Grenzbuchungen akzeptiert',R.book(-1)&&B.book(-1));await wait(()=>[R,B,C].every(x=>hp(x)===7951&&x.state().hpOps.length===2049),'Grenzunion über Socket',35000);T('2’049 Ereignisse auf allen Instanzen ohne Verlust',true);
 console.log(n+'/'+n+' bestanden');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{for(const d of devices)try{d.stop()}catch{}child.kill();fs.rmSync(root,{recursive:true,force:true});setTimeout(()=>process.exit(process.exitCode||0),200);});
