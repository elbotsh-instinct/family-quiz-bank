# The service worker cache name carries the bank version (9.55). Builds the tree with the real bank and with a
# copy whose version is changed, and checks that sw.js differs and names the version in its cache name.
import json, os, re, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
bank = json.load(open(os.path.join(root, 'bank.json'), encoding='utf-8'))
t = tempfile.mkdtemp(); fails = 0
def ok(n, c):
    global fails; print(('PASS ' if c else 'FAIL ') + n); fails += 0 if c else 1
def build(tag, b):
    bp = os.path.join(t, tag + '.json'); json.dump(b, open(bp, 'w', encoding='utf-8'), ensure_ascii=False)
    out = os.path.join(t, tag); subprocess.run([sys.executable, os.path.join(root, 'build.py'), '--bank', bp, '--out', out], cwd=root, check=True, capture_output=True)
    return open(os.path.join(out, 'sw.js'), encoding='utf-8').read()
a = build('a', bank); b2 = dict(bank); b2['version'] = 'v9999'; b = build('b', b2); a2 = build('a2', bank)
ca = re.search(r"C='fq-app-'\+BUILD\+'-'\+BANKV", a); va = re.search(r"BANKV='([^']*)'", a); vb = re.search(r"BANKV='([^']*)'", b)
ok('the cache name is built from BUILD and the bank version', bool(ca))
ok('sw.js names the real bank version (%s)' % (va.group(1) if va else None), bool(va) and va.group(1) == str(bank['version']))
ok('a bank-only change (same build) changes sw.js (%s vs %s)' % (va and va.group(1), vb and vb.group(1)), a != b and bool(vb) and vb.group(1) == 'v9999')
ok('the same bank gives the same sw.js', a == a2)
ok('no placeholder is left', '%%' not in a)
print('BANK SW CACHE FAILED' if fails else 'BANK SW CACHE ALL PASSED'); sys.exit(1 if fails else 0)
