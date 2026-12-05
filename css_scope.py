#!/usr/bin/env python3
"""Seam 3: the CSS ownership rule for new files, plus a ratchet on the old ones.

A NEW css file (one that carries an `@owner fq-xx` line in its first comment) may only touch its own
subtree: every selector in it must contain at least one class starting with `fq-xx-`, and it may not
name any class outside that prefix. Old files are grandfathered: the number of selectors in the whole
tree that carry no `fq-` class is recorded in tests/css-scope-baseline.txt and may only go down.

Usage:
  python3 css_scope.py                 check (exit 1 on any failure)
  python3 css_scope.py --count         print the current unprefixed count and exit 0
  python3 css_scope.py --css DIR --baseline FILE
"""
import argparse, glob, os, re, sys

CLS = re.compile(r'\.(-?[_a-zA-Z][\w-]*)')


def strip_comments(s):
    return re.sub(r'/\*.*?\*/', '', s, flags=re.S)


def split_top(s):
    """split a selector list on commas that are not inside (), [] or a quoted string"""
    out, buf, depth, q = [], '', 0, None
    for c in s:
        if q:
            buf += c
            if c == q:
                q = None
            continue
        if c in '"\'':
            q = c
            buf += c
        elif c in '([':
            depth += 1
            buf += c
        elif c in ')]':
            depth = max(0, depth - 1)
            buf += c
        elif c == ',' and depth == 0:
            out.append(buf)
            buf = ''
        else:
            buf += c
    out.append(buf)
    return [x.strip() for x in out if x.strip()]


SKIP_AT = ('@font-face', '@page', '@keyframes', '@-webkit-keyframes', '@-moz-keyframes', '@counter-style')


def walk(text, out):
    """collect every style-rule selector in document order, recursing into @media and @supports"""
    i, prelude = 0, ''
    while i < len(text):
        c = text[i]
        if c == '{':
            depth, j = 1, i + 1
            while j < len(text) and depth:
                if text[j] == '{':
                    depth += 1
                elif text[j] == '}':
                    depth -= 1
                j += 1
            body = text[i + 1:j - 1]
            p = prelude.strip()
            if p.startswith('@'):
                name = p.split()[0].lower()
                if not name.startswith(SKIP_AT):
                    walk(body, out)
            else:
                out.extend(split_top(p))
            prelude, i = '', j
        elif c == '}':
            prelude, i = '', i + 1
        elif c == ';' and prelude.strip().startswith('@'):
            prelude, i = '', i + 1
        else:
            prelude += c
            i += 1
    return out


def owner_of(text):
    m = re.match(r'\s*/\*(.*?)\*/', text, re.S)
    if not m:
        return None
    m2 = re.search(r'@owner\s+(fq-[a-z0-9]+)\b', m.group(1))
    return m2.group(1) if m2 else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--css', default='src/css')
    ap.add_argument('--baseline', default='tests/css-scope-baseline.txt')
    ap.add_argument('--count', action='store_true')
    a = ap.parse_args()
    files = sorted(glob.glob(os.path.join(a.css, '*.css')))
    if not files:
        print('FAIL  css scope: no css files under %s' % a.css)
        return 1
    total, owners, fails = 0, [], []
    for p in files:
        raw = open(p, encoding='utf-8').read()
        sels = walk(strip_comments(raw), [])
        own = owner_of(raw)
        if own:
            owners.append((p, own, len(sels)))
            for s in sels:
                names = CLS.findall(s)
                mine = [n for n in names if n.startswith(own + '-')]
                foreign = [n for n in names if not n.startswith(own + '-')]
                if not mine:
                    fails.append('%s: selector %r has no .%s- class, so it can restyle something it does not own' % (p, s, own))
                elif foreign:
                    fails.append('%s: selector %r names a class outside the owner: %s' % (p, s, ', '.join('.' + f for f in foreign)))
        for s in sels:
            if not any(n.startswith('fq-') for n in CLS.findall(s)):
                total += 1
    if a.count:
        print(total)
        return 0
    if fails:
        print('FAIL  css scope: a new css file breaks the ownership rule')
        for f in fails[:12]:
            print('      ' + f)
        return 1
    try:
        base = int(open(a.baseline, encoding='utf-8').read().split()[0])
    except Exception:
        print('FAIL  css scope: baseline file %s is missing or unreadable' % a.baseline)
        return 1
    if total > base:
        print('FAIL  css scope: %d unprefixed selectors, over the ceiling %d. A new rule landed outside a namespaced file.' % (total, base))
        return 1
    note = '' if total == base else ' (can be lowered to %d)' % total
    print('PASS  css scope: %d unprefixed selectors (ceiling %d, only goes down)%s; %d owned file(s) fully namespaced: %s'
          % (total, base, note, len(owners), ', '.join('%s %s' % (os.path.basename(p), o) for p, o, _ in owners) or 'none'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
