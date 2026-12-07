#!/usr/bin/env python3
"""Build the quiz game from src/ into dist/.

Usage:  python3 build.py [--bank PATH_TO_bank.json]

Output (dist/):
  index.html     the whole game in ONE file (css + js + fonts + built-in question bank)
  version.json   what the in-game "update" button looks for
  sw.js, manifest.webmanifest, icon-*.png   copied from src/static/

The game stays a single file on purpose: the service worker, the update
button, offline use and the Android app's bundled copy all rely on that.
"""
import argparse, base64, glob, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src')


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read()


def join_dir(sub, ext):
    """Concatenate src/<sub>/*.<ext> in name order, with nothing added between files."""
    files = sorted(glob.glob(os.path.join(SRC, sub, '*.' + ext)))
    return ''.join(read(p) for p in files)



IMPORTANT_MAX = 107          # ratchet: the count must not go up. Lower it when a cut lands.
LATE_LAYER_MAX_LINES = 435   # ratchet: the late layer does not grow without a decision.


def join_css():
    """Concatenate the css files in the order src/css/order.json gives, with a separator comment per group.
    The manifest is the arrangement; if a file on disk is not in it, or the order disagrees, the build stops."""
    spec = json.load(open(os.path.join(SRC, 'css', 'order.json'), encoding='utf-8'))
    on_disk = sorted(os.path.basename(p) for p in glob.glob(os.path.join(SRC, 'css', '*.css')))
    listed = [f for g in spec['groups'] for f in g['files']]
    missing = [f for f in on_disk if f not in listed]
    absent = [f for f in listed if f not in on_disk]
    if missing or absent:
        raise SystemExit('css/order.json does not match the files on disk. Not in the manifest: %s. In the '
                         'manifest but not on disk: %s.' % (missing or 'none', absent or 'none'))
    if listed != on_disk:
        raise SystemExit('css/order.json order disagrees with the file order on disk: manifest %s, disk %s'
                         % (listed, on_disk))
    out = []
    for g in spec['groups']:
        out.append('/* ===== %s: %s ===== */\n' % (g['name'], g['why']))
        out.extend(read(os.path.join(SRC, 'css', f)) for f in g['files'])
    css = ''.join(out)
    n = css.count('!important')
    if n > IMPORTANT_MAX:
        raise SystemExit('!important count went up: %d, limit %d. Cut one first or raise the limit on purpose.'
                         % (n, IMPORTANT_MAX))
    late = os.path.join(SRC, 'css', '43-late-layer-settings.css')
    lines = len(read(late).splitlines())
    if lines > LATE_LAYER_MAX_LINES:
        raise SystemExit('the late layer grew: %d lines, limit %d. That needs a decision, not a build.'
                         % (lines, LATE_LAYER_MAX_LINES))
    return css


HEADER = '<!-- All rights reserved. (c) 2026 Abdelrahman Shaaban. Family quiz game "Mosabaqat El-Eila". Copying or reuse without written permission is not allowed. -->\n'
GUARD_DIR = os.environ.get('FQ_GUARD_DIR', '/tmp/w/guard')


def protect_parts(css, js):
    """Minify the CSS and minify + obfuscate the JS. The three marker blocks the in-game export looks for by text
    (const SAMPLE=[ ... const TYS=, const PRE=null;, const SRCB='';) stay plain, in their own script tags."""
    i, j = js.index('const SAMPLE=['), js.index('const TYS=')
    pre = "const PRE=null;\nconst SRCB='';\n"
    k = js.index(pre)
    assert 0 < i < j < k
    segs = [(js[:i], False), (js[i:j], True), (js[j:k], False), (js[k:k + len(pre)], True), (js[k + len(pre):], False)]
    with tempfile.TemporaryDirectory() as td:
        fi, fo = os.path.join(td, 'in.json'), os.path.join(td, 'out.json')
        json.dump({'css': css, 'parts': [{'code': c, 'plain': p} for c, p in segs]}, open(fi, 'w', encoding='utf-8'))
        pj = os.path.join(GUARD_DIR, 'protect.js')
        if not os.path.exists(pj):
            # The protect pass lives with the guard, which is not published. A clean clone builds without it,
            # and says so, instead of failing on a file it was never given.
            print('protect: skipped (no protect.js in FQ_GUARD_DIR)')
            return css, [c for c, _ in segs]
        subprocess.run(['node', pj, fi, fo], check=True, cwd=GUARD_DIR)
        out = json.load(open(fo, encoding='utf-8'))
    return out['css'], out['parts']


def build(bank_path, out_dir, keep_stage1=False, protect=False):
    tpl = read(os.path.join(SRC, 'index.template.html'))
    css, js = join_css(), join_dir('js', 'js')
    assert '/*@CSS@*/' in tpl and '/*@JS@*/' in tpl
    ver = re.search(r"const VER='([^']+)'", js).group(1)
    build_no = int(re.search(r'const APP_BUILD=(\d+)', js).group(1))
    mname = re.search(r"const APP_NAME = '([^']+)';", js)
    if mname:
        name = mname.group(1)  # the one place the name is written
    else:
        # the name moved into the strings table; read it from the one key that holds it
        name = re.search(r"'app\.name':\s*'([^']+)'", js).group(1)
    tpl = tpl.replace('%%APP_NAME%%', name)
    if protect:
        css, parts = protect_parts(css, js)
        js = '</script><script>'.join(parts)
        tpl = tpl.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n' + HEADER, 1)
    # the template holds the two placeholders; use lambdas so backslashes in css/js stay as they are
    stage1 = tpl.replace('/*@CSS@*/', css, 1).replace('/*@JS@*/', js, 1)

    # "export a copy of the game" needs the game's own source: stored once, base64, inside the file
    src_b64 = base64.b64encode(stage1.encode('utf-8')).decode()
    page = stage1.replace("const SRCB='';", "const SRCB='" + src_b64 + "';", 1)

    # built-in question bank (offline fallback when the online bank was never fetched)
    bank = json.dumps(json.load(open(bank_path, encoding='utf-8')), ensure_ascii=False,
                      separators=(',', ':')).replace('</', '<\\/')
    page = re.sub(r'(<body[^>]*>)',
                  lambda m: m.group(1) + '<script type="application/json" id="bbemb">' + bank + '</script>',
                  page, count=1)
    assert 'id="bbemb"' in page

    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, 'index.html'), 'w', encoding='utf-8', newline='') as f:
        f.write(page)
    # The root page and the built page have to be the same file. The handover carries the root index.html and the
    # site serves dist/, so a tree where the two disagree ships one page and publishes another. It is written here,
    # from the same string, so they cannot drift; check.sh compares the two files on every run as well.
    if os.path.abspath(out_dir) != os.path.abspath(HERE) and not a.no_root:
        with open(os.path.join(HERE, 'index.html'), 'w', encoding='utf-8', newline='') as f:
            f.write(page)
    with open(os.path.join(out_dir, 'version.json'), 'w', encoding='utf-8') as f:
        mv = os.path.join(HERE, 'minversion.txt')  # lowest build that must update; 0 = none
        minv = int(read(mv).strip() or 0) if os.path.exists(mv) else 0
        json.dump({'version': ver, 'build': build_no, 'minVersion': minv, 'file': 'index.html'}, f, separators=(',', ':'))
    for p in glob.glob(os.path.join(SRC, 'static', '*')):
        if p.endswith('.webmanifest'):
            with open(os.path.join(out_dir, os.path.basename(p)), 'w', encoding='utf-8', newline='') as f:
                f.write(read(p).replace('%%APP_NAME%%', name))
        elif p.endswith('sw.js'):
            with open(os.path.join(out_dir, 'sw.js'), 'w', encoding='utf-8', newline='') as f:
                # the cache name carries the bank version, so a bank-only publish (same build, new bank) still
                # changes the service worker's bytes and its cache name, and the old cache is dropped
                bv = re.sub(r'[^A-Za-z0-9._-]', '', str(json.load(open(bank_path, encoding='utf-8')).get('version', 'nov')))[:24] or 'nov'
                f.write(read(p).replace('%%BUILD%%', str(build_no)).replace('%%BANKV%%', bv))
        else:
            shutil.copy(p, out_dir)
    if keep_stage1:
        with open(os.path.join(out_dir, '_stage1.html'), 'w', encoding='utf-8', newline='') as f:
            f.write(stage1)
    return ver, build_no, len(page)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--bank', default=os.path.join(HERE, 'bank.json'))
    ap.add_argument('--out', default=os.path.join(HERE, 'dist'))
    ap.add_argument('--keep-stage1', action='store_true')
    ap.add_argument('--no-root', action='store_true',
                    help='do not write the repo-root index.html (the drift check must not repair the page it checks)')
    ap.add_argument('--protect', action='store_true', help='minify + obfuscate, add the copyright header')
    a = ap.parse_args()
    print('built %s (build %d), %d bytes -> %s' % (*build(a.bank, a.out, a.keep_stage1, a.protect), a.out))
