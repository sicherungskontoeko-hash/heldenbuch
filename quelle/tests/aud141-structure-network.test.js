/* AUD141-01: actual localhost TCP/WebSocket transport and filesystem-backed test storage.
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
 vm.runInContext(rules+'\n'+effects+'\n'+net+'\nlet DB=HBDB,UID='+JSON.stringify(name)+',S={camp:"qa-local",combat:null,meta:{dm:"a"},combatMetaReady:true,table:{}};\n'+app,ctx);
 const run=s=>vm.runInContext(s,ctx),arg=(s,v)=>run(s.replace('$ARG',`JSON.parse(${JSON.stringify(JSON.stringify(v))})`));
 const o={run,arg,disk,warnings,dir,state:()=>JSON.parse(JSON.stringify(run('S.combat'))),start:()=>run('subCombat()'),stop:()=>{online=false;run('hpStop();if(combatUnsub)combatUnsub();HBNET.stop()')},book:v=>arg('((v)=>hpSaveCombat(S.combat,[{target:"n1",kind:"delta",value:v}]))($ARG)',v)};devices.push(o);return o;
}
const base=(id,hp=10,max=10,effects=[])=>({id,active:true,round:1,turn:null,npcs:[{id:'n1',name:'A',hp,hpMax:max}],effects});
const hp=d=>d.state()?.npcs?.[0]?.hp;
const portPromise=new Promise((res,rej)=>{child.stdout.once('data',b=>res(Number(b.toString().trim())));child.once('error',rej);child.once('exit',c=>rej(Error('MQTT-Fixture beendet: '+c)));child.stderr.on('data',b=>process.stderr.write(b));});
(async()=>{const port=await portPromise,A=dev(port,'a'),B=dev(port,'b'),C=dev(port,'c');for(const d of [A,B,C])d.start();await wait(()=>[A,B,C].every(x=>x.run('HBNET.state')==='online'),'connections');
 const ids=d=>d.state()?.npcs?.map(n=>n.id).sort().join(',');const edit=(d,c)=>d.arg('saveCombat($ARG)',c);await edit(A,base('k1'));await wait(()=>[A,B,C].every(x=>ids(x)==='n1'),'fight seed');
 const a=A.state(),b=B.state();await Promise.all([edit(A,{...a,npcs:[...a.npcs,{id:'n2',name:'B',hp:8,hpMax:8}]}),edit(B,{...b,npcs:[...b.npcs,{id:'n3',name:'C',hp:9,hpMax:9}]})]);
 await wait(()=>[A,B,C].every(x=>ids(x)==='n1,n2,n3'),'concurrent structural events');T('Concurrent additions converge on three actual socket clients',true);
 const aa=A.state(),bb=B.state();await Promise.all([edit(A,{...aa,npcs:aa.npcs.filter(n=>n.id!=='n2')}),edit(B,{...bb,npcs:[...bb.npcs,{id:'n4',name:'D',hp:5,hpMax:5}]})]);await wait(()=>[A,B,C].every(x=>ids(x)==='n1,n3,n4'),'retirement and addition');T('Concurrent removal and addition converge',true);
 const D=dev(port,'d');D.start();await wait(()=>ids(D)==='n1,n3,n4','new retained subscriber');T('New client reconstructs all structural events',true);
 console.log(n+'/'+n+' passed (loopback WebSockets, minimal local MQTT fixture; not full broker)');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{for(const d of devices)try{d.stop()}catch{}child.kill();fs.rmSync(root,{recursive:true,force:true});setTimeout(()=>process.exit(process.exitCode||0),200);});
