#!/usr/bin/env python3
"""Separate handover runner; does not change test expectations or tracked source."""
from pathlib import Path
import argparse, subprocess, os, json, re, sys, signal, datetime
R=Path(__file__).resolve().parent
p=argparse.ArgumentParser(); p.add_argument('--project',default='01_PROJEKT'); p.add_argument('--mode',choices=['models','focus','all'],default='focus'); a=p.parse_args()
P=Path(a.project).resolve(); Q=P/'quelle'; assert (Q/'build_app.py').is_file()
L=R/'NEUE_TESTERGEBNISSE'/datetime.datetime.now().strftime('%Y%m%d_%H%M%S'); L.mkdir(parents=True,exist_ok=True)
env=os.environ.copy()
for k in ['NODE_OPTIONS','DDB_DIR','FC_OFFLINE','FC_TEST_HTML','FC_SCREENSHOTS','FC_BASELINE_OUTPUT']:env.pop(k,None)
env['HB_VERSION']='1.9.68-dev.198'
rows=[]
blocked=re.compile(r'ERR_BLOCKED_BY_ADMINISTRATOR|Cannot find module [\'"](?:playwright|aedes|websocket-stream)|Executable doesn.t exist|Host system is missing dependencies|EADDRINUSE|ERR_ACCESS_DENIED|Failed to launch browser|ENOSPC|EACCES|EPERM|Python-Testumgebung fehlt',re.I)
def run(n,cmd,cwd=Q,expected=None,timeout=300):
 f=L/(n+'.log'); rc=None; detail=''; status='OFFEN'
 try:
  with f.open('w') as out:
   proc=subprocess.Popen(cmd,cwd=cwd,env=env,stdout=out,stderr=subprocess.STDOUT,start_new_session=True)
   try:rc=proc.wait(timeout=timeout)
   except subprocess.TimeoutExpired:os.killpg(proc.pid,signal.SIGKILL);proc.wait();detail='Timeout'
  t=f.read_text(errors='replace'); hit=blocked.search(t)
  if detail:pass
  elif rc==0 and (expected is None or re.search(expected,t)):status='PASS'
  elif hit:detail=hit.group(0)
  else:status='FAIL';detail=f'Exit {rc}; erwarteter Nachweis fehlt oder Test fehlgeschlagen'
 except OSError as e:detail=str(e)
 rows.append({'suite':n,'status':status,'exit':rc,'detail':detail});print(n,status,detail,flush=True); (L/'status.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False))
 return status=='PASS'
try:
 h=subprocess.check_output(['git','rev-parse','HEAD'],cwd=P,text=True,stderr=subprocess.DEVNULL).strip()
except Exception:h='Snapshot ohne .git – siehe Exportmanifest, kein neuer HEAD'
(L/'head.txt').write_text(h+'\n')
for n in ['r108-snapshot','dev198-sync','dev198-target-generation','dev198-legacy']:run(n,['node','tests/'+n+'.test.js'])
run('d150-01-repro',['node',str(R/'03_TESTS_NACHWEISE/ZUSATZTESTS/d150-01-repro.test.js'),str(Q)])
if a.mode!='models':
 ok=run('build-raw',['bash','build.sh']);ok=run('build-app',['python3','build_app.py']) and ok;ok=run('build-www',['bash','build_www.sh']) and ok
 suites=[('multi-'+str(i),'multi',r'18\s*/\s*18 bestanden') for i in range(1,4)]+[('gk-netz-'+str(i),'gk-netz',r'37\s*/\s*37 bestanden') for i in range(1,4)]+[(n,n,None) for n in ['r118-indexeddb-browser','aud141-chronik-browser','net','wuerfel3d','handy']]
 if ok:
  for name,suite,expect in suites:run(name,['node','tests/'+suite+'.test.js'],expected=expect)
 else:
  for name,_,_ in suites:rows.append({'suite':name,'status':'OFFEN','detail':'Build nicht erfolgreich'})
 if a.mode=='all':run('full-run-all',['bash','tests/run-all.sh'],timeout=14400)
else:
 rows.append({'suite':'native/full regression','status':'OFFEN','detail':'models-Modus'})
rows.append({'suite':'real devices/game session','status':'OFFEN','detail':'manuell prüfen'})
(L/'status.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False));print('Rohlogs:',L);sys.exit(0 if all(x['status']=='PASS' for x in rows if x['suite']!='real devices/game session') else 1)
