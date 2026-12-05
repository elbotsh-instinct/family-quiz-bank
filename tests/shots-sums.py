# Hash manifest for a shot set, so a baseline can live in the repo as text instead of 50 MB of PNGs.
#   python3 tests/shots-sums.py make OUTDIR tests/shots-baseline.sha256
#   python3 tests/shots-sums.py check tests/shots-baseline.sha256 OUTDIR
# A clean clone regenerates the shots with tests/gate-shots.sh, then "check" proves it matches.
import hashlib, os, sys
def sums(d):
    out = {}
    for f in sorted(os.listdir(d)):
        if f.endswith('.png'):
            out[f] = hashlib.sha256(open(os.path.join(d, f), 'rb').read()).hexdigest()
    return out
mode = sys.argv[1]
if mode == 'make':
    d, mf = sys.argv[2], sys.argv[3]
    s = sums(d)
    with open(mf, 'w') as fh:
        fh.write('# shots manifest: %d files\n' % len(s))
        for k, v in s.items():
            fh.write('%s  %s\n' % (v, k))
    print('wrote', mf, len(s), 'files')
elif mode == 'check':
    mf, d = sys.argv[2], sys.argv[3]
    want = {}
    for line in open(mf):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        h, k = line.split('  ', 1)
        want[k] = h
    got = sums(d)
    missing = [k for k in want if k not in got]
    extra = [k for k in got if k not in want]
    diff = [k for k in want if k in got and want[k] != got[k]]
    print('manifest', len(want), 'shots', len(got), 'missing', len(missing), 'extra', len(extra), 'different', len(diff))
    for k in (missing + diff + extra)[:20]:
        print(' ', k)
    sys.exit(1 if (missing or extra or diff) else 0)
else:
    print('usage: make OUTDIR MANIFEST | check MANIFEST OUTDIR')
    sys.exit(2)
