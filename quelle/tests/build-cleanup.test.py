"""An invalid JS source must not overwrite a previous good normal build or leak check files."""
from pathlib import Path
import tempfile,subprocess,sys,shutil,hashlib,os
root=Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as directory:
    q=Path(directory)/'source';q.mkdir()
    for f in root.glob('*.js'): shutil.copy2(f,q/f.name)
    for f in ['shell.html','build_app.py']: shutil.copy2(root/f,q/f)
    for folder in ['fonts','icons']: shutil.copytree(root/folder,q/folder)
    tmp=Path(directory)/'scratch';tmp.mkdir();env={**os.environ,'TMPDIR':str(tmp),'HB_VERSION':'1.9.68-dev.191-test'}
    def run(): return subprocess.run([sys.executable,str(q/'build_app.py')],cwd=q,env=env,capture_output=True,text=True)
    def fingerprint(): return {str(f.relative_to(q/'app')):hashlib.sha256(f.read_bytes()).hexdigest() for f in (q/'app').rglob('*') if f.is_file()}
    first=run();assert first.returncode==0,first.stderr
    saved=fingerprint();checks=[]
    def check(name,result): checks.append(bool(result));print(('PASS ' if result else 'FAIL ')+name)
    check('Valid build contains standalone and PWA files',{'Heldenbuch.html','www/index.html','www/sw.js','www/manifest.webmanifest'}.issubset(saved))
    check('Successful build leaves no temporary syntax-check files',not list(tmp.iterdir()))
    with (q/'app.js').open('a') as f:f.write('\nconst = ;\n')
    failed=run();check('Invalid JavaScript fails the build',failed.returncode!=0 and 'SyntaxError' in failed.stderr)
    check('Previously valid standalone and PWA remain byte-identical',fingerprint()==saved)
    check('Failed build leaves no temporary syntax-check files',not list(tmp.iterdir()))
    print(f'{sum(checks)}/{len(checks)} passed');sys.exit(not all(checks))
