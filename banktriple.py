#!/usr/bin/env python3
"""The bank is one fact in three places, and nothing else compares them.

  bank.json                     what the live app fetches online, and what the release build embeds
  the page's embedded block     what a device with no network plays
  tests/fixtures/bank-pinned.json  what every browser test in the gate plays

Three copies of the same fact drift silently: on 2026-12-13 the tree built a page from the old bank while a
newer page was in hand, and the gate went green about a bank nobody would ever see. This check is deliberately
ten lines of fact and no framework: it reads the version and the item count from each copy. On failure it
prints all three, so the next person can see which one is the odd one out.

TWO COMPARISONS, ONE HARD AND ONE SOFT, ON PURPOSE.
  bank.json against the page  HARD. The page is what a device with no network plays and bank.json is what the live
                              app fetches. A page carrying a different bank from the one in the tree is the
                              2026-12-13 defect, and it has to fail.
  the pin against those two  SOFT, advisory only. tests/fixtures/bank-pinned.json is a test fixture, not a copy of
                              the live bank: the README says it moves only when the bank's SHAPE changes, so it is
                              meant to sit still through content churn and will normally be older. Requiring it to
                              match made this check red from the second bank publish after 13 December onwards,
                              which is how a gate turns into noise nobody reads.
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
    (_, bank_v, bank_i), (_, page_v, page_i), (_, pin_v, pin_i) = rows
    # 1099: THE EXTRACTED FORM. The page no longer carries the questions; it carries the version of the bank it fetches,
    # and bank.json carries the questions. The hard comparison becomes a hard comparison of the VERSION, character for
    # character: the stamp is the page's only claim about which bank it plays, so it may not be approximate.
    if page_i == 0:
        if page_v != bank_v:
            print('BANK TRIPLE FAILED: the page stamps %s and bank.json is %s; in the extracted form the stamp is the '
                  'page\'s only claim about which bank it plays, so it must equal it exactly' % (page_v, bank_v))
            return 1
        print('BANK TRIPLE PASSED: extracted form - the page stamps %s and bank.json is %s/%d items; the stamp equals '
              'the bank exactly' % (page_v, bank_v, bank_i))
        return 0
    if (bank_v, bank_i) != (page_v, page_i):
        print('BANK TRIPLE FAILED: bank.json is %s/%d and the page carries %s/%d; the page and the bank in the tree '
              'must be the same bank' % (bank_v, bank_i, page_v, page_i))
        return 1
    print('BANK TRIPLE PASSED: bank.json and the page are both %s with %d items' % (bank_v, bank_i))
    if (pin_v, pin_i) != (bank_v, bank_i):
        print('ADVISORY  the pin is %s/%d and the bank is %s/%d: expected, the pin is a test fixture and moves only '
              'when the bank shape changes' % (pin_v, pin_i, bank_v, bank_i))
    else:
        print('ADVISORY  the pin happens to match the bank too (%s/%d)' % (pin_v, pin_i))
    return 0


if __name__ == '__main__':
    sys.exit(main())
