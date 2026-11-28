'use strict';
// Independent clients may have identical initiative/name scores in different arrival order.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console});vm.runInContext(`const S={combat:null};const players=()=>[];const cmpDe=(a,b)=>a.localeCompare(b,'de');const npcConds=()=>[];const hpPrepareEffects=(c,n)=>n;const saveCombat=n=>S.combat=n;`+source.slice(source.indexOf('function order()'),source.indexOf('function hpOrderLabel(')),ctx);
const run=s=>vm.runInContext(s,ctx);let n=0,f=0;
function test(name,expr){const v=run(expr);console.log((v?'✔ ':'✘ ')+name);if(!v)f++;n++;}
run(`const mk=id=>({id,name:'Goblin',v:10,dex:2,hp:10,hpMax:10});const setup=ids=>S.combat={id:'k',active:true,round:1,turn:'n:b',turnAt:{name:'Goblin',v:10,dex:2},npcs:ids.map(mk)};`);
test('Identical initiatives, names and modifiers sort identically on all devices',`{setup(['c','a','b']);const x=order().map(n=>n.key).join(',');setup(['b','c','a']);x===order().map(n=>n.key).join(',')&&x==='n:a,n:b,n:c'}`);
test('Next turn after removing tied active NPC does not skip another tied NPC',`{setup(['c','a']);nextTurn();S.combat.turn==='n:c'&&S.combat.round===1}`);
test('If the last tied NPC was removed, the next round starts at first NPC',`{setup(['b','a']);S.combat.turn='n:c';nextTurn();S.combat.turn==='n:a'&&S.combat.round===2}`);
console.log((n-f)+'/'+n+' passed (isolated actual initiative functions)');process.exitCode=f?1:0;
