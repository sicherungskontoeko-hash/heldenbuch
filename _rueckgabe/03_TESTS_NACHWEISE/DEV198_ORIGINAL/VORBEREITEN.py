from pathlib import Path
import hashlib,json
r=Path(__file__).resolve().parent
m=json.loads((r/'SHA256.json').read_text())
p=r/'quelle/app/www/index.html'; raw=p.read_bytes()
assert hashlib.sha256(raw).hexdigest()==m['pwa'], 'PWA SHA256 stimmt nicht'
s=raw.replace(b'\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',b'',1)
assert hashlib.sha256(s).hexdigest()==m['standalone'], 'Standalone SHA256 stimmt nicht'
(r/'quelle/index.html').write_bytes(s)
print('Build SHA256 OK: '+m['head'])
