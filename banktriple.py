#!/usr/bin/env python3
"""The bank is one fact in three places, and nothing else compares them.

  bank.json                     what the live app fetches online, and what the release build embeds
  the page's embedded block     what a device with no network plays
  tests/fixtures/bank-pinned.json  what every browser test in the gate plays

Three copies of the same fact drift silently: on 2026-12-13 the tree built a page from the old bank while a
newer page was in hand, and the gate went green about a bank nobody would ever see. This check is deliberately
ten lines of fact and no framework: it reads the version and the item count from each copy and requires all
three to agree. On failure it prints all three, so the next person can see which one is the odd one out.
"""
import json, re, sys, os

HERE = os.path.dirname(os.path.abspath(__file__))
TARGETS = [
    ('bank.json', os.path.join(HERE, 'bank.json')),
    ('page', os.path.join(HERE, 'index.html')),
    ('pin', os.path.join(HERE, 'tests', 'fixtures', 'bank-pinned.json')),
]


def count(bank):
    return sum(len(cat.get(t, [])) for cat in bank.get('cats', []) for t in ('easy', 'medium', 'hard'))


def read(where, path):
    try:
        if where == 'page':
            html = open(path, encoding='utf-8').read()
            m = re.search(r'id="bbemb">(.*?)</script>', html, re.S)
            if not m:
                return None, 'no embedded bank block in the page'
            return json.loads(m.group(1)), None
        return json.load(open(path, encoding='utf-8')), None
    except Exception as e:
        return None, str(e)


def main():
    rows = []
    for where, path in TARGETS:
        bank, err = read(where, path)
        if bank is None:
            print('BANK TRIPLE FAILED: %s could not be read (%s)' % (where, err))
            return 1
        rows.append((where, bank.get('version'), count(bank)))
    for where, version, items in rows:
        print('  %-8s version %-6s items %d' % (where, version, items))
    if len({(v, i) for _, v, i in rows}) == 1:
        print('BANK TRIPLE PASSED: bank.json, the page and the pin are all %s with %d items' % (rows[0][1], rows[0][2]))
        return 0
    print('BANK TRIPLE FAILED: the three copies disagree (version, items): ' + ', '.join('%s %s/%d' % r for r in rows))
    return 1


if __name__ == '__main__':
    sys.exit(main())
