#!/usr/bin/env python3
"""Ratchet for hex colours in src/css. Counts every hex colour per file (00-tokens.css and the font files are skipped).
Fails if any (file, colour) now has MORE uses than tests/hex-baseline.json. Replacing hex with var(--fq-...) lowers the
count; then run `python3 hexcheck.py --update` to lower the baseline. The baseline can only go down."""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(ROOT, 'tests', 'hex-baseline.json')
SKIP = ('00-tokens.css', '02-font-cairo-arabic.css', '08-font-cairo-ext.css', '09-font-cairo-latin.css')
def count():
    d = {}
    for p in sorted(glob.glob(os.path.join(ROOT, 'src', 'css', '*.css'))):
        n = os.path.basename(p)
        if n in SKIP: continue
        t = open(p, encoding='utf-8').read()
        t = re.sub(r'/\*.*?\*/', '', t, flags=re.S)
        t = re.sub(r'url\([^)]*\)', '', t)
        c = {}
        for m in re.finditer(r'#[0-9a-fA-F]{3,8}\b', t):
            k = m.group(0).lower(); c[k] = c.get(k, 0) + 1
        d[n] = c
    return d
cur = count()
if '--init' in sys.argv or not os.path.exists(BASE):
    json.dump(cur, open(BASE, 'w'), indent=0, sort_keys=True); print('baseline written', sum(sum(v.values()) for v in cur.values())); sys.exit(0)
base = json.load(open(BASE)); bad = []
for f, c in cur.items():
    for k, n in c.items():
        if n > base.get(f, {}).get(k, 0): bad.append('%s: %s used %d times, baseline %d' % (f, k, n, base.get(f, {}).get(k, 0)))
tot = sum(sum(v.values()) for v in cur.values()); btot = sum(sum(v.values()) for v in base.values())
if '--update' in sys.argv and not bad:
    json.dump(cur, open(BASE, 'w'), indent=0, sort_keys=True); print('baseline lowered to', tot); sys.exit(0)
if bad:
    print('FAIL  new hex colours outside the tokens file:'); [print('   ' + b) for b in bad[:15]]; sys.exit(1)
print('PASS  hex colours: %d (baseline %d, goal 0)' % (tot, btot))
