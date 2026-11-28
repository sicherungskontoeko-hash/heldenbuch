// Loaded only into the internal full-UI build. One synthetic local SL, no live data.
const E2=load('./aplus-e2.cjs'),IDB=load('./aplus-idb.cjs'),Combat=load('./aplus-combat-adapter.cjs'),Hero=load('./aplus-hero-adapter.cjs');
const room='aplus-test-room',leader='aplus_test_sl',writer='aplus_test_writer',book='aplus_test_book';
const nextId=()=>hpNewId(),roll=s=>1+Math.floor(rnd()*s);
const heroMode=location.href==='about:blank'?globalThis.FC_APLUS_HERO_MODE===true:new URLSearchParams(location.search).get('hero')==='1';
const heroId='aplus_test_hero',legacy={derive:h=>derive(h,S.hb),hdPools};
let store,view,privateView,busy=false,ready=false,adapter,resetting=false;
const uiActions=new Set(['fightStart','fightGo','fightEnd','turnEnd','fightReset','encOpen','encAddRow','encRm','encGo','npcHp','effNew','effOpen','effAdd','effUpd','effDel','closeModal']);
function status(s){const el=document.getElementById('fc-aplus-status');if(el)el.textContent=s;}
function allowed(t){const a=t.dataset.act,heroAction=heroMode&&(a==='view'&&['camp','sheet'].includes(t.dataset.arg)||a==='mg'&&S.view==='sheet'&&sheetGroupValid(t.dataset.arg)||['initSet','initAway'].includes(a)&&S.combat?.active||S.view==='sheet'&&(a==='pip'&&/^(slots\.[1-9]|pact|res\.[A-Za-z0-9_-]+)$/.test(t.dataset.path)||['resUse','pool'].includes(a)||a==='tPick'&&['a','b','r'].includes(t.dataset.arg)||a==='tToggle'&&S.modal==='turn'&&['a','b','r'].includes(t.dataset.arg)));if(!ready||busy||!(uiActions.has(a)||heroAction)){status('Aktion im internen Testbuild gesperrt.');return false;}return true;}
function project(s){if(s.room!==room||s.leader!==leader)throw Error('invalid test scope');view=s;const f=structuredClone(s.fight);
 S.combat=f?{id:f.id,active:true,round:f.round,turn:f.initiative.current||null,turnAt:f.initiative.anchor||null,npcs:Object.entries(f.npcs).map(([id,n])=>({...n,id,hpMax:n.max})),effects:Object.entries(f.effects).map(([id,e])=>({...e,id})),rem:Object.entries(f.reminders).map(([id,r])=>({...r,id,eff:r.effect})),log:[]}:null;
 S.table={};if(heroMode){const h=structuredClone(privateView.hero),c=derive(h,S.hb),p=f?.initiative.players[leader];S.chars={[heroId]:h};S.cur=heroId;S.myInit=p?{cid:f.id,v:p.v,away:p.away}:null;S.table[leader]={char:h.name,hero:heroId,cls:h.cls,dex:c.mod.dex,dead:!!h.play.dead,hp:h.play.hp,hpMax:c.hpMax,ac:c.ac,cond:[...h.play.cond],init:S.myInit};}S.modal=null;document.getElementById('modal').hidden=true;render();
 document.getElementById('fc-aplus-notes').textContent=Object.values(s.books[book]||{}).map(n=>n.text).join('\n');
}
async function perform(fn){if(!ready||busy)return false;busy=true;try{const old=view,current=await store.room(room);if(!current||current.writer!==writer||current.frozen||current.state.epoch!==old.epoch||current.state.seq!==old.seq)throw Error('Veraltete Ansicht – Testseite neu laden');
 const result=await fn(old); if(result.privateState)privateView=result.privateState; // This resolves only after commit. Never misreport a rendering failure as a failed write.
 try{project(result.state);}catch(e){ready=false;status('Gespeichert, Anzeige fehlgeschlagen – neu laden (Seq '+result.state.seq+')');return result.receipt.ok;}
 status((result.receipt.ok?'Bestätigt':'Abgelehnt: '+result.receipt.error)+' (Seq '+result.state.seq+')');return result.receipt.ok;}catch(e){status('Nicht bestätigt: '+e.message);return false;}finally{busy=false;}}
// Use the original reset on a detached hero. Side effects that still lack a
// transactional adapter fail closed rather than escaping the candidate.
function resetPrivate(h){resetting=true;try{if(h.play.hp<=0&&!h.play.dead&&!h.play.stable)throw Error('Todesrettungswurf noch nicht integriert');turnReset(h);h.updated=Date.now();return true;}finally{resetting=false;}}
function commitScoped(r,w,a,c,o){if(heroMode&&['turn_begin','turn_advance'].includes(c.kind))return store.commitLocalTurn(r,w,a,c,{...o,hero:heroId,expectedVersion:privateView.version,transition:resetPrivate,legacy});return store.commit(r,w,a,c,o);}
function command(v,kind,fields={}){return commitScoped(room,writer,leader,{intentId:nextId(),room,actor:leader,epoch:v.epoch,basisSeq:v.seq,kind,...(v.fight?{fight:v.fight.id}:{}),...fields},{expectedSeq:v.seq});}
function initiative(value,away){return perform(v=>{if(!heroMode||!v.fight||!away&&!Number.isSafeInteger(value))throw Error('ungültige Initiative');const h=structuredClone(privateView.hero),c=derive(h,S.hb);return adapter(v,leader,away?'initAway':'initSet',{participant:{char:h.name,hero:heroId,dex:c.mod.dex,dead:!!h.play.dead,init:{cid:v.fight.id,v:value,away}}});});}
async function resource(transition){if(!heroMode||!ready||busy)return false;busy=true;try{const old=privateView;const n=await store.privateChange(heroId,old.version,s=>{const h=structuredClone(s.hero);if(transition(h)!==true)throw Error('ungültige Ressourcenänderung');h.updated=Date.now();return Hero.observe(s,s.version,h,legacy);},legacy);privateView=n;try{project(view);}catch(e){ready=false;status('Privat gespeichert, Anzeige fehlgeschlagen – neu laden');return true;}status('Privat bestätigt (Rev '+n.version+')');return true;}catch(e){status('Privat nicht bestätigt: '+e.message);return false;}finally{busy=false;}}
async function toggleAction(k,transition){const ok=await resource(transition);if(ok&&ready)openTurnPicker(k);return ok;}
function start(){return perform(v=>command(v,'start',{fight:nextId(),initiative:true,decider:leader,turnToken:nextId(),context:{book}}));}
function begin(){return perform(v=>command(v,'turn_begin',{expectedTurn:v.fight.turnToken,turnToken:nextId(),rolls:[],book}));}
function end(){return perform(v=>command(v,'end',{book}));}
function advance(){return perform(v=>adapter(v,leader,'turnEnd'));}
function reset(){return perform(v=>adapter(v,leader,'fightReset'));}
function hp(target,mode,amount){return perform(v=>command(v,'npc_hp',{target,mode:mode==='dmg'?'damage':'heal',amount}));}
function addNpcs(rows,label,opts){return perform(v=>{const r=encBuild(rows,label,opts,S.combat);if(!r)throw Error('ungültige Begegnung');const entries=r.add.map(n=>({target:n.id,hp:n.hp,max:n.hpMax,fields:{name:n.name,v:n.v,dex:n.dex,ac:n.ac,mid:n.mid,...(n.grp?{grp:n.grp}:{}),...(n.reserve?{reserve:true}:{})}}));return command(v,'npc_register_batch',{entries});});}
function addEffect(e){return perform(v=>command(v,'table_effect_add',{effect:nextId(),name:e.name,src:e.src,tgt:e.tgt,left:e.left,at:e.at,tick:'src',conc:e.conc,conds:e.cond?[e.cond]:[],save:e.save}));}
function editEffect(effect,tgt,left){return perform(v=>command(v,'table_effect_edit',{effect,tgt,left}));}
function removeEffect(effect){return perform(v=>command(v,'table_effect_remove',{effect}));}
async function boot(){
 // The build must never run on a real Fablecrown origin. Offline test harness
 // explicitly supplies a backend on about:blank; normal native test is loopback.
 const mock=location.href==='about:blank'&&globalThis.FC_APLUS_TEST_BACKEND;
 if(!mock&&!(location.protocol==='http:'&&location.hostname==='127.0.0.1'&&location.pathname.endsWith('/aplus-product-test.html')))throw Error('internal test build requires isolated origin');
 const bar=document.createElement('aside');bar.style.cssText='position:relative;z-index:10;padding:12px;background:#392a15;color:white';bar.innerHTML='<b>Interner A+ Test – keine echten Spielstände, kein Netzwerk</b><div id="fc-aplus-status" role="status">Initialisierung</div><pre id="fc-aplus-notes" style="white-space:pre-wrap"></pre>';document.body.prepend(bar);
 // Capture other UI events before unrelated legacy listeners can mutate state.
 document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(t&&!allowed(t)){e.preventDefault();e.stopImmediatePropagation();}},true);
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();}},true);
 for(const type of ['input','change'])document.addEventListener(type,e=>{const t=e.target;if(t.matches('[data-enc]')||heroMode&&/^(initMan|pool_[A-Za-z0-9_-]+)$/.test(t.id)||/^(enc(Name|Grp|Roll|Sur|Res)|eff(Name|Cond|TgtE?|Src|LeftE?|At|Ab|Dc|When|Conc)|nh_[A-Za-z0-9_-]+)$/.test(t.id))return;e.stopImmediatePropagation();},true);
 try{const backend=mock||await IDB.open(indexedDB,heroMode?'fablecrown-aplus-product-hero-test-only-v1':'fablecrown-aplus-product-test-only-v1');store=E2.create(backend);let r=await store.room(room);if(!r){try{await store.createRoom({room,leader,writer});}catch(e){if(!await store.room(room))throw e;}r=await store.room(room);}if(r.writer!==writer||r.frozen||r.state.leader!==leader)throw Error('invalid test writer');
 UID=leader;S.camp=room;S.meta={dm:leader,mercy:{},dmPlays:heroMode};S.view='camp';S.share=false;S.chars={};S.cur=null;Object.defineProperty(S,'myInit',{configurable:true,enumerable:true,writable:true,value:null});if(heroMode){if(await backend.read('hero:'+heroId)===undefined){const h=sampleChar();h.id=heroId;h.play.hp=derive(h,S.hb).hpMax;try{await store.createHero(h,{room,leader,actor:leader,epoch:r.state.epoch},legacy);}catch(e){if(await backend.read('hero:'+heroId)===undefined)throw e;}}privateView=await store.hero(heroId);const l=privateView.ledger;if(l.room!==room||l.actor!==leader||l.leader!==leader||l.epoch!==r.state.epoch)throw Error('invalid private test scope');}adapter=Combat.bind({store:{room:r=>store.room(r),commit:commitScoped},room,leader,writer,nextId,roll});project(r.state);ready=true;status('Bereit (Seq '+view.seq+')');
 if(mock){globalThis.FC_APLUS_TEST_VIEW=()=>structuredClone(view);if(heroMode)globalThis.FC_APLUS_TEST_PRIVATE=()=>structuredClone(privateView);}
 }catch(e){status('Teststart blockiert: '+e.message);}
}
return Object.freeze({boot,allowed,start,begin,end,advance,reset,hp,addNpcs,addEffect,editEffect,removeEffect,initiative,resource,toggleAction,inReset:()=>resetting});
