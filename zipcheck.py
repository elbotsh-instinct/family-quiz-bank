#!/usr/bin/env python3
"""Inspect the release zip itself, not just the build tree.

The gate checks the tree it built. This checks the file that actually ships: that the zip carries the
same version and the same bank as the page inside it, that nothing private got packed, and that the css
manifest matches the css files in the zip. A stale loose bank.json next to a fresh index.html is exactly
the kind of thing this catches.

Usage: python3 zipcheck.py /downloads/NAME.zip
"""
import hashlib, json, os, re, sys, zipfile

FORBID = [(r'\.hex$', 'a key file'), (r'fq-bank', 'the bank key'), (r'final_bank', 'a private bank'),
          (r'\.key$', 'a key file'), (r'__pycache__', 'python bytecode'), (r'\.DS_Store', 'a mac turd'),
          (r'node_modules', 'node_modules'), (r'\.zip$', 'a nested zip'), (r'(^|/)\.env', 'an env file')]
REQUIRED = ['index.html', 'version.json', 'sw.js', 'manifest.webmanifest', 'README.md', 'check.sh',
            'build.py', 'bank.json', 'src/css/order.json', 'src/js/24-wheel.js',
            'tests/fixtures/bank-pinned.json', 'tests/fixtures/bank-pinned.sha256',
            'tests/fixtures/export_bank.json']


def items(bank):
    return sum(len(c.get(k) or []) for c in bank.get('cats', []) for k in c if isinstance(c.get(k), list))


def main():
    if len(sys.argv) < 2:
        print('FAIL  artefact: no zip given')
        return 1
    path = sys.argv[1]
    if not os.path.isfile(path):
        print('FAIL  artefact: %s does not exist' % path)
        return 1
    raw = open(path, 'rb').read()
    z = zipfile.ZipFile(path)
    names = [n for n in z.namelist() if not n.endswith('/')]
    bad = []
    for pat, why in FORBID:
        for n in names:
            if re.search(pat, n, re.I):
                bad.append('%s (%s)' % (n, why))
    if bad:
        print('FAIL  artefact: private or junk files inside the zip: %s' % ', '.join(sorted(set(bad))[:8]))
        return 1
    print('PASS  artefact: %d files, %d bytes, md5 %s, nothing private inside (no key, no private bank, no bytecode)'
          % (len(names), len(raw), hashlib.md5(raw).hexdigest()))
    missing = [r for r in REQUIRED if r not in names]
    if missing:
        print('FAIL  artefact: missing from the zip: %s' % ', '.join(missing))
        return 1
    print('PASS  artefact: index.html, version.json, sw.js, manifest, README, check.sh, build.py, bank.json, css manifest and the test fixtures are all in the zip')

    html = z.read('index.html').decode('utf-8')
    ver = re.search(r"const VER='([^']+)'", html).group(1)
    build = re.search(r'const APP_BUILD=(\d+)', html).group(1)
    vj = json.loads(z.read('version.json').decode('utf-8'))
    same = vj.get('version') == ver and str(vj.get('build')) == build
    print(('PASS' if same else 'FAIL') + '  artefact: index.html is VER %s / build %s and version.json says %s / %s'
          % (ver, build, vj.get('version'), vj.get('build')))
    if not same:
        return 1

    # 9.52: the link is the product now, so the three files a browser needs must agree with each other.
    # sw.js is the file that decides whether a new build is picked up, and it only accepts a page whose
    # APP_BUILD matches its own BUILD, so a mismatched pair would silently pin him to the old build.
    sw = z.read('sw.js').decode('utf-8')
    swb = re.search(r'const BUILD=(\d+)', sw)
    reg = re.search(r"serviceWorker\s*\.\s*register\(\s*['\"]([^'\"]+)", html)
    swok = bool(swb) and swb.group(1) == build and bool(reg) and reg.group(1).split('?')[0].endswith('sw.js')
    print(('PASS' if swok else 'FAIL') + '  artefact: the page registers %s and sw.js is build %s against the page build %s'
          % ((reg.group(1) if reg else 'nothing'), (swb.group(1) if swb else '?'), build))
    if not swok:
        return 1

    # 1120: THE PAGE CARRIES A STAMP, NOT THE BANK. Since 1098 the page's #bbemb block holds only the bank's version -
    # the questions are bank.json, fetched, so that a bank publish does not need a new page - and this check kept asking
    # for the questions inside the page. It therefore failed on every current tree: on v629 the page carries
    # {"version":"v629"} and the zip's bank.json carries 5,794 questions, so items() were 0 and 5,794 and the release
    # script stopped at the artefact check. What must hold now is what the design says: the stamp names the same version
    # as bank.json, and the bank in the zip is the one with the questions in it.
    bank = json.loads(z.read('bank.json').decode('utf-8'))
    emb = json.loads(re.search(r'id="bbemb">(.*?)</script>', html, re.S).group(1))
    nbank = items(bank)
    same_bank = emb.get('version') == bank.get('version') and nbank > 0 and (items(emb) in (0, nbank))
    print(('PASS' if same_bank else 'FAIL') + '  artefact: the page stamps bank %s (%d items in the page) and the loose bank.json in the zip is %s (%d items)'
          % (emb.get('version'), items(emb), bank.get('version'), nbank))
    if not same_bank:
        return 1

    order = json.loads(z.read('src/css/order.json').decode('utf-8'))
    listed = [f for g in order['groups'] for f in g['files']]
    on_disk = sorted(os.path.basename(n) for n in names if re.match(r'src/css/[^/]+\.css$', n))
    miss = [f for f in listed if 'src/css/' + f not in names]
    extra = [f for f in on_disk if f not in listed]
    okcss = not miss and not extra
    print(('PASS' if okcss else 'FAIL') + '  artefact: the css manifest lists %d files, all of them in the zip, and no css file is missing from the manifest%s'
          % (len(listed), '' if okcss else ' (missing %s / unlisted %s)' % (miss, extra)))
    return 0 if okcss else 1


if __name__ == '__main__':
    sys.exit(main())
