#!/usr/bin/env python3
"""Page drift: the committed page must be what the committed source builds.

The repo carried a page at VER 9.60 and a source at VER 9.57 for three releases, and nothing compared the two, so
three rounds of layout work lived only in the page. This builds src/ into a scratch directory and compares that
page with the committed index.html, with the embedded bank block masked out (the bank is data, not source).

Usage: python3 driftcheck.py [--root .]
Exit 0 when they match, 1 when they differ, 2 when the build itself failed.
"""
import os, re, subprocess, sys, tempfile, shutil

def mask(html):
    """Two data blocks are blanked, not compared: the embedded bank, and the page's own base64 source copy
    (`const SRCB='...'`). Both are written by build.py from the tree, so neither can drift on its own, and a
    difference inside either is a byte in the middle of JSON or base64 - which is a red nobody can read.
    A stale copy is a different fact and pageguard.py reports it by name."""
    html = re.sub(r'(id="bbemb">).*?(</script>)', r'\1<BANK>\2', html, flags=re.S)
    return re.sub(r"(const SRCB=')[^']*(';)", r'\1\2', html)

def main():
    root = os.path.abspath('.')
    if '--root' in sys.argv:
        root = os.path.abspath(sys.argv[sys.argv.index('--root') + 1])
    page = os.path.join(root, 'index.html')
    if not os.path.exists(page):
        print('no index.html at the root')
        return 1
    # the build writes the root page as well as the output directory, so the committed page is read BEFORE the
    # build runs: reading it after would compare the build with itself and never see drift
    a = mask(open(page, encoding='utf-8').read())
    out = tempfile.mkdtemp(prefix='fq-drift-')
    try:
        before = open(page, 'rb').read()
        r = subprocess.run([sys.executable, 'build.py', '--bank', 'bank.json', '--out', out, '--no-root'],
                           cwd=root, capture_output=True, text=True)
        built = os.path.join(out, 'index.html')
        if r.returncode != 0 or not os.path.exists(built):
            print('the build failed, so the page cannot be compared: ' + (r.stderr or r.stdout).strip()[-300:])
            return 2
        # the check must never repair its own evidence: the root page is read-only for this run, and if anything
        # rewrote it the comparison above is worthless, so that is a failure in its own right
        if open(page, 'rb').read() != before:
            print('the drift check rewrote the page it was checking, so its own result cannot be trusted')
            return 3
        b = mask(open(built, encoding='utf-8').read())
        if a == b:
            print('the committed page is what src builds (%d bytes)' % len(a))
            return 0
        i = next((k for k in range(min(len(a), len(b))) if a[k] != b[k]), min(len(a), len(b)))
        print('the committed page is NOT what src builds: first difference at byte %d' % i)
        print('  page:  ...' + a[max(0, i - 60):i + 60].replace('\n', ' '))
        print('  build: ...' + b[max(0, i - 60):i + 60].replace('\n', ' '))
        return 1
    finally:
        shutil.rmtree(out, ignore_errors=True)

if __name__ == '__main__':
    sys.exit(main())
