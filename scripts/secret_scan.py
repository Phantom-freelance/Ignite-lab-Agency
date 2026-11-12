"""Scan working source without printing matched values. Not a history audit."""
from pathlib import Path
import re
import subprocess
import sys

RULES = {
    'jwt': re.compile(r'eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+'),
    'provider-key': re.compile(r'(?:sk[-_](?:live|test|ant)[-_][A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9-]{16,}|AKIA[A-Z0-9]{16})'),
    'credential-url': re.compile(r'(?:postgres(?:ql)?|https?|redis)://[^\s/:]+:[^\s/@]+@'),
    'private-key': re.compile(r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
    'default-password': re.compile(r'(?:change' r'me123|admin' r'123|your-super-secret-jwt-key-change-in-' r'production)'),
}

def findings(content):
    return [(line, rule) for line, text in enumerate(content.splitlines(), 1)
            for rule, pattern in RULES.items() if pattern.search(text)]

def scan(root):
    files = subprocess.check_output(['git', '-C', str(root), 'ls-files', '--cached', '--others', '--exclude-standard', '-z']).split(b'\0')
    count = 0
    for raw in sorted(set(files)):
        if not raw:
            continue
        name = raw.decode('utf-8')
        path = root / name
        if not path.is_file() or 'node_modules' in path.parts:
            continue
        if (path.name == '.env' or (path.name.startswith('.env.') and path.name != '.env.example') or path.name == 'env.local'):
            print(f'{name}: forbidden tracked/private configuration file')
            count += 1
            continue
        data = path.read_bytes()
        if b'\0' in data or path.suffix.lower() in {'.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4', '.ico', '.woff', '.woff2', '.pdf'}:
            continue
        for line, rule in findings(data.decode('utf-8', errors='replace')):
            print(f'{name}:{line}: {rule}')
            count += 1
    print(f'Secret scan: {count} findings; values suppressed')
    return bool(count)

if __name__ == '__main__':
    sys.exit(scan(Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()))
