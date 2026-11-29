/* MA68-19: deterministische Unit-Tests des tatsächlich generierten Service Workers. */
const fs=require('fs'), vm=require('vm'), assert=require('node:assert/strict'), path=require('path');
const root='https://example.test/heldenbuch/';
const source=fs.readFileSync(path.join(__dirname,'../app/www/sw.js'),'utf8');
const listeners={}, store=new Map(), deletions=[]; let mode='success', writes=0;
const href=k=>typeof k==='string'?new URL(k,root).href:k.url;
const cache={addAll:async()=>{},match:async k=>store.get(href(k)),put:async(k,r)=>{writes++;store.set(href(k),r);}};
vm.runInNewContext(source,{URL,Response,location:{origin:new URL(root).origin},self:{registration:{scope:root},addEventListener:(k,f)=>listeners[k]=f,skipWaiting:async()=>{},clients:{claim:async()=>{}}},caches:{open:async()=>cache,keys:async()=>['anderes-projekt','heldenbuch-alt','hb-remote'],delete:async k=>deletions.push(k)},fetch:async()=>{if(mode==='offline')throw Error('offline');return new Response(mode,{status:mode==='success'?200:404});}});
async function req(name,method='GET',mode='cors'){let p;const tasks=[];listeners.fetch({request:{method,mode,url:new URL(name,root).href},waitUntil:x=>tasks.push(x),respondWith:x=>p=x});const r=p?await p:null;await Promise.all(tasks);return r;}
(async()=>{let n=0;const ok=(name,fn)=>{fn();console.log('✔ '+name);n++;};
let r=await req('index.html');ok('Erfolgreiche App-Antwort wird gecacht',()=>{assert.equal(r.status,200);assert.equal(writes,1);});
mode='error';r=await req('index.html');ok('404 überschreibt erfolgreichen Cache nicht',()=>{assert.equal(r.status,404);assert.equal(writes,1);assert.equal(store.get(root+'index.html').status,200);});
mode='offline';r=await req('index.html','GET','navigate');ok('Offline: gespeicherte App verfügbar',()=>assert.equal(r.status,200));
r=await req('./','GET','navigate');ok('Navigation darf HTML-Fallback nutzen',()=>assert.equal(r.status,200));
r=await req('icons/favicon-32.png');ok('Fehlendes Icon liefert 503, nicht HTML',()=>{assert.equal(r.status,503);assert.match(r.headers.get('Content-Type'),/^text\/plain/);});
r=await req('api/private');ok('API bleibt ausserhalb des App-Caches',()=>assert.equal(r,null));
r=await req('https://other.test/index.html');ok('Fremder Ursprung nicht gecacht',()=>assert.equal(r,null));
r=await req('index.html','POST');ok('POST nicht abgefangen',()=>assert.equal(r,null));
let act;listeners.activate({waitUntil:p=>act=p});await act;ok('Nur alte eigene Caches entfernt',()=>assert.deepEqual(deletions,['heldenbuch-alt']));
console.log(`${n} / ${n} bestanden`);})().catch(e=>{console.error(e);process.exit(1);});
