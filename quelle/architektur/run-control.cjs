'use strict';
// Narrow reproducible control runner; NOT full product acceptance.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const arch=__dirname,root=path.dirname(arch),out=process.argv[2]?path.resolve(process.argv[2]):fs.mkdtempSync(path.join(os.tmpdir(),'fc-control-'));
fs.mkdirSync(out,{recursive:true});const records=[];
const python=process.env.FC_PYTHON||(fs.existsSync(path.join(root,'node_modules/.fc-python/bin/python'))?path.join(root,'node_modules/.fc-python/bin/python'):'python3');
function run(group,name,exe,args,cwd){const log=path.join(out,group+'--'+name+'.log');const started=Date.now(),r=spawnSync(exe,args,{cwd,encoding:'utf8',timeout:180000,maxBuffer:32*1024*1024});const raw=[r.stdout,r.stderr,r.error?.message].filter(Boolean).join('\n');fs.writeFileSync(log,raw);const status=r.status===0?'PASS':group==='native'&&r.status===77&&raw.includes('ERR_BLOCKED_BY_ADMINISTRATOR')?'BLOCKED':'FAIL';records.push({group,name,status,exit:r.status,signal:r.signal,ms:Date.now()-started,log:path.basename(log)});console.log(`${group} ${status} ${name} (${r.status??r.signal??'spawn error'})`);return status;}
for(const f of fs.readdirSync(arch).filter(x=>x.endsWith('.test.cjs')).sort())run('candidate',f,process.execPath,[f],arch);
run('baseline-reproduction','baseline-check.cjs',process.execPath,['baseline-check.cjs'],arch);
run('build','standalone','bash',['build.sh'],root);
run('build','pwa',python,['build_app.py'],root);
const product=['d150-01-effect-capacity','d150-02-capacity','d150-02-search','d150-06-recharge','aud141-chronik','aud141-close','aud141-structure-network','aud141-structure','dev41-vault','dev53-vault','max-crypto','max-effects','max-journal','max-live-socket','max-property','max-snapshot','qa01','r108-network','r108-mixed-retirement','r108-snapshot','r118-atomic','r118-authority','r118-identity','r118-order','r124-character-id','r124-round','r124-storage-recovery','r124-storage-ui','r132-order-groups','r132-player-doc','r132-storage-queue','r132-turn','r136-id-paths','r136-init-tie','r136-manifest-turn','r136-retained-order','takeover-sw','vault'];
for(const n of product)run('product',n,process.execPath,['tests/'+n+'.test.js'],root);
run('product-ui-offline','aplus-product-ui.test.py',python,['aplus-product-ui.test.py','--offline'],arch);
run('product-ui-offline','aplus-product-hero',python,['aplus-product-ui.test.py','--offline','--hero'],arch);
for(const f of ['aplus-product-ui.test.py','aplus-idb-native.test.py','aplus-ui-npc-native.test.py','aplus-ui-lifecycle-native.test.py'])run('native',f,python,[f],arch);
run('native','aplus-product-hero',python,['aplus-product-ui.test.py','--hero'],arch);
const groups={};for(const r of records){const g=groups[r.group]??={PASS:0,FAIL:0,BLOCKED:0};g[r.status]++;}
const head=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout?.trim()||null;
const summary={head,node:process.version,groups,releaseApproval:false,limitations:['Candidate tests are not product integration.','Baseline reproduction PASS means known original defects are still reproduced.',`Only ${product.length} selected product suites; no full browser/standard-broker/device acceptance.`],records};fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify({groups,out,releaseApproval:false},null,2));process.exitCode=records.some(r=>r.status==='FAIL')?1:records.some(r=>r.status==='BLOCKED')?77:0;
