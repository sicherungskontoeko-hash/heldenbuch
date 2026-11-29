#!/usr/bin/env python3
"""Focused dev.198 runner. Raw logs on disk; stdout is deliberately small."""
from pathlib import Path
import subprocess, os, sys, signal, re, argparse
root=Path(__file__).resolve().parent
q=root/'quelle'; logs=root/'ERGEBNISSE'; logs.mkdir(exist_ok=True)
p=argparse.ArgumentParser(); p.add_argument('--nur-modelle',action='store_true'); a=p.parse_args()
subprocess.run([sys.executable,str(root/'VORBEREITEN.py')],check=True)
# Strip preload options: do not silently use the offline mock fixture.
env=os.environ.copy(); env.pop('NODE_OPTIONS',None); env.pop('DDB_DIR',None)
model=['r108-snapshot','d150-01-repro','dev198-sync','dev198-target-generation','dev198-legacy']
native=['multi-1','multi-2','multi-3','gk-netz','r118-indexeddb-browser','aud141-chronik-browser','net','wuerfel3d','handy']
rows=[]
blocked=re.compile(r'ERR_BLOCKED_BY_ADMINISTRATOR|Cannot find module [\'\"](?:playwright|aedes|websocket-stream)|Executable doesn.t exist|Host system is missing dependencies|EADDRINUSE|ERR_ACCESS_DENIED|Failed to launch browser|ENOSPC|EACCES|EPERM',re.I)
def record(name,status,detail):
 rows.append((name,status,detail)); print(f'{name}: {status}'+(f' – {detail}' if detail else ''),flush=True)
 (logs/'status.tsv').write_text('Suite\tStatus\tHinweis\n'+''.join('\t'.join(r)+'\n' for r in rows))
def run(name):
 script='multi' if name.startswith('multi-') else name
 path=logs/(name+'.log'); timeout=False
 try:
  with path.open('w') as f:
   proc=subprocess.Popen(['node','tests/'+script+'.test.js'],cwd=q,env=env,stdout=f,stderr=subprocess.STDOUT,start_new_session=True)
   try: rc=proc.wait(timeout=180)
   except subprocess.TimeoutExpired:
    timeout=True; os.killpg(proc.pid,signal.SIGKILL); proc.wait(); rc=124
 except OSError as e:
  record(name,'OFFEN',str(e)[:180]); return
 t=path.read_text(errors='replace')
 if timeout: status,detail='OFFEN','Timeout; Log prüfen'
 elif rc==0 and script=='multi' and not re.search(r'18\s*/\s*18 bestanden',t): status,detail='FAIL','18/18 nicht nachgewiesen'
 elif rc==0: status,detail='PASS','Exit 0'
 elif blocked.search(t): status,detail='OFFEN',blocked.search(t).group(0)
 else: status,detail='FAIL',f'Exit {rc}; {name}.log'
 record(name,status,detail)
for n in native:
 if a.nur_modelle: record(n,'OFFEN','nicht ausgeführt')
 else: run(n)
for n in model: run(n)
print('Zusätzlicher realer Effekt-/Gerätewechseltest: OFFEN (nicht automatisiert).')
print('Details: ERGEBNISSE/status.tsv und einzelne Logs; keine allgemeine Freigabe.')
sys.exit(0 if all(r[1]=='PASS' for r in rows) else 1)
