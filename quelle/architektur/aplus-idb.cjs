'use strict';
// Native IndexedDB backend for A+ candidate, separate DB from dev.150.
// Do not activate both architectures for the same table. No localStorage fallback.
function open(factory,name='fablecrown-aplus-candidate'){
 return new Promise((resolve,reject)=>{const q=factory.open(name,1);let stopped=false;q.onupgradeneeded=()=>q.result.createObjectStore('records');q.onerror=()=>reject(q.error);q.onblocked=()=>{stopped=true;reject(Error('database upgrade blocked'));};q.onsuccess=()=>{const db=q.result;if(stopped){db.close();return;}db.onversionchange=()=>db.close();resolve({
  close:()=>db.close(),
  read(k){return new Promise((ok,no)=>{const tx=db.transaction('records','readonly'),r=tx.objectStore('records').get(k);tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error||Error('read aborted'));});},
  keys(prefix){return new Promise((ok,no)=>{const tx=db.transaction('records','readonly'),r=tx.objectStore('records').getAllKeys();tx.oncomplete=()=>ok(r.result.filter(k=>typeof k==='string'&&k.startsWith(prefix)).sort());tx.onabort=()=>no(tx.error||Error('list aborted'));});},
  mutate(k,f){return new Promise((ok,no)=>{const tx=db.transaction('records','readwrite',{durability:'strict'}),s=tx.objectStore('records'),r=s.get(k);let result,problem;r.onsuccess=()=>{try{const out=f(r.result);if(!out||typeof out.then==='function'||!Object.hasOwn(out,'value'))throw Error('synchronous transaction required');result=out.result;s.put(out.value,k);}catch(e){problem=e;tx.abort();}};tx.oncomplete=()=>ok(result);tx.onabort=()=>no(problem||tx.error||Error('commit aborted'));});}
 });};});
}
module.exports={open};
