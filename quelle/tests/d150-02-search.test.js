'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const c=vm.createContext({console});
vm.runInContext(`let S={camp:'room',meta:{dm:'sl'},combat:null},lead=true,writes=0,rolls=0,ids=0,accept=true,notes=[];
const XA={},BESTIARY={g:['Goblin','1/4',15,7,'',0,2]},ownKey=Object.hasOwn,ENC_LIMIT=300,isDM=()=>lead,encLead=()=>!S.meta.dm||isDM(),encWarn=()=>{notes.push('capacity');return false},rnd=()=>{rolls++;return .5},encNewId=()=>{ids++;return 'fresh'+ids},clog=()=>[],bannerToast=(a,b)=>notes.push(a),saveCombat=x=>{writes++;if(accept)S.combat=x};
function reset(n=0){S.combat={active:true,id:'fight',npcs:Array.from({length:n},(_,i)=>({id:'n'+i}))};lead=accept=true;writes=rolls=ids=0;notes=[];}
`+cut(read('encounter.js'),'function npcCtxOK(','function npcModalOK(')+`\nObject.assign(XA,{`+cut(read('search.js'),'  srchMob:','\n});')+`});`,c);
function t(name,expr){assert(vm.runInContext(expr,c),name);console.log('✔ '+name);}
t('Limit: no roll, no ID, no save, no success',`reset(300);XA.srchMob(null,'g');writes===0&&rolls===0&&ids===0&&notes.join()==='capacity'`);
t('Inactive combat: no roll or save',`reset();S.combat.active=false;XA.srchMob(null,'g');writes===0&&rolls===0`);
t('Non-SL: hidden action cannot mutate',`reset();lead=false;XA.srchMob(null,'g');writes===0&&rolls===0`);
t('Stale room/fight context rejected',`reset();XA.srchMob({dataset:{npcRoom:'room',npcFight:'older'}},'g');writes===0&&rolls===0`);
t('Invalid monster identifier is rejected before rolling',`reset();XA.srchMob(null,'constructor');writes===0&&rolls===0`);
t('Rejected save does not announce success',`reset();accept=false;XA.srchMob(null,'g');writes===1&&notes.length===0&&S.combat.npcs.length===0`);
t('Valid insertion only announces the accepted local state',`reset(299);XA.srchMob(null,'g');writes===1&&rolls===1&&ids===1&&S.combat.npcs.length===300&&notes.join()==='Zum Kampf hinzugefügt'`);
console.log('7/7 search insertion guard checks');
