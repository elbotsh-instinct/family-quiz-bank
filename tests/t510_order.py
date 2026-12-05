#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Order-swap test: the manifest really is what decides the CSS order, and a swap cannot slip through.

1. Build once, keep the page's md5.
2. Swap two neighbouring files inside one group of src/css/order.json.
3. Build again: it must refuse, and say the order disagrees with the disk.
4. Put the manifest back and build again: it must succeed with the same md5 as step 1.

The manifest is always restored, even when a step fails.
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, 'src', 'css', 'order.json')


def build(out):
    return subprocess.run([sys.executable, 'build.py', '--bank', 'bank.json', '--out', out, '--keep-stage1'],
                          cwd=ROOT, capture_output=True, text=True)


def md5(p):
    return hashlib.md5(open(p, 'rb').read()).hexdigest()


def main():
    original = open(MANIFEST, encoding='utf-8').read()
    spec = json.loads(original)
    group = next(g for g in spec['groups'] if len(g['files']) >= 2)
    files = list(group['files'])
    files[0], files[1] = files[1], files[0]
    group['files'] = files

    tmp = tempfile.mkdtemp(prefix='ordswap')
    fails = []
    try:
        ok_build = build(os.path.join(tmp, 'before'))
        if ok_build.returncode != 0:
            print('FAIL the build does not run before the swap: %s' % ok_build.stderr.strip()[-300:])
            return 1
        before = md5(os.path.join(tmp, 'before', 'index.html'))

        json.dump(spec, open(MANIFEST, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        bad_build = build(os.path.join(tmp, 'swapped'))
        refused = bad_build.returncode != 0 and 'order disagrees' in (bad_build.stderr + bad_build.stdout)
        if refused:
            print('refused after the swap true')
        else:
            fails.append('a swapped manifest built without complaint (exit %d)' % bad_build.returncode)
            print('refused after the swap false')

        open(MANIFEST, 'w', encoding='utf-8').write(original)
        after_build = build(os.path.join(tmp, 'after'))
        if after_build.returncode != 0:
            fails.append('the build does not run after restoring the manifest')
            print('build after restore false')
        else:
            after = md5(os.path.join(tmp, 'after', 'index.html'))
            same = after == before
            print('same page after restore %s (%s)' % ('true' if same else 'false', after[:12]))
            if not same:
                fails.append('the page changed after restoring the manifest')
    finally:
        open(MANIFEST, 'w', encoding='utf-8').write(original)
        shutil.rmtree(tmp, ignore_errors=True)

    print('swapped group %s' % group['name'])
    if fails:
        for f in fails:
            print('FAIL %s' % f)
        return 1
    print('ORDER SWAP PASSED')
    return 0


if __name__ == '__main__':
    sys.exit(main())
