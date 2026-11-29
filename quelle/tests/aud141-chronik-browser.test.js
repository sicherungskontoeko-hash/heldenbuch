'use strict';
// Real local HTTP and IndexedDB, no external service. Must not be counted green
// when the environment blocks navigation or does not provide native storage.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const {chromium}=require('playwright');
(async()=>{let browser,server;try{
 const c=fs.readFileSync(path.join(__dirname,'../chronik.js'),'utf8'),source=fs.readFileSync(path.join(__dirname,'../atomicstore.js'),'utf8')+'\nconst atomicRequired=true,S={camp:"",modal:null};function bannerToast(){}\n'+c.slice(c.indexOf('const CHR_KEY'),c.indexOf('/* Text für Claude'));
 server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><script>'+source+'</script>');});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const context=await browser.newContext(),a=await context.newPage(),b=await context.newPage(),url='http://127.0.0.1:'+server.address().port+'/';await Promise.all([a.goto(url),b.goto(url)]);
 await a.evaluate(()=>localStorage.setItem(CHR_KEY,JSON.stringify({frei:[{id:'old',k:'notiz',t:1,x:'Original'}]})));
 const init=p=>p.evaluate(async()=>{window.db=(await atomicOpen(indexedDB,{v:2,chars:{},hb:{},cur:null})).db;await chrAtomicStart(window.db);});await Promise.all([init(a),init(b)]);
 const read=p=>p.evaluate(()=>chrTx(window.db).then(r=>r.books));let n=0;const T=(name,ok)=>{assert(ok,name);console.log('✔ '+name);n++;};T('Migration retains original',(await read(a)).frei[0].x==='Original');
 for(let i=0;i<50;i++){await Promise.all([a.evaluate(()=>window.d=chrDb()),b.evaluate(()=>window.d=chrDb())]);await Promise.all([a.evaluate(i=>{d.frei.push({id:'a'+i,t:10+i,k:'notiz',x:'A'+i});if(!chrSaveDb(d))throw Error('stage');},i),b.evaluate(i=>{d.frei.push({id:'b'+i,t:10+i,k:'notiz',x:'B'+i});if(!chrSaveDb(d))throw Error('stage');},i)]);await Promise.all([a.evaluate(()=>chrFlush()),b.evaluate(()=>chrFlush())]);}
 const state=await read(a);T('50 concurrent stale-baseline pairs retained',state.frei.length===101&&new Set(state.frei.map(e=>e.id)).size===101);
 await b.reload();await init(b);T('Reload uses the committed IndexedDB state',JSON.stringify(await read(b))===JSON.stringify(state)&&await b.evaluate(()=>chrReadStrict().frei.length)===101);
 await a.evaluate(()=>{const d=chrDb();d.frei=d.frei.filter(e=>e.id!=='a0');if(!chrSaveDb(d))throw Error('stage');});await b.evaluate(()=>chrAdd('notiz','new',true,'frei'));await Promise.all([a.evaluate(()=>chrFlush()),b.evaluate(()=>chrFlush())]);T('Concurrent deletion and addition survive',!(await read(a)).frei.some(e=>e.id==='a0')&&(await read(a)).frei.some(e=>e.x==='new'));
 T('Original legacy source remains untouched',await b.evaluate(()=>JSON.parse(localStorage.getItem(CHR_KEY)).frei.length)===1);
 console.log(n+'/'+n+' passed (native browser IndexedDB)');
 }catch(e){console.error(e);process.exitCode=1;}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));}})();
