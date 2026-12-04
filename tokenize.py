#!/usr/bin/env python3
"""Cleanup helper: in the css files given, replace every hex colour that EQUALS a token value in 00-tokens.css by var(--fq-name).
Same value, so nothing on screen changes. Usage: tokenize.py [--dry] file.css ...  (then hexcheck.py --update)"""
import re, sys, os
R = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(R, 'src', 'css')
tok = {}
for m in re.finditer(r'(--fq-[a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;', open(os.path.join(D, '00-tokens.css')).read()):
    tok.setdefault(m.group(2).lower(), m.group(1))
dry = '--dry' in sys.argv
for f in [a for a in sys.argv[1:] if not a.startswith('--')]:
    p = os.path.join(D, f); t = open(p, encoding='utf-8').read(); n = 0
    def rep(m):
        global n
        k = m.group(0).lower()
        if k in tok: n += 1; return 'var(%s)' % tok[k]
        return m.group(0)
    # keep comments and url(...) untouched
    parts = re.split(r'(/\*.*?\*/|url\([^)]*\))', t, flags=re.S)
    out = ''.join(x if (x.startswith('/*') or x.startswith('url(')) else re.sub(r'#[0-9a-fA-F]{3,8}\b', rep, x) for x in parts)
    print(f, 'replaced', n)
    if not dry: open(p, 'w', encoding='utf-8', newline='').write(out)
