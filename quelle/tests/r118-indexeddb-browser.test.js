'use strict';
// Native IndexedDB, not a mock. Local HTTP only, no external traffic.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{let browser,server;try{
 const source=fs.readFileSync(path.join(__dirname,'../atomicstore.js'),'utf8');
 server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><script>'+source+'</script>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const context=await browser.newContext(),a=await context.newPage(),b=await context.newPage(),url='http://127.0.0.1:'+server.address().port+'/';
 await Promise.all([a.goto(url),b.goto(url)]);
 const legacy={v:2,chars:{c:{id:'c',name:'Original',notes:'Alt'}},hb:{},cur:'c'};
 for(const p of [a,b])await p.evaluate(async l=>{window.db=(await atomicOpen(indexedDB,l)).db;},legacy);
 const read=p=>p.evaluate(()=>atomicRead(window.db));
 let n=0;const test=(name,ok)=>{assert(ok,name);console.log('✔ '+name);n++;};
 test('native migration retains legacy values',(await read(a)).chars.c.name==='Original');
 const commit=(p,i)=>p.evaluate(i=>atomicCommit(window.db,i),i);
 for(let i=0;i<100;i++){
  const base=await read(a),one={id:'a'+i,patches:[{kind:'chars',id:'c',base:base.chars.c,mine:{...base.chars.c,name:'Name '+i}}],curChanged:false},two={id:'b'+i,patches:[{kind:'chars',id:'c',base:base.chars.c,mine:{...base.chars.c,notes:'Note '+i}}],curChanged:false};
  await Promise.all([commit(a,one),commit(b,two)]);const state=await read(a);assert.equal(state.chars.c.name,'Name '+i);assert.equal(state.chars.c.notes,'Note '+i);
  const duplicate=await commit(b,one);assert(duplicate.duplicate);assert.equal((await read(b)).atomicRevision,state.atomicRevision);
 }test('100 concurrent native write pairs and duplicate deliveries',true);
 await b.reload();await b.evaluate(async()=>{window.db=(await atomicOpen(indexedDB,{v:2,chars:{},hb:{},cur:null})).db;});test('reload and repeated migration preserve committed state',(await read(b)).chars.c.name==='Name 99'&&(await read(b)).chars.c.notes==='Note 99');
 const before=await read(a);await assert.rejects(commit(a,{id:'bad',patches:[{kind:'chars',id:'__proto__',mine:{}}],curChanged:false}));test('invalid transaction aborts without change',JSON.stringify(await read(a))===JSON.stringify(before));
 console.log(n+'/'+n+' passed (native browser IndexedDB)');
 }catch(e){console.error(e);process.exitCode=1;}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));}})();
