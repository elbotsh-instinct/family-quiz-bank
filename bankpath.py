#!/usr/bin/env python3
"""1099: THE PAGE FETCHES ITS QUESTIONS FROM A FILE, SO THE FILE HAS TO BE WHERE THE PAGE SAYS IT IS.

The extraction moved the bank out of index.html and into bank.json, fetched at boot. Everything else in the gate reads
the page or the tree; nothing read the PAGE'S OWN PATH to the file. A page that points at a bank which is not there is
not a smaller failure than a page with no bank: the app comes up, the player taps, and the deal has nothing behind it.
That has to fail here.

What this checks, in the page's own terms:
  1. the page names the file it fetches (BANK_FILE), and the name is a relative path;
  2. resolved from the page's own directory, that path exists;
  3. it parses, and its version equals the version the page stamps in its embed - character for character;
  4. its bytes are the tree's bank.json, byte for byte (the pack packs the tree file, the site serves the copy beside
     the page: one source means the same bytes, not two files that happen to agree today).
"""
import hashlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, 'dist', 'index.html')
TREE = os.path.join(HERE, 'bank.json')


def main():
    try:
        page = open(PAGE, encoding='utf-8').read()
    except Exception as e:
        print('BANK PATH FAILED: cannot read dist/index.html (%s)' % e)
        return 1
    m = re.search(r"BANK_FILE\s*=\s*'([^']+)'", page)
    if not m:
        print('BANK PATH FAILED: the page never names the bank file it fetches')
        return 1
    name = m.group(1)
    if re.match(r'^[a-z]+://', name) or name.startswith('/'):
        print('BANK PATH FAILED: the page names %r, which is not a path relative to the page; the app is served from a '
              'subdirectory on the site, so an absolute or remote path breaks the copy beside the page' % name)
        return 1
    target = os.path.normpath(os.path.join(os.path.dirname(PAGE), name))
    if not os.path.isfile(target):
        print('BANK PATH FAILED: the page fetches %r, and from the page\'s own directory that is %s, which does not '
              'exist. The app would come up and have nothing to deal.' % (name, target))
        return 1
    raw = open(target, 'rb').read()
    try:
        bank = json.loads(raw.decode('utf-8'))
    except Exception as e:
        print('BANK PATH FAILED: %s is not JSON (%s)' % (target, e))
        return 1
    stamp = re.search(r'id="bbemb">(.*?)</script>', page, re.S)
    page_v = None
    if stamp:
        try:
            page_v = json.loads(stamp.group(1)).get('version')
        except Exception:
            page_v = None
    if page_v is not None and page_v != bank.get('version'):
        print('BANK PATH FAILED: the page stamps %s and the file it fetches says %s' % (page_v, bank.get('version')))
        return 1
    a = hashlib.sha256(raw).hexdigest()
    b = hashlib.sha256(open(TREE, 'rb').read()).hexdigest()
    if a != b:
        print('BANK PATH FAILED: the file the page fetches (sha256 %s) is not the tree\'s bank.json (sha256 %s); the pack '
              'packs the tree file, so the site would serve a different bank from the one that shipped' % (a[:12], b[:12]))
        return 1
    print('%s resolves beside the page, %s, sha256 %s - the same bytes the pack packs' % (name, bank.get('version'), a[:12]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
