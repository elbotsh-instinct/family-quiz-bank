#!/usr/bin/env python3
"""Ratchet for hex colours in src/css, keyed by the colour itself and not by the file it sits in.

Why by colour: file names move during refactors (21-mini-games.css became 24-mini-games.css in the
section work) and a ratchet keyed on names then reports every existing colour in that file as new.
The count that matters is how many times a colour is used anywhere in src/css; that cannot be fooled
by a rename and it still catches a new colour being introduced.

10-tokens.css and the font files are skipped: the tokens file is where colours are supposed to live.
Replacing a hex with var(--fq-...) lowers the count; then run `python3 hexcheck.py --update` to lower
the baseline. The baseline can only go down.
"""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(ROOT, 'tests', 'hex-baseline.json')
SKIP = ('10-tokens.css', '12-font-arabic.css', '35-font-ext.css', '36-font-latin.css')


def totals():
    d = {}
    for p in sorted(glob.glob(os.path.join(ROOT, 'src', 'css', '*.css'))):
        n = os.path.basename(p)
        if n in SKIP:
            continue
        t = open(p, encoding='utf-8').read()
        t = re.sub(r'/\*.*?\*/', '', t, flags=re.S)
        t = re.sub(r'url\([^)]*\)', '', t)
        for m in re.finditer(r'#[0-9a-fA-F]{3,8}\b', t):
            k = m.group(0).lower()
            d[k] = d.get(k, 0) + 1
    return d


cur = totals()
if '--init' in sys.argv or not os.path.exists(BASE):
    json.dump({'_totals': cur}, open(BASE, 'w'), indent=0, sort_keys=True)
    print('baseline written', sum(cur.values()))
    sys.exit(0)
raw = json.load(open(BASE))
base = raw.get('_totals')
if base is None:  # an old per-file baseline: fold it into totals so it keeps working
    base = {}
    for f, c in raw.items():
        for k, n in c.items():
            base[k] = base.get(k, 0) + n
bad = ['%s used %d times, baseline %d' % (k, n, base.get(k, 0)) for k, n in cur.items() if n > base.get(k, 0)]
tot = sum(cur.values())
btot = sum(base.values())
if '--update' in sys.argv and not bad:
    json.dump({'_totals': cur}, open(BASE, 'w'), indent=0, sort_keys=True)
    print('baseline lowered to', tot)
    sys.exit(0)
if bad:
    print('FAIL  new hex colours outside the tokens file:')
    for b in bad[:15]:
        print('   ' + b)
    sys.exit(1)
print('PASS  hex colours: %d (baseline %d, goal 0)' % (tot, btot))
