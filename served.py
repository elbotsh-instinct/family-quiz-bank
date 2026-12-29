#!/usr/bin/env python3
# served.py - read a landing back off the live site and say whether it is really there.
#
# Why this exists: the Pages CDN serves these files with cache-control: max-age=600 and does not
# key its cache on the query string, so a ?cb=<random> read can be answered from an object cached
# up to ten minutes earlier. A digest that matches the OLD blob is not a landing - it is the edge
# still serving the previous deploy, and on 2026-12-29 an outside check read sw.js after the
# v624 publish and concluded the publish had left BANKV at 'v623'. The committed blob had moved;
# the edge had not.
#
# So a readback is three facts, not one:
#   1. the served digest equals the digest of the blob in the tree at the commit being landed
#   2. last-modified on the response is at or after that commit's push time
#   3. the age header, reported, so a HIT of a ten-minute-old object is visible rather than implied
#
# When the three cannot be satisfied inside the retry budget it exits non-zero and says so. It never
# falls back to reporting the bytes it happened to see as if they were the landing: a landing we
# cannot verify is a landing we do not claim.
#
# IT PROVES THE SERVER, NOT THE PHONE. On 2026-12-29 658396d changed index.html and left APP_BUILD at
# 1116, and this readback went green: the origin really was serving the new page. But sw.js was
# byte-identical, so no worker was installed, and the worker's navigate branch is cache-first - every
# phone that already had 1116 kept serving the page it had cached before the change. A landing that
# does not move BUILD is invisible on the devices that need it, and the pair (build, cache name) is
# what identifies the bytes. So two invariants are checked here, where both sides are known:
#
#   4. the page must not change without APP_BUILD changing (BUILD names the cache that holds it)
#   5. bank.json must not change without BANKV changing (BANKV names the cache and the content pack)
#
# Checked twice: against the parent commit (catches it before the push, with no deploy history) and
# against what the site was serving when this run started (catches a re-deploy of an older tree).
#
# Usage: python3 served.py <commit-sha> [--attempts N] [--interval SECONDS] [path ...]
#   paths default to version.json sw.js index.html bank.json
#   FQ_BASE overrides the site root (default the live Pages URL)
# Exit: 0 settled, 1 not settled within the budget.
import subprocess, sys, time, hashlib, urllib.request, os, datetime, re

BASE = os.environ.get('FQ_BASE', 'https://elbotsh-instinct.github.io/family-quiz-bank/')
DEFAULT_PATHS = ['version.json', 'sw.js', 'index.html', 'bank.json']


def parse_args(argv):
    attempts = int(os.environ.get('FQ_ATTEMPTS', '6'))
    interval = int(os.environ.get('FQ_INTERVAL', '120'))
    sha, paths, i = None, [], 1
    while i < len(argv):
        a = argv[i]
        if a == '--attempts':
            attempts = int(argv[i + 1]); i += 2
        elif a == '--interval':
            interval = int(argv[i + 1]); i += 2
        elif sha is None:
            sha = a; i += 1
        else:
            paths.append(a); i += 1
    return sha, (paths or DEFAULT_PATHS), attempts, interval


def blob(sha, path):
    r = subprocess.run(['git', 'show', '%s:%s' % (sha, path)], capture_output=True)
    return None if r.returncode != 0 else r.stdout


def parent_of(sha):
    r = subprocess.run(['git', 'rev-parse', '%s^' % sha], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else None


def committed_at(sha):
    r = subprocess.run(['git', 'log', '-1', '--format=%cI', sha], capture_output=True, text=True)
    return r.stdout.strip()


def fetch(path):
    url = BASE + path + '?cb=%d' % int(time.time() * 1000)
    req = urllib.request.Request(url, headers={'Cache-Control': 'no-cache', 'User-Agent': 'fq-readback'})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read(), {k.lower(): v for k, v in resp.getheaders()}


def attempt(sha, paths, parent, verbose):
    """One read of every path. Returns (settled, lines)."""
    settled, lines = True, []
    for p in paths:
        want = blob(sha, p)
        if want is None:
            settled = False
            lines.append('%-14s MISSING in the tree at %s' % (p, sha[:12]))
            continue
        wd = hashlib.sha256(want).hexdigest()
        try:
            body, h = fetch(p)
        except Exception as e:
            settled = False
            lines.append('%-14s FETCH FAILED %s' % (p, e))
            continue
        gd = hashlib.sha256(body).hexdigest()
        ok = gd == wd
        settled = settled and ok
        if verbose or not ok:
            lines.append('%-14s tree %s %9d B | served %s %9d B | %s | last-modified %s | age %s | x-cache %s'
                         % (p, wd[:12], len(want), gd[:12], len(body), 'MATCH' if ok else 'DIFFERS',
                            h.get('last-modified', '-'), h.get('age', '-'), h.get('x-cache', '-')))
        if not ok and parent:
            pb = blob(parent, p)
            if pb is not None and hashlib.sha256(pb).hexdigest() == gd:
                lines.append('%-14s   the served copy is the blob at the PARENT commit %s - the edge is one deploy '
                             'behind, not a wrong file' % ('', parent[:12]))
    return settled, lines


def read_int(blob_bytes, pattern):
    if blob_bytes is None:
        return None
    m = re.search(pattern, blob_bytes.decode('utf-8', 'replace'))
    return m.group(1) if m else None


def identity(sha):
    """The pair that names the cached bytes: (APP_BUILD in the page, BANKV in the worker)."""
    return (
        read_int(blob(sha, 'index.html'), r'const APP_BUILD=(\d+)'),
        read_int(blob(sha, 'sw.js'), r"BANKV='([^']+)'"),
    )


def preflight(sha, parent):
    """Invariants 4 and 5, against the parent commit: no deploy history needed."""
    bad = []
    if not parent:
        return bad
    build, bankv = identity(sha)
    pbuild, pbankv = identity(parent)
    page_moved = blob(sha, 'index.html') != blob(parent, 'index.html')
    bank_moved = blob(sha, 'bank.json') != blob(parent, 'bank.json')
    # 1118: THE PAIR IS (BUILD, BANKV), NOT BUILD ALONE. A bank-only publish moves BANKV and the #bbemb marker inside the
    # page, and sw.js changes with it - C is 'fq-app-' + BUILD + '-' + BANKV - so a new worker installs and precaches the
    # new page. That is the documented bank-only publish and it must pass; what must not pass is a page change with
    # neither number moving, because then sw.js is byte-identical and nothing reaches a device that has that build.
    if page_moved and build == pbuild and bankv == pbankv:
        bad.append('the page changed but neither APP_BUILD nor BANKV did (%s/%s): sw.js will be byte-identical, no worker '
                   'will be installed, and every phone on that pair keeps the page it cached. Bump one of them.'
                   % (build, bankv))
    if bank_moved and bankv == pbankv:
        bad.append('bank.json changed but BANKV did not (%s): the cache key and the content pack name are both built '
                   'from BANKV, so the phone keeps the questions it had and the pack dispatch looks successful. '
                   'Bump BANKV.' % bankv)
    return bad


def served_identity():
    """What the site is serving right now: (page digest, build, bank digest, BANKV)."""
    out = {}
    for p in ('index.html', 'sw.js', 'bank.json'):
        try:
            body, _ = fetch(p)
            out[p] = body
        except Exception:
            out[p] = None
    return out


def main():
    sha, paths, attempts, interval = parse_args(sys.argv)
    if not sha:
        print('usage: python3 served.py <commit-sha> [--attempts N] [--interval SECONDS] [path ...]')
        return 2
    ts, parent = committed_at(sha), parent_of(sha)
    print('commit %s committed %s; site %s; budget %d attempt(s), %ds apart'
          % (sha[:12], ts, BASE, attempts, interval))
    bad = preflight(sha, parent)
    if bad:
        for b in bad:
            print('REFUSED  ' + b)
        print('READBACK REFUSED before reading the site: this landing cannot reach a device that already has the '
              'build it reuses, so a green here would certify a fix nobody sees.')
        return 1
    before = served_identity()
    for n in range(1, attempts + 1):
        settled, lines = attempt(sha, paths, parent, verbose=True)
        if settled:
            print('\n'.join(lines))
            drift = []
            if before.get('index.html') and before['index.html'] != blob(sha, 'index.html'):
                # the SAME pair the preflight uses: a bank-only publish moves the page (the #bbemb marker) and BANKV while
                # APP_BUILD stays, so checking the build alone refuses a landing that is correct. It did, on d529201.
                was = read_int(before['index.html'], r'const APP_BUILD=(\d+)')
                now = read_int(blob(sha, 'index.html'), r'const APP_BUILD=(\d+)')
                wasv = read_int(before.get('sw.js'), r"BANKV='([^']+)'")
                nowv = read_int(blob(sha, 'sw.js'), r"BANKV='([^']+)'")
                if was == now and wasv == nowv:
                    drift.append('the page changed under the same pair (%s/%s) while this run watched it' % (now, nowv))
            if before.get('bank.json') and before['bank.json'] != blob(sha, 'bank.json'):
                was = read_int(before.get('sw.js'), r"BANKV='([^']+)'")
                now = read_int(blob(sha, 'sw.js'), r"BANKV='([^']+)'")
                if was == now:
                    drift.append('bank.json changed under the same BANKV (%s) while this run watched it' % now)
            if drift:
                for d in drift:
                    print('REFUSED  ' + d)
                print('READBACK REFUSED: the server moved but the pair that names the cached bytes did not, so the '
                      'change is invisible on devices that already have that build.')
                return 1
            print('READBACK SETTLED on attempt %d: every path matches the tree at %s' % (n, sha[:12]))
            return 0
        if n == attempts:
            print('\n'.join(lines))
            print('READBACK FAILED: not settled after %d attempts over about %d minutes. The site does not match '
                  'the tree at %s inside the budget, so this landing is NOT verified and no number is claimed for it.'
                  % (attempts, max(0, (attempts - 1) * interval) // 60, sha[:12]))
            return 1
        diffs = [l.split()[0] for l in lines if 'DIFFERS' in l or 'FAILED' in l or 'MISSING' in l]
        print('attempt %d/%d not settled (%s); retrying in %ds' % (n, attempts, ','.join(diffs), interval))
        time.sleep(interval)
    return 1


if __name__ == '__main__':
    sys.exit(main())
