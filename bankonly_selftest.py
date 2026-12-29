#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Prove bankonly.py both ways, in a throwaway repository, every time the gate runs.

Why a self-test and not a comment: a classifier that has only ever been seen on the reduced path is a guess, and the
failure mode is silent - a code publish taking the short path skips the tests that would have caught it. So this builds
a tiny repo with the five files the classifier cares about, makes one probe commit per case, and asserts the verdict
each time: the real bank-only shape must be BANK-ONLY, and a one-line src change, a sw.js edit outside the stamp, a
moved build number, a deleted file, an empty range and a new file must all be FULL.

    python3 bankonly_selftest.py [--verbose]
Exit 0 when every case matches, 1 otherwise.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
CLASSIFIER = os.path.join(HERE, 'bankonly.py')

BASE_FILES = {
    'bank.json': '{"version":"v1","cats":[]}\n',
    'version.json': '{"version":"9.95","build":1112,"minVersion":0,"file":"index.html","content":"v1"}\n',
    'content.json': '{"version":"v1","archive":{"url":"u","sha256":"s","bytes":1}}\n',
    'sw.js': "// build: 1112\nconst BUILD=1112,BANKV='v1',C='fq-app-'+BUILD+'-'+BANKV;\n",
    'index.html': '<html><script id="bbemb">{"version":"v1"}</script></html>\n',
    'src/app.js': 'const a=1;\n',
    'docs/notes.md': 'notes\n',
}


def run(cwd, *args):
    p = subprocess.run(args, cwd=cwd, capture_output=True, text=True)
    return p


def git(cwd, *args):
    p = run(cwd, 'git', *args)
    if p.returncode != 0:
        raise SystemExit('git %s failed: %s' % (' '.join(args), p.stderr[:400]))
    return p.stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--verbose', action='store_true')
    a = ap.parse_args()
    tmp = tempfile.mkdtemp(prefix='bankonly-')
    fails = 0
    try:
        for name, body in BASE_FILES.items():
            path = os.path.join(tmp, name)
            os.makedirs(os.path.dirname(path), exist_ok=True) if os.path.dirname(path) else None
            open(path, 'w').write(body)
        git(tmp, 'init', '-q')
        git(tmp, 'config', 'user.email', 'selftest@local')
        git(tmp, 'config', 'user.name', 'selftest')
        git(tmp, 'add', '-A')
        git(tmp, 'commit', '-qm', 'base')
        base = git(tmp, 'rev-parse', 'HEAD').strip()

        def probe(name, edit, expect):
            nonlocal fails
            git(tmp, 'reset', '-q', '--hard', base)
            git(tmp, 'checkout', '-q', '--', '.')
            edit()
            git(tmp, 'add', '-A')
            p = run(tmp, 'git', 'commit', '-qm', name)
            if p.returncode != 0:
                print('FAIL %s: the probe commit failed: %s' % (name, (p.stderr or p.stdout)[:200]))
                fails += 1
                return
            head = git(tmp, 'rev-parse', 'HEAD').strip()
            r = run(HERE, sys.executable, CLASSIFIER, '--repo', tmp, '--base', base, '--head', head)
            got = 'BANK-ONLY' if r.returncode == 0 else ('FULL' if r.returncode == 1 else 'UNDECIDED')
            good = got == expect
            print(('PASS ' if good else 'FAIL ') + '%s: %s (expected %s) %s'
                  % (name, got, expect, r.stdout.strip()[:120] if a.verbose else ''))
            if not good:
                fails += 1

        def write(rel, text, mode='w'):
            def f():
                open(os.path.join(tmp, rel), mode).write(text)
            return f

        probe('a real bank-only publish',
              lambda: [write('bank.json', '{"version":"v2","cats":[]}\n')(),
                       write('version.json', '{"version":"9.95","build":1112,"minVersion":0,"file":"index.html","content":"v2"}')(),
                       write('sw.js', "// build: 1112\nconst BUILD=1112,BANKV='v2',C='fq-app-'+BUILD+'-'+BANKV;\n")(),
                       write('index.html', '<html><script id="bbemb">{"version":"v2"}</script></html>\n')()],
              'BANK-ONLY')
        probe('one line of src', write('src/app.js', 'const a=2;\n'), 'FULL')
        probe('sw.js outside the stamp', write('sw.js', "// build: 1112\nconst BUILD=1112,BANKV='v1',EXTRA=1,C='fq-app-'+BUILD+'-'+BANKV;\n"), 'FULL')
        probe('a moved build number', write('version.json', '{"version":"9.95","build":1113,"minVersion":0,"file":"index.html","content":"v2"}'), 'FULL')
        probe('a new file', write('src/new.js', 'x\n'), 'FULL')
        probe('docs only', write('docs/notes.md', 'more notes\n'), 'FULL')
        probe('a deleted file', lambda: os.remove(os.path.join(tmp, 'docs/notes.md')), 'FULL')

        # an empty range is not a bank-only publish
        r = run(HERE, sys.executable, CLASSIFIER, '--repo', tmp, '--base', base, '--head', base)
        got = 'BANK-ONLY' if r.returncode == 0 else ('FULL' if r.returncode == 1 else 'UNDECIDED')
        good = got == 'FULL'
        print(('PASS ' if good else 'FAIL ') + 'an empty range: %s (expected FULL)' % got)
        if not good:
            fails += 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print('BANKONLY SELFTEST ' + ('ALL PASSED' if not fails else 'FAILED %d' % fails))
    return 0 if not fails else 1


if __name__ == '__main__':
    sys.exit(main())
