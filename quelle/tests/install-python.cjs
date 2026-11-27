// npm ci installs the pinned Python test dependencies into an isolated environment.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const venv = path.join(root, 'node_modules', '.fc-python');
const python = process.env.PYTHON || 'python3';
execFileSync(python, ['-m', 'venv', venv], {stdio:'inherit'});
const bin = path.join(venv, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
execFileSync(bin, ['-m','pip','install','--disable-pip-version-check','--requirement',path.join(__dirname,'requirements.lock')], {stdio:'inherit'});
