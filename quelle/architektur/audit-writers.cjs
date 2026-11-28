'use strict';
// Static inventory only. Run with TypeScript 5.x available on NODE_PATH.
// No app code is executed or modified. Dynamic aliases and indirect calls need manual review.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const groups={combat:['saveCombat','hpSaveCombat','hpPrepareEffects','effSave','updNpc','hpWriteOp','hpPublish','hpLifePersist','hpEndStore','hpRetryEnd','hpResolveOrder'],hero:['commit','commitChar','persist','atomicStage','atomicCommit','atomicDrain','atomicEnqueue','atomicAdopt'],table:['saveMeta','queueMe','writeMe','setMyInit','hpAcceptCombat','applyMeta','applyMercy'],book:['chrAdd','chrSaveDb','chrTx','chrDrain','advSave','advSetSt','kbSave','kbSaveDb']};
const lookup=new Map(Object.entries(groups).flatMap(([g,names])=>names.map(n=>[n,g])));
const rows=[];let files=0;
const add=(file,src,node,group,call,kind)=>{const pos=src.getLineAndCharacterOfPosition(node.getStart(src));let p=node.parent,scope='(top-level)';while(p){if(ts.isFunctionLike(p)){if(p.name){scope=p.name.getText(src);break;}if(ts.isVariableDeclaration(p.parent)){scope=p.parent.name.getText(src);break;}}p=p.parent;}rows.push([file,pos.line+1,pos.character+1,group,call,kind,scope]);};
for(const file of fs.readdirSync(root).filter(x=>x.endsWith('.js')).sort()){
 const src=ts.createSourceFile(file,fs.readFileSync(path.join(root,file),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);files++;
 if(src.parseDiagnostics.length)throw Error(file+': '+src.parseDiagnostics.map(x=>x.messageText).join(';'));
 function walk(n){
  if(ts.isCallExpression(n)){
   const e=n.expression;
   if(ts.isIdentifier(e)&&lookup.has(e.text))add(file,src,n,lookup.get(e.text),e.text,'direct call');
   if(ts.isPropertyAccessExpression(e)){
    const name=e.name.text,receiver=e.expression.getText(src);
    if(['setItem','removeItem','clear'].includes(name)&&['localStorage','sessionStorage'].includes(receiver))add(file,src,n,'storage',receiver+'.'+name,'direct storage');
    else if(['put','add','delete','clear','transaction'].includes(name)&&/^(?:[A-Za-z_$][\w$]*|\w+\.objectStore\([^)]*\))$/.test(receiver)&&['atomicstore.js','chronik.js'].includes(file))add(file,src,n,'storage',receiver+'.'+name,'candidate storage method');
    else if(['set','delete','update'].includes(name)&&/^(?:DB\.|(?:combatRef|metaRef)\(|DB\?\.|HBDB\.)/.test(receiver))add(file,src,n,'transport',receiver+'.'+name,'direct transport');
   }
  }
  if(ts.isBinaryExpression(n)&&n.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&n.operatorToken.kind<=ts.SyntaxKind.LastAssignment&&ts.isPropertyAccessExpression(n.left)&&n.left.expression.getText(src)==='S'&&['combat','combatRemote','combatPend','meta','myInit','chars','hb','cur'].includes(n.left.name.text))add(file,src,n,'state',n.left.getText(src),'state assignment');
  ts.forEachChild(n,walk);
 }walk(src);
}
const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
const out=[['file','line','column','group','call','kind','scope'],...rows].map(r=>r.map(quote).join(',')).join('\n')+'\n';
if(process.argv.includes('--check')){const prior=fs.readFileSync(path.join(__dirname,'WRITER_INVENTORY_DEV162.csv'),'utf8');if(out!==prior)throw Error('Inventory drift; review changed paths before updating');}else process.stdout.write(out);
const counts=Object.fromEntries([...new Set(rows.map(r=>r[3]))].map(g=>[g,rows.filter(r=>r[3]===g).length]));console.error(JSON.stringify({files,rows:rows.length,counts}));
