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
    # 9.95: THE BUILD NUMBER IS READ FROM THE PAGE'S OWN SOURCE, NEVER PASSED IN, AND IT MUST STAY THAT WAY.
    # 17-app-update.js holds `const APP_BUILD=`; this line reads it and writes the same number into sw.js's BUILD and into
    # the settings panel, so the page, the service worker and the settings line cannot disagree. Do not "simplify" this into
    # a second source (an argument, a counter, a git tag): the reason it matters is that a page built from a tree that said
    # 992 was once published and served as 995, and nothing on the page could show the mismatch. One source, read here.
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

    # 1098: THE PAGE CARRIES A VERSION STAMP, NOT THE BANK. The bank is one file - bank.json in the repo root, the same
    # file the content pack packs and the same one the phone downloads - and the page fetches it at boot, so the page no
    # longer grows with the bank and the bank download no longer sits in front of the app's own markup. The stamp keeps
    # the element and its version so the update check and the settings pane still have one place to read it from, and it
    # is written from the same bank file, so the stamp and the bank can never disagree.
    _bankv = json.load(open(bank_path, encoding='utf-8')).get('version', '')
    bank = json.dumps({'version': _bankv}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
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
    # 9.88: the root version.json is written from the same string as the built one, for the same reason as the page
    # above. The two used to be written separately, so the root copy carried a trailing newline the built copy did
    # not and the two drifted by a byte; a drift that has to be corrected on every release is a drift that will one
    # day be corrected wrongly. One string, two files, and no way for them to disagree.
    mv = os.path.join(HERE, 'minversion.txt')  # lowest build that must update; 0 = none
    minv = int(read(mv).strip() or 0) if os.path.exists(mv) else 0
    # 10.0 (1055): ONE VERSION DOCUMENT. The bank is a version too, and until now it was only visible to the service
    # worker: version.json carried the build, so a content-only publish was invisible to the page's own check and arrived
    # only through the worker's UPDATE_READY message. That is why app updates and content updates behaved differently.
    # The content version now lives in the same document, from the same string the worker's cache name is built from, so
    # the page, the site and the protocol cannot disagree about it.
    cbv = re.sub(r'[^A-Za-z0-9._-]', '', str(json.load(open(bank_path, encoding='utf-8')).get('version', 'nov')))[:24] or 'nov'
    vj = json.dumps({'version': ver, 'build': build_no, 'minVersion': minv, 'file': 'index.html', 'content': cbv}, separators=(',', ':'))
    with open(os.path.join(out_dir, 'version.json'), 'w', encoding='utf-8', newline='') as f:
        f.write(vj)
    if os.path.abspath(out_dir) != os.path.abspath(HERE) and not a.no_root:
        with open(os.path.join(HERE, 'version.json'), 'w', encoding='utf-8', newline='') as f:
            f.write(vj)
    # 1099: THE PAGE FETCHES ITS QUESTIONS FROM A FILE, SO THE FILE SHIPS BESIDE IT. The site serves the repo root,
    # where bank.json already sits, but a build into any other directory is not self-contained without this - the page
    # comes up and has nothing to deal. On a clean checkout that is exactly what the gate found: dist/ had no bank.json,
    # because it had only ever been put there by hand. One file, copied from the same --bank the page's stamp is read
    # from, so the stamp and the bytes cannot disagree.
    _bankout = os.path.join(out_dir, 'bank.json')
    if os.path.abspath(os.path.join(bank_path)) != os.path.abspath(_bankout):
        shutil.copyfile(bank_path, _bankout)
    # 1100: A LOCAL BUILD HAS TO BE ABLE TO SHOW A PICTURE. The page paints every picture from img/ beside the page,
    # through img/index.json. The site serves the repo root, where img/ already sits, so no build ever needed to copy
    # it - and dist/ never had one. Every local measurement of a picture row therefore ran on a build whose pictures
    # could not load: picIndex() returned null and the card painted the "picture unavailable" box, which reads as a
    # content problem and is not one. Copied whole, index included, so the ids the bank names resolve in a build. The
    # guard is the same shape as bank.json's: a build into the repo root is already sitting on the source.
    _imgsrc = os.path.join(HERE, 'img')
    _imgout = os.path.join(out_dir, 'img')
    if os.path.isdir(_imgsrc) and os.path.abspath(_imgsrc) != os.path.abspath(_imgout):
        if os.path.isdir(_imgout):
            shutil.rmtree(_imgout)
        shutil.copytree(_imgsrc, _imgout)
    for p in glob.glob(os.path.join(SRC, 'static', '*')):
        if p.endswith('.webmanifest'):
            with open(os.path.join(out_dir, os.path.basename(p)), 'w', encoding='utf-8', newline='') as f:
                f.write(read(p).replace('%%APP_NAME%%', name))
        elif p.endswith('sw.js'):
            # the cache name carries the bank version, so a bank-only publish (same build, new bank) still
            # changes the service worker's bytes and its cache name, and the old cache is dropped
            bv = re.sub(r'[^A-Za-z0-9._-]', '', str(json.load(open(bank_path, encoding='utf-8')).get('version', 'nov')))[:24] or 'nov'
            sw = read(p).replace('%%BUILD%%', str(build_no)).replace('%%BANKV%%', bv)
            with open(os.path.join(out_dir, 'sw.js'), 'w', encoding='utf-8', newline='') as f:
                f.write(sw)
            # 9.88: the root sw.js is written from the same string, for the same reason as the root page and the root
            # version.json. Pages serves the repository root, so a build that leaves the root copy behind ships a new
            # page under an old service worker, and every device that already has the page keeps the cached copy. The
            # 9.86 and 9.87 publishes were safe only because the upload route moved sw.js by hand each time.
            if os.path.abspath(out_dir) != os.path.abspath(HERE) and not a.no_root:
                with open(os.path.join(HERE, 'sw.js'), 'w', encoding='utf-8', newline='') as f:
                    f.write(sw)
        else:
            shutil.copy(p, out_dir)
    if keep_stage1:
        with open(os.path.join(out_dir, '_stage1.html'), 'w', encoding='utf-8', newline='') as f:
            f.write(stage1)
    # 9.88: characters and bytes are different numbers on an Arabic page (about 3.0 M characters to 3.5 M bytes) and a
    # log that called one the other sent a lane chasing the wrong number for an hour. Both are returned and both are
    # printed, each labelled as what it is.
    return ver, build_no, len(page), len(page.encode('utf-8'))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--bank', default=os.path.join(HERE, 'bank.json'))
    ap.add_argument('--out', default=os.path.join(HERE, 'dist'))
    ap.add_argument('--keep-stage1', action='store_true')
    ap.add_argument('--no-root', action='store_true',
                    help='do not write the repo-root index.html (the drift check must not repair the page it checks)')
    ap.add_argument('--protect', action='store_true', help='minify + obfuscate, add the copyright header')
    a = ap.parse_args()
    ver, no, chars, nbytes = build(a.bank, a.out, a.keep_stage1, a.protect)
    print('built %s (build %d), %d characters (%d bytes) -> %s' % (ver, no, chars, nbytes, a.out))
