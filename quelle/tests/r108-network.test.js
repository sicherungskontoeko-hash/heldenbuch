/* MAX-02/03: actual localhost TCP/WebSocket transport and filesystem-backed test storage.
   Uses a minimal MQTT 3.1.1 fixture, not a public/full production broker or browser storage. */
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{webcrypto}=require('node:crypto');
const source=process.argv[2]||path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(source,f),'utf8');const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const rules=cut(read('rules.js'),'const NV_BAD =','/* ---------- Kampfrausch'),effects=cut(read('effects.js'),'const hxBlightDie =','function hxBlightOwn(')+'\n'+cut(read('effects.js'),'function hxBlightPrune(','function hxBlightDeath('),app=cut(read('app.js'),'let combatUnsub =','function setMyInit('),net=read('appnet.js');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'fc-live-'));const child=spawn('python',[path.join(source,'tests','local-mqtt-fixture.py')],{stdio:['ignore','pipe','pipe']});let n=0,devices=[];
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

(async()=>{const port=await portPromise,A=dev(port,'a'),B=dev(port,'b'),C=dev(port,'c');A.start();B.start();C.start();await wait(()=>[A,B,C].every(x=>x.run('HBNET.state')==='online'),'connections');
const publish=(dev,c)=>dev.arg('combatRef().set($ARG)',c);
const snap=(id,rev,round)=>({...base(id),w:'a',rev,round,turn:'n:n1'});
await publish(A,snap('k1',5,3));await wait(()=>[A,B,C].every(x=>x.state()?.round===3),'round3');
await publish(B,snap('k1',4,2));await pause(350);T('R108-01 delayed old snapshot preserves round on all three devices',[A,B,C].every(x=>x.state()?.round===3&&x.state()?.rev===5));
const lateOp=A.arg('hpTxMake($ARG,[{target:"n1",kind:"delta",value:-2}],"00000000000000000000000000000001")',snap('k1',4,2));
await publish(B,{...snap('k1',4,2),hpOps:[lateOp]});await wait(()=>[A,B,C].every(x=>x.state()?.npcs?.[0]?.hp===8),'late journal');T('Late snapshot retains valid TP journal without round rollback',[A,B,C].every(x=>x.state()?.round===3&&x.state()?.rev===5));
await publish(A,snap('k2',7,1));await wait(()=>[A,B,C].every(x=>x.state()?.id==='k2'),'new fight');
await publish(B,snap('k3',7,1));await wait(()=>[A,B,C].every(x=>x.state()?.id==='k3'),'equal rev stable rank');
await publish(A,snap('k2',7,1));await pause(350);T('R108-02 lower-ranked competing fight cannot replace higher-ranked one',[A,B,C].every(x=>x.state()?.id==='k3'));
await B.run('combatRef().delete()');await pause(350);T('R108-03 empty document does not remove active fight',[A,B,C].every(x=>x.state()?.id==='k3'));
await publish(B,{id:'',active:false,rev:8,w:'b',hpClosed:'k3'});await wait(()=>[A,B,C].every(x=>x.state()?.active===false),'explicit closure');T('Explicit close still propagates',[A,B,C].every(x=>x.state()?.active===false));
await publish(A,snap('k4',9,1));await wait(()=>[A,B,C].every(x=>x.state()?.id==='k4'),'new fight');
await publish(B,{id:'k4',active:true,rev:10,w:'b'});await pause(350);T('R108-09 incomplete active document rejected',[A,B,C].every(x=>x.state()?.id==='k4'&&x.state()?.npcs?.length===1&&x.state()?.round===1));
console.log(n+'/'+n+' bestanden');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{for(const d of devices)try{d.stop()}catch{}child.kill();fs.rmSync(root,{recursive:true,force:true});setTimeout(()=>process.exit(process.exitCode||0),200);});
