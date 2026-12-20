#!/usr/bin/env python3
"""The page guard: the served page must carry what src builds, checked one named fact at a time.

Why this exists next to driftcheck.py, which already compares the whole page byte for byte: on 2026-12-20 the tree
was found building a page at 1013 while the site served 1018, and the page carried three CSS blocks (builds 1015,
1016, 1017) and a winner-screen score line that existed nowhere in src. Every number on that page was one a
numeric check would have accepted as soon as APP_BUILD was set: what was missing was CSS and markup. A byte offset
inside a 4 MB page names nothing a person can act on, so this guard checks each fact by name, and it checks the
CSS and the markup as well as the numbers.

The facts:
  1. the build number: src/js/17-app-update.js's APP_BUILD, the page's APP_BUILD, sw.js's BUILD, version.json's build.
     These four are one fact and must be equal, which is the publish rule written down on 2026-12-20: a publish that
     moves the app's BUILD moves it in src in the same commit, and a bank-only publish leaves BUILD alone and changes
     only BANKV (the service worker's cache key is fq-app-<BUILD>-<BANKV>, so a new bank still reaches a device).
     The check is equality, not "the number grew": nothing here assumes a publish moves the token at all;
  2. the bank version: bank.json, the page's embedded bank block, sw.js's BANKV;
  3. the shipped CSS and markup that no number covers (see MARKERS below);
  4. the page itself: a from-source build compared with the committed page, with the bank and the page's own
     embedded source copy masked out (both are data the build writes, and a byte inside base64 names nothing);
  5. sw.js and version.json against the build;
  6. no patch rejects (*.rej) in src: a .rej is what a failed patch leaves behind, it is not source, and two of
     them were committed on 2026-12-20 next to hunks that had in fact been applied.

Usage: python3 pageguard.py [--root .] [--quiet-notes]
Exit 0 when every fact agrees, 1 when any does not, 2 when the build itself failed.
"""
import argparse, base64, glob, json, os, re, shutil, subprocess, sys, tempfile

# The shipped work that a numeric check cannot see. Each marker is a string that must be in the built page AND in
# the committed page; the label is what a red says, so it names the work rather than a byte.
MARKERS = [
    # (label, part of the page it must be in, string, how many times)
    ('the board chip type follows its row (build 1015)', 'css',
     'font-size: clamp(11px, calc(var(--row-h, 46px) * 0.25), 15px);', 2),
    ('the board chip icon follows its row (build 1015)', 'css',
     'font-size: clamp(12px, calc(var(--row-h, 46px) * 0.28), 22px);', 2),
    ('the board keeps a chip-sized first column under 900px (build 1015)', 'css',
     'grid-template-columns: minmax(86px, min(24%, 200px)) repeat(var(--nr, 3), minmax(0, 1fr));', 1),
    ('a wide chip reads at up to 26px (build 1015)', 'css',
     'font-size: clamp(13px, calc(var(--row-h, 46px) * 0.4), 26px);', 1),
    ('a wide chip is one line with an ellipsis (build 1015)', 'css',
     "html[data-view='board'] #app .board.fq-board.catwide .col .cat > span:not(.ic)", 1),
    ('the countdown does not take a tap (build 1016)', 'css',
     '.beat {\n  pointer-events: none;\n}', 1),
    ('one or two topics keep cell-sized rows (build 1017)', 'css',
     'grid-template-rows: repeat(var(--nc, 1), minmax(46px, 92px));', 1),
    ('the winner screen has a score line (build 1017)', 'css',
     '.over.res .resline {', 1),
    ('the winner screen renders that score line (build 1017)', 'js',
     '<div class="resline">', 1),
]

BANK_RE = re.compile(r'(<script type="application/json" id="bbemb">)(.*?)(</script>)', re.S)
SRCB_RE = re.compile(r"(const SRCB=')[^']*(';)")


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read()


def regions(page):
    """The two parts of the page a marker can live in: the style block and the game's script."""
    i = page.index('<style>') + len('<style>')
    j = page.index('</style>', i)
    k = page.index('<script>', j) + len('<script>')
    l = page.index('</script>', k)
    return page[i:j], page[k:l]


def masked(page):
    """The page with its two data blocks blanked: the embedded bank and the page's own base64 source copy.
    Both are written by build.py from the tree, so neither can drift on its own, and a difference inside either is
    a byte in the middle of JSON or base64 - which is why driftcheck masks the bank and this masks both."""
    return SRCB_RE.sub(r'\1\2', BANK_RE.sub(r'\1<BANK>\3', page))


class Guard:
    def __init__(self):
        self.fail = 0
        self.notes = []

    def ok(self, msg):
        print('PASS  ' + msg)

    def bad(self, msg):
        print('FAIL  ' + msg)
        self.fail += 1

    def note(self, msg):
        self.notes.append(msg)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default='.')
    ap.add_argument('--quiet-notes', action='store_true')
    a = ap.parse_args()
    root = os.path.abspath(a.root)
    g = Guard()

    page_path = os.path.join(root, 'index.html')
    if not os.path.exists(page_path):
        print('FAIL  there is no index.html at the root of %s' % root)
        return 1
    page = read(page_path)
    sw = read(os.path.join(root, 'sw.js'))
    vj = read(os.path.join(root, 'version.json'))
    bank = json.load(open(os.path.join(root, 'bank.json'), encoding='utf-8'))
    src_js = read(os.path.join(root, 'src/js/17-app-update.js'))

    out = tempfile.mkdtemp(prefix='fq-guard-')
    try:
        before = open(page_path, 'rb').read()
        r = subprocess.run([sys.executable, 'build.py', '--bank', 'bank.json', '--out', out, '--no-root'],
                           cwd=root, capture_output=True, text=True)
        built_path = os.path.join(out, 'index.html')
        if r.returncode != 0 or not os.path.exists(built_path):
            print('FAIL  the build failed, so nothing below can be compared: ' + (r.stderr or r.stdout).strip()[-400:])
            return 2
        if open(page_path, 'rb').read() != before:
            print('FAIL  the guard rewrote the page it was checking, so its own result cannot be trusted')
            return 3
        built = read(built_path)
        built_sw = read(os.path.join(out, 'sw.js'))
        built_vj = read(os.path.join(out, 'version.json'))

        # 1. the build number, in the four places it is written
        want = int(re.search(r'const APP_BUILD=(\d+)', src_js).group(1))
        got = {
            'src/js/17-app-update.js': want,
            'index.html': int(re.search(r'const APP_BUILD=(\d+)', page).group(1)),
            'sw.js': int(re.search(r'const BUILD=(\d+)', sw).group(1)),
            'version.json': int(json.loads(vj)['build']),
        }
        if len(set(got.values())) == 1:
            g.ok('build number %d in src, the page, sw.js and version.json (one fact: BUILD moves only with app code, '
                 'and then in src too)' % want)
        else:
            g.bad('the build number disagrees: ' + ', '.join('%s %d' % (k, v) for k, v in got.items()))
        if int(json.loads(built_vj)['build']) != want or int(re.search(r'const BUILD=(\d+)', built_sw).group(1)) != want:
            g.bad('the build writes a different number than src says: version.json %s, sw.js %s'
                  % (json.loads(built_vj)['build'], re.search(r'const BUILD=(\d+)', built_sw).group(1)))

        # 2. the bank version, in the three places it is written
        m = BANK_RE.search(page)
        if not m:
            g.bad('the page has no embedded bank block (id="bbemb")')
            page_bankv = None
        else:
            try:
                page_bankv = json.loads(m.group(2)).get('version')
            except Exception as e:
                page_bankv = None
                g.bad('the page\'s embedded bank block is not JSON: %s' % e)
        sw_bankv = re.search(r"BANKV='([^']*)'", sw).group(1)
        # The rule this encodes (2026-12-20): bank.json and the worker travel together - a bank publish moves both -
        # while the page's embedded copy only refreshes when the page is rebuilt, which a bank-only publish does not
        # do. So the worker must equal bank.json exactly, and the page may be older but never newer.
        def bnum(v):
            m2 = re.search(r'(\d+)', str(v or ''))
            return int(m2.group(1)) if m2 else -1
        if page_bankv is None:
            g.bad('the page has no usable embedded bank version, so what it plays offline cannot be checked')
        elif sw_bankv != bank.get('version'):
            g.bad('the bank version disagrees between bank.json (%s) and the worker (%s): a bank publish moves both'
                  % (bank.get('version'), sw_bankv))
        elif bnum(page_bankv) > bnum(bank.get('version')):
            g.bad('the page embeds bank %s but bank.json is %s: the page is ahead of the bank it is published with'
                  % (page_bankv, bank.get('version')))
        elif page_bankv == bank.get('version'):
            g.ok('bank version %s in bank.json, the worker and the page\'s embedded copy' % page_bankv)
        else:
            g.ok('bank version %s in bank.json and the worker; the page still embeds %s'
                 % (bank.get('version'), page_bankv))
            g.note('the page embeds bank %s while bank.json is %s: the page has not been rebuilt since the bank moved, '
                   'which is what a bank-only publish looks like (BUILD unchanged, BANKV moved). The next app build '
                   'refreshes it.' % (page_bankv, bank.get('version')))
        built_bankv = re.search(r"BANKV='([^']*)'", built_sw).group(1)
        if built_bankv != sw_bankv:
            g.bad('the build writes a different bank version into sw.js than the page serves: built %s, served %s'
                  % (built_bankv, sw_bankv))

        # 3. the shipped CSS and markup that no number covers
        p_css, p_js = regions(page)
        b_css, b_js = regions(built)
        for label, part, needle, count in MARKERS:
            region = (p_css, b_css) if part == 'css' else (p_js, b_js)
            n_page, n_built = region[0].count(needle), region[1].count(needle)
            if n_page >= count and n_built >= count:
                g.ok('%s: %s (%d in the page, %d in the build)' % (part, label, n_page, n_built))
            else:
                g.bad('%s: %s is missing - the page has %d, the build has %d, %d needed'
                      % (part, label, n_page, n_built, count))

        # 4. the page itself, with the two data blocks masked
        if masked(page) == masked(built):
            g.ok('the committed page is what src builds (%d bytes, bank and the page\'s own source copy masked)'
                 % len(page.encode('utf-8')))
        else:
            pa, pb = masked(page), masked(built)
            i = next((k for k in range(min(len(pa), len(pb))) if pa[k] != pb[k]), min(len(pa), len(pb)))
            g.bad('the committed page is NOT what src builds: first difference at byte %d of %d/%d\n'
                  '        page:  ...%s\n        build: ...%s'
                  % (i, len(pa), len(pb), pa[max(0, i - 70):i + 70].replace('\n', ' '),
                     pb[max(0, i - 70):i + 70].replace('\n', ' ')))

        # 5. the two companions
        if vj == built_vj:
            g.ok('version.json is what the build writes (%s)' % vj.strip())
        else:
            g.bad('version.json is not what the build writes: page %s, build %s' % (vj.strip(), built_vj.strip()))
        for k, pat in (('BUILD', r'const BUILD=(\d+)'), ('BANKV', r"BANKV='([^']*)'")):
            if re.search(pat, sw).group(1) == re.search(pat, built_sw).group(1):
                g.ok('sw.js %s matches the build (%s)' % (k, re.search(pat, sw).group(1)))
            else:
                g.bad('sw.js %s is %s, the build writes %s'
                      % (k, re.search(pat, sw).group(1), re.search(pat, built_sw).group(1)))

        # 6. the css ratchet: tests/css-scope-baseline.txt is a ceiling on unprefixed selectors and may only go down.
        # It was raised once, 2007 -> 2021, for the 14 unprefixed selectors builds 1015-1017 shipped; the ceiling is
        # still a ceiling, and this check is what stops the next rule from being added without a namespaced file.
        base_path = os.path.join(root, 'tests/css-scope-baseline.txt')
        if os.path.exists(base_path):
            try:
                base = int(read(base_path).split()[0])
            except Exception:
                base = None
            r2 = subprocess.run([sys.executable, 'css_scope.py', '--count'], cwd=root, capture_output=True, text=True)
            if base is None or r2.returncode != 0 or not r2.stdout.strip().isdigit():
                g.bad('the css ratchet could not be read: %s' % (r2.stderr or r2.stdout).strip()[-200:])
            elif int(r2.stdout.strip()) > base:
                g.bad('css ratchet: %d unprefixed selectors, ceiling %d - a new rule landed outside a namespaced file'
                      % (int(r2.stdout.strip()), base))
            else:
                g.ok('css ratchet: %d unprefixed selectors, ceiling %d (may only go down)'
                     % (int(r2.stdout.strip()), base))
        else:
            g.bad('the css ratchet baseline tests/css-scope-baseline.txt is missing')

        # 7. patch rejects are not source
        rej = sorted(os.path.relpath(p, root) for p in glob.glob(os.path.join(root, 'src', '**', '*.rej'), recursive=True))
        if rej:
            g.bad('patch rejects are committed in the tree: %s' % ', '.join(rej))
        else:
            g.ok('no patch rejects (*.rej) in src')

        # notes: the two places a hand-edited build token does not reach. Not failures - they are what the served
        # copy already is, and the next real build writes both from src - but they are worth seeing.
        payload = SRCB_RE.search(page)
        if payload:
            try:
                inner = base64.b64decode(payload.group(0).split("'")[1]).decode('utf-8')
                m2 = re.search(r'const APP_BUILD=(\d+)', inner)
                if m2 and int(m2.group(1)) != got['index.html']:
                    g.note("the page's own embedded source copy says build %s while the page says %d: the token was "
                           "edited by hand after the build, and the next real build writes both" % (m2.group(1), got['index.html']))
            except Exception:
                g.note("the page's embedded source copy could not be decoded")
        m3 = re.match(r'// build: (\d+)', sw)
        if m3 and int(m3.group(1)) != got['sw.js']:
            g.note("sw.js's first-line comment says build %s while its BUILD is %d: the token was edited by hand after "
                   "the build, and the next real build writes both" % (m3.group(1), got['sw.js']))

        if g.notes and not a.quiet_notes:
            for n in g.notes:
                print('note  ' + n)
        print('page guard: %s' % ('every fact agrees' if g.fail == 0 else '%d fact(s) disagree' % g.fail))
        return 1 if g.fail else 0
    finally:
        shutil.rmtree(out, ignore_errors=True)


if __name__ == '__main__':
    sys.exit(main())
