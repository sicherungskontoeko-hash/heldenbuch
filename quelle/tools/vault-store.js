/* V3 candidate: durable, transactional Vault API. Not a public service; deploy only after review. Node >=22.13. */
'use strict';
const {DatabaseSync}=require('node:sqlite');
const {createHash,timingSafeEqual}=require('node:crypto');
const ID=/^[a-f0-9]{32}$/, TOKEN=/^[a-f0-9]{64}$/;
const hash=s=>createHash('sha256').update(s).digest('hex');
const eq=(s,h)=>typeof s==='string'&&TOKEN.test(s)&&typeof h==='string'&&timingSafeEqual(Buffer.from(hash(s),'hex'),Buffer.from(h,'hex'));
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const id=s=>typeof s==='string'&&ID.test(s), token=s=>typeof s==='string'&&TOKEN.test(s);
const device=d=>obj(d)&&id(d.did)&&token(d.tok);
function b64(s,max,min=0){if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||!(/^[A-Za-z0-9+/]+={0,2}$/).test(s))return false;const b=Buffer.from(s,'base64');return b.length>=min&&b.length<=max&&b.toString('base64')===s;}
function boxOK(b,max,pair=false){return obj(b)&&Object.keys(b).every(k=>['iv','ct',...(pair?[]:['v'])].includes(k))&&(pair||b.v===2)&&b64(b.iv,12,12)&&b64(b.ct,max,16);}
const response=(status,body)=>({status,body});
function createStore(file,o={}){
 const db=new DatabaseSync(file); const now=o.now||Date.now, ttl=o.ttl??600000, hist=o.hist??10, maxBytes=o.maxBytes??400000, maxVaultBytes=o.maxVaultBytes??20*1024*1024,maxObj=o.maxObj??2000,maxDevices=o.maxDevices??20,maxVaults=o.maxVaults??1000;
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS vaults(vid TEXT PRIMARY KEY, rauth TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS devices(vid TEXT NOT NULL REFERENCES vaults(vid) ON DELETE CASCADE,did TEXT NOT NULL,tok TEXT NOT NULL,at INTEGER NOT NULL,seen INTEGER NOT NULL,box TEXT,PRIMARY KEY(vid,did));
 CREATE TABLE IF NOT EXISTS versions(vid TEXT NOT NULL REFERENCES vaults(vid) ON DELETE CASCADE,oid TEXT NOT NULL,rev INTEGER NOT NULL,box TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(vid,oid,rev));
 CREATE TABLE IF NOT EXISTS pairs(pid TEXT PRIMARY KEY,vid TEXT NOT NULL REFERENCES vaults(vid) ON DELETE CASCADE,box TEXT NOT NULL,exp INTEGER NOT NULL);`);
 const get=(q,...a)=>db.prepare(q).get(...a), all=(q,...a)=>db.prepare(q).all(...a), run=(q,...a)=>db.prepare(q).run(...a);
 const cnt=(q,...a)=>get(q,...a).n;
 const addDev=(vid,d)=>{if(get('SELECT did FROM devices WHERE vid=? AND did=?',vid,d.did))return 409;if(cnt('SELECT count(*) n FROM devices WHERE vid=?',vid)>=maxDevices)return 507;run('INSERT INTO devices(vid,did,tok,at,seen) VALUES(?,?,?,?,?)',vid,d.did,hash(d.tok),now(),now());return 201;};
 function route(m,path,x){const b=x.body??{},a=x.auth; if(!obj(b)||typeof path!=='string'||path.length>200||!/^\/v1\/[a-z0-9/]+$/.test(path))return response(400); const s=path.split('/').slice(1); if(s.some(p=>!p))return response(404);
  if(s[1]==='pair'&&s.length===3&&m==='POST'&&id(s[2])){if(!device(b.dev))return response(400); const p=get('SELECT * FROM pairs WHERE pid=?',s[2]);if(!p)return response(404);if(p.exp<=now()){run('DELETE FROM pairs WHERE pid=?',s[2]);return response(410);}const st=addDev(p.vid,b.dev);if(st!==201)return response(st);run('DELETE FROM pairs WHERE pid=?',s[2]);return response(200,{vid:p.vid,box:JSON.parse(p.box)});}
  if(s[1]!=='vault'||!id(s[2]))return response(404);const vid=s[2],r=s.slice(3),v=get('SELECT * FROM vaults WHERE vid=?',vid);
  if(m==='POST'&&!r.length){if(!device(b.dev)||!token(b.rauth))return response(400);if(v)return response(409);if(cnt('SELECT count(*) n FROM vaults')>=maxVaults)return response(507);run('INSERT INTO vaults VALUES(?,?)',vid,hash(b.rauth));return response(addDev(vid,b.dev));}
  if(m==='POST'&&r.length===1&&r[0]==='dev'){if(!v||!eq(b.rauth,v.rauth))return response(401);if(!device(b.dev))return response(400);return response(addDev(vid,b.dev));}
  const d=v&&device(a)&&get('SELECT * FROM devices WHERE vid=? AND did=?',vid,a.did);if(!d||!eq(a.tok,d.tok))return response(401);
  run('UPDATE devices SET seen=? WHERE vid=? AND did=?',now(),vid,a.did);
  if(m==='DELETE'&&!r.length){run('DELETE FROM vaults WHERE vid=?',vid);return response(200);}
  if(m==='GET'&&r.length===1&&r[0]==='meta')return response(200,Object.fromEntries(all('SELECT oid,max(rev) rev FROM versions WHERE vid=? GROUP BY oid',vid).map(x=>[x.oid,x.rev])));
  if(r[0]==='obj'&&id(r[1])){const oid=r[1];const old=get('SELECT rev,box FROM versions WHERE vid=? AND oid=? ORDER BY rev DESC LIMIT 1',vid,oid);
   if(m==='GET'&&r.length===2)return old?response(200,{rev:old.rev,box:JSON.parse(old.box)}):response(404);
   if(m==='GET'&&r.length===3&&r[2]==='hist')return response(200,all('SELECT rev,box,at FROM versions WHERE vid=? AND oid=? ORDER BY rev',vid,oid).map(x=>({...x,box:JSON.parse(x.box)})));
   if(m==='PUT'&&r.length===2){if(!obj(b.box))return response(400);const raw=JSON.stringify(b.box);if(Buffer.byteLength(raw)>maxBytes)return response(413);if(!boxOK(b.box,maxBytes))return response(400);const cur=old?.rev??0;if(!Number.isSafeInteger(b.rev)||!Number.isSafeInteger(b.ifMatch)||b.ifMatch<0||b.rev!==b.ifMatch+1)return response(400);if(old&&b.rev===cur&&raw===old.box)return response(200,{rev:cur,replay:true});if(b.ifMatch!==cur)return response(409,{rev:cur});if(!old&&cnt('SELECT count(DISTINCT oid) n FROM versions WHERE vid=?',vid)>=maxObj)return response(507);
    const drop=cnt('SELECT coalesce(sum(length(box)),0) n FROM versions WHERE vid=? AND oid=? AND rev<=?',vid,oid,b.rev-hist);const used=cnt('SELECT coalesce(sum(length(box)),0) n FROM versions WHERE vid=?',vid);if(used-drop+raw.length>maxVaultBytes)return response(507);
    run('INSERT INTO versions VALUES(?,?,?,?,?)',vid,oid,b.rev,raw,now());run('DELETE FROM versions WHERE vid=? AND oid=? AND rev<=?',vid,oid,b.rev-hist);return response(cur?200:201,{rev:b.rev});}
  }
  if(r[0]==='dev'){if(m==='GET'&&r.length===1)return response(200,all('SELECT did,box,at,seen FROM devices WHERE vid=?',vid).map(x=>({...x,box:x.box?JSON.parse(x.box):undefined})));if(r.length===2&&id(r[1])){if(m==='PUT'&&r[1]===a.did){if(!boxOK(b.box,2048))return response(400);run('UPDATE devices SET box=? WHERE vid=? AND did=?',JSON.stringify(b.box),vid,a.did);return response(200);}if(m==='DELETE'){const n=run('DELETE FROM devices WHERE vid=? AND did=?',vid,r[1]).changes;if(n)run('DELETE FROM pairs WHERE vid=?',vid);return response(n?200:404);}}}
  if(m==='POST'&&r.length===1&&r[0]==='pair'){if(!id(b.pid)||!boxOK(b.box,2048,true))return response(400);run('DELETE FROM pairs WHERE exp<=?',now());if(get('SELECT pid FROM pairs WHERE pid=?',b.pid))return response(409);if(cnt('SELECT count(*) n FROM pairs WHERE vid=?',vid)>=3)return response(429,{retryMs:ttl});const exp=now()+ttl;run('INSERT INTO pairs VALUES(?,?,?,?)',b.pid,vid,JSON.stringify(b.box),exp);return response(201,{exp});}
  return response(404);
 }
 return {handle(m,path,x={}){db.exec('BEGIN IMMEDIATE');try{const r=route(m,path,x);db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}},close(){db.close();}};
}
module.exports={createStore};
