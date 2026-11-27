/* Loopback-only HTTP adapter for the V3 candidate. TLS and external rate limiting required at proxy. */
'use strict';
const http=require('node:http');const {createStore}=require('./vault-store');
function createServer(store,{origins=[],maxBody=500000,requestsPerMinute=300,maxClients=4096,now=Date.now}={}){
 const allowed=new Set(origins);const rate=new Map();
 const server=http.createServer(async(req,res)=>{const origin=req.headers.origin;const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','vary':'Origin'};if(origin&&allowed.has(origin))headers['access-control-allow-origin']=origin;
 const send=(status,body)=>{if(!res.writableEnded){res.writeHead(status,headers);res.end(status===204?'':JSON.stringify(body??{}));}};
 if(origin&&!allowed.has(origin))return send(403);if(req.method==='OPTIONS'){headers['access-control-allow-methods']='GET,POST,PUT,DELETE,OPTIONS';headers['access-control-allow-headers']='content-type,authorization';return send(204);}
 if(!['GET','POST','PUT','DELETE'].includes(req.method))return send(405);
 const t=now(),ip=req.socket.remoteAddress||'unknown';for(const [k,v] of rate)if(v.until<=t)rate.delete(k);if(!rate.has(ip)&&rate.size>=maxClients)return send(429,{retryMs:60000});const q=rate.get(ip)||{n:0,until:t+60000};rate.set(ip,q);if(++q.n>requestsPerMinute)return send(429,{retryMs:Math.max(1000,q.until-t)});
 if(Number(req.headers['content-length'])>maxBody){req.resume();return send(413);}
 if(['POST','PUT'].includes(req.method)&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')){req.resume();return send(415);}
 try{let n=0,chunks=[];for await(const c of req){n+=c.length;if(n>maxBody){send(413);return;}chunks.push(c);}const b=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');const a=/^FCV ([a-f0-9]{32}):([a-f0-9]{64})$/.exec(req.headers.authorization||'');const r=store.handle(req.method,req.url,{body:b,auth:a?{did:a[1],tok:a[2]}:null});return send(r.status,r.body);}catch(e){return send(e instanceof SyntaxError?400:503);}
 });server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=40;return server;
}
module.exports={createServer};
if(require.main===module){if(!process.env.FC_VAULT_DB||!process.env.FC_VAULT_ORIGINS){console.error('FC_VAULT_DB und FC_VAULT_ORIGINS erforderlich. Nur lokale Testinstanz.');process.exit(1);}process.umask(0o077);const store=createStore(process.env.FC_VAULT_DB);const s=createServer(store,{origins:process.env.FC_VAULT_ORIGINS.split(',').map(x=>x.trim()).filter(Boolean)});s.listen(Number(process.env.PORT||8920),'127.0.0.1',()=>console.log('Vault-Prototyp: nur Loopback.'));for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>s.close(()=>{store.close();process.exit(0)}));}
