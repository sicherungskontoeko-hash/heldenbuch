'use strict';
// Typed costs for stable item UIDs. This is not a general inventory diff or
// a shared inventory. The trusted local adapter supplies the actual rule
// eligibility/max policy; unrelated inventory edits are not action costs.
const copy=structuredClone,fail=m=>{throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
function map(items){if(!Array.isArray(items))fail('invalid item list');const out=new Map();for(const [index,item] of items.entries()){if(!item||typeof item.uid!=='string'||!item.uid||out.has(item.uid))fail('missing or duplicate item identity');out.set(item.uid,{item,index});}return out;}
function debits(before,after,policy){if(eq(before.items,after.items))return [];if(typeof policy!=='function')fail('inventory costs require explicit adapter');const a=map(before.items||[]),b=map(after.items||[]),out=[];
 for(const [uid,{item,index}] of a){const next=b.get(uid)?.item;if(eq(item,next))continue;const p=policy(before,uid);if(!p)fail('item not eligible');let mode,amount;
  if(p.consumable){const qty=item.qty??1,n=next?(next.qty??1):0;if(!int(qty,1,9999)||!int(n,0,qty-1)||next&&!eq({...item,qty:n},next)||next&&n===0)fail('invalid consumption');mode='quantity';amount=qty-n;}
  else{const old=item.chgU??0,n=next?.chgU;if(!next||!int(p.chargeMax,1,99)||!int(old,0,p.chargeMax)||!int(n,old+1,p.chargeMax)||!eq({...item,chgU:n},next))fail('invalid charge debit');mode='charge';amount=n-old;}
  out.push({uid,index,mode,amount,before:copy(item),after:next?copy(next):null});
 }
 if([...b.keys()].some(k=>!a.has(k))||!eq([...a.keys()].filter(k=>b.has(k)),[...b.keys()]))fail('unrelated inventory edit');return out;
}
function refund(items,rows){const out=copy(items||[]);for(const d of rows){const current=out.find(x=>x.uid===d.uid);if(!eq(current??null,d.after))fail('item changed: manual reconciliation required');}for(const d of [...rows].sort((a,b)=>a.index-b.index)){const i=out.findIndex(x=>x.uid===d.uid);if(i>=0)out[i]=copy(d.before);else out.splice(d.index,0,copy(d.before));}return out;}
module.exports={debits,refund};
