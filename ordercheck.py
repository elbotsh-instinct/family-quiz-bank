#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Check the CSS load order: the manifest, the files on disk, and the built page agree.

Three questions, in this order:
  1. Does src/css/order.json describe every stylesheet on disk exactly once?
  2. Does the manifest order match the file order on disk? (build.py refuses to build otherwise.)
  3. Does the built page carry the stylesheets in exactly the manifest order, group separators included?

Usage: python3 ordercheck.py [--built dist/index.html]
Exit code 0 when all three hold, 1 with the first thing that is wrong.
"""
import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
CSS_DIR = os.path.join(ROOT, 'src', 'css')
MANIFEST = os.path.join(CSS_DIR, 'order.json')


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def main():
    built = os.path.join(ROOT, 'dist', 'index.html')
    args = sys.argv[1:]
    if args and args[0] == '--built':
        built = args[1]

    spec = json.load(open(MANIFEST, encoding='utf-8'))
    groups = spec.get('groups') or []
    if not groups:
        print('FAIL order.json has no groups')
        return 1

    for g in groups:
        for key in ('name', 'why', 'files'):
            if not g.get(key):
                print('FAIL a group in order.json has no %s: %r' % (key, g))
                return 1
        if not isinstance(g['files'], list):
            print('FAIL group %s: files is not a list' % g['name'])
            return 1

    listed = [f for g in groups for f in g['files']]
    on_disk = sorted(os.path.basename(p) for p in glob.glob(os.path.join(CSS_DIR, '*.css')))

    dupes = sorted({f for f in listed if listed.count(f) > 1})
    if dupes:
        print('FAIL listed more than once in order.json: %s' % ', '.join(dupes))
        return 1
    missing = [f for f in on_disk if f not in listed]
    absent = [f for f in listed if f not in on_disk]
    if missing or absent:
        print('FAIL manifest does not match the files on disk. Not in the manifest: %s. In the manifest but '
              'not on disk: %s.' % (missing or 'none', absent or 'none'))
        return 1
    if listed != on_disk:
        print('FAIL manifest order disagrees with the file order on disk: manifest %s, disk %s'
              % (listed, on_disk))
        return 1

    if not os.path.exists(built):
        print('PASS manifest: %d groups, %d files, order matches the disk. No built page to check at %s.'
              % (len(groups), len(listed), built))
        return 0

    page = read(built)
    expected = []
    for g in groups:
        expected.append('/* ===== %s: %s ===== */\n' % (g['name'], g['why']))
        expected.extend(read(os.path.join(CSS_DIR, f)) for f in g['files'])
    expected = ''.join(expected)
    if expected not in page:
        for g in groups:
            sep = '/* ===== %s: %s ===== */' % (g['name'], g['why'])
            if sep not in page:
                print('FAIL the built page has no separator for group %s' % g['name'])
                return 1
        print('FAIL the built page does not carry the stylesheets in manifest order: the separators are there, '
              'the blocks between them are not the files in that order')
        return 1

    print('PASS order: %d groups, %d files, manifest matches the disk and the built page carries them in that '
          'order (%s)' % (len(groups), len(listed), os.path.relpath(built, ROOT)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
