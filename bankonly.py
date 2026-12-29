#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Decide whether a commit range is a bank-only publish, so the release steps can reserve the full play suite for
commits that change code.

    python3 bankonly.py --base <sha> --head <sha> [--repo .] [--json]

Exit 0 = BANK-ONLY (the reduced path is allowed), exit 1 = FULL (run the whole suite), exit 2 = could not decide.
It fails CLOSED: anything it does not recognise, any unreadable diff, any path outside the allowlist, any hunk it cannot
classify - all of them are FULL. A classifier that guesses "bank-only" is a way to skip the tests that would have caught
something.

What counts as bank-only, and why each is safe to let through the reduced path:
  bank.json        the content itself - the validator pair and the render pass are what check it
  version.json     only its "content" field may move (the bank version); a moved "build" is a code publish
  content.json     the pack manifest the pack-publish workflow commits after the asset verifies
  sw.js            only the BANKV constant may move - it is the cache key that carries a new bank to a phone
  index.html       only the #bbemb stamp may move - the page's own copy of the bank version

Everything else - src/, tests/, workflows, docs, a new file - is a code commit and takes the full suite.
"""
import argparse
import json
import re
import subprocess
import sys

# a path that may appear in a bank-only publish
ALLOWED_PATHS = {'bank.json', 'version.json', 'content.json', 'sw.js', 'index.html'}

# the only line shapes that may change inside the code files
STAMP_RULES = {
    'sw.js': [
        re.compile(r"^const BUILD=\d+,BANKV='v\d+',"),
        re.compile(r"^// build: \d+$"),
    ],
    'index.html': [
        re.compile(r'^.{0,200}bbemb">\{"version":"v\d+"\}'),
    ],
}


def git(repo, *args):
    p = subprocess.run(['git', '-C', repo] + list(args), capture_output=True, text=True)
    if p.returncode != 0:
        raise RuntimeError('git %s failed: %s' % (' '.join(args), p.stderr.strip()[:300]))
    return p.stdout


def changed_paths(repo, base, head):
    out = git(repo, 'diff', '--name-status', '--no-renames', base, head)
    rows = []
    for line in out.splitlines():
        if not line.strip():
            continue
        parts = line.split('\t')
        status = parts[0]
        path = parts[-1]
        rows.append((status, path))
    return rows


def changed_lines(repo, base, head, path):
    """The added and removed lines of one file, with no context, so a stamp can be told from a real edit."""
    out = git(repo, 'diff', '--unified=0', '--no-color', base, head, '--', path)
    added, removed = [], []
    for line in out.splitlines():
        if line.startswith('+++') or line.startswith('---') or line.startswith('@@'):
            continue
        if line.startswith('+'):
            added.append(line[1:])
        elif line.startswith('-'):
            removed.append(line[1:])
    return added, removed


def line_is_stamp(path, line):
    return any(r.search(line) for r in STAMP_RULES.get(path, []))


def decide(repo, base, head):
    reasons = []
    try:
        rows = changed_paths(repo, base, head)
    except RuntimeError as e:
        return False, ['could not read the diff: %s' % e]
    if not rows:
        return False, ['the range changes nothing, which is not a bank-only publish']
    for status, path in rows:
        if status == 'D':
            return False, ['%s was deleted' % path]
        if path not in ALLOWED_PATHS:
            return False, ['%s is not a bank-only path (status %s)' % (path, status)]
        if path in ('bank.json', 'content.json'):
            continue  # the content itself, and the manifest the workflow writes
        if path == 'version.json':
            try:
                before = json.loads(git(repo, 'show', '%s:version.json' % base))
                after = json.loads(git(repo, 'show', '%s:version.json' % head))
            except Exception as e:
                return False, ['version.json could not be read on both sides: %s' % e]
            if before.get('build') != after.get('build'):
                return False, ['version.json build moved %s -> %s, which is a code publish'
                               % (before.get('build'), after.get('build'))]
            moved = [k for k in set(before) | set(after) if before.get(k) != after.get(k)]
            if moved != ['content']:
                return False, ['version.json changed %s, not only its content stamp' % ','.join(sorted(moved))]
            reasons.append('version.json: content %s -> %s' % (before.get('content'), after.get('content')))
            continue
        # sw.js and index.html: every changed line has to be a stamp
        try:
            added, removed = changed_lines(repo, base, head, path)
        except RuntimeError as e:
            return False, ['could not read the %s diff: %s' % (path, e)]
        bad = [l for l in added + removed if not line_is_stamp(path, l)]
        if bad:
            return False, ['%s changed %d line(s) that are not a bank stamp, e.g. %r'
                           % (path, len(bad), bad[0][:120])]
        # A LINE THAT MERELY STARTS WITH THE STAMP SHAPE IS NOT A STAMP. Matching the pattern was not enough: a probe
        # that added an extra constant after BANKV still started with the stamp and passed. So the removed and the added
        # lines are compared with every version number folded to one token - if anything other than the version moved,
        # the two sides differ and this is a code publish.
        norm = lambda l: re.sub(r'v\d+', 'vX', re.sub(r'\b\d{4,}\b', 'N', l))
        if sorted(norm(l) for l in added) != sorted(norm(l) for l in removed):
            return False, ['%s changed something other than the version stamp, e.g. %r -> %r'
                           % (path, removed[0][:100] if removed else '', added[0][:100] if added else '')]
        reasons.append('%s: only the bank stamp moved' % path)
    return True, reasons


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    ap.add_argument('--base', required=True)
    ap.add_argument('--head', required=True)
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    ok, reasons = decide(a.repo, a.base, a.head)
    if a.json:
        print(json.dumps({'bank_only': ok, 'reasons': reasons}))
    else:
        print(('BANK-ONLY' if ok else 'FULL') + ': ' + '; '.join(reasons))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
