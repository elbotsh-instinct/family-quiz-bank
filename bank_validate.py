#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate bank.json for the family quiz game.

    python3 bank_validate.py [--bank bank.json] [--img-dir img] [--game src/js/01-data-and-bank-model.js]
                             [--json] [--max N] [--only CODE[,CODE]] [--no-warn]

Exit codes: 0 = no errors, 1 = errors found, 2 = the bank could not be read at all.
Warnings never change the exit code; --no-warn hides them.

Why these checks (each one is how the game actually reads the bank, see src/js):
  * 16-bank-sync.js / 12-bank-backup-and-seen.js: the file is {version, cats:[{name, easy, medium, hard}]}.
    bbApply() maps each cat name through CAL(); a name CAL() does not know is dropped silently, so every
    question in it is never dealt.
  * bbApply() needs 2 x rows questions per tier (a question plus the "غيّر السؤال" alternate). With the
    default 3 rows that is 6 per tier; a tier with fewer is left empty on the board.
  * 19-board-and-turns.js prints the answer text and the choices separately, so the answer has to be
    spelled exactly like one of the choices (the choices lifeline shows both).
  * "من أنا" (WHO) shows clues[0..stage] one at a time and needs 3 of them (11-bank-check: "لازم 3 معلومات").
  * 23-pictures.js only deals a question when every id in imgs is in img/index.json (picReady), and
    loads img/<index value>; a bad id drops the whole question without an error.
No third-party packages, no network.
"""
import argparse
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

# ---------------------------------------------------------------- game constants
# The game's category list and the aliases CAL() accepts (src/js/01-data-and-bank-model.js,
# src/js/11-bank-check-and-final-export.js). Read from the game source when it is there, so a new
# category shows up here instead of silently failing. DEFAULT_CATS is only a fallback for when the
# source is not next to the script: it is a copy of CATS and has to stay identical to it (a category
# name must never be taken from CAL_ALIASES, which holds import spellings, not labels).
DEFAULT_CATS = [
    'دين', 'جغرافيا', 'تاريخ', 'كورة قدم', 'ألغاز', 'معلومات عامة', 'من أنا', 'ترتيب',
    'صح أم خطأ', 'أكمل المثل', 'الدخيل', 'إيموجي', 'رتب الحروف', 'أمثال شعبية مصرية',
    'أعلام', 'معالم حول العالم', 'صور وكلمة',
]
# aliases CAL() knows, keyed by the same cleaned form the game uses
CAL_ALIASES = {
    'كورة': 'كورة قدم', 'كرة القدم': 'كورة قدم', 'كورة قدم': 'كورة قدم',
    'كرة قدم': 'كورة قدم', 'كوره قدم': 'كورة قدم',
    'معلومات': 'معلومات عامة', 'من انا': 'من أنا', 'من أنا؟': 'من أنا',
    'الدين': 'دين', 'ألغاز': 'ألغاز', 'الغاز': 'ألغاز',
    'صح او غلط': 'صح أم خطأ', 'صح أو غلط': 'صح أم خطأ', 'صح وغلط': 'صح أم خطأ', 'صح/خطأ': 'صح أم خطأ',
    'كمل المثل': 'أكمل المثل', 'اكمل المثل': 'أكمل المثل', 'أكمل': 'أكمل المثل',
    'رتب': 'ترتيب', 'رتّب': 'ترتيب', 'دخيل': 'الدخيل', 'ايموجي': 'إيموجي',
    'رتب حروف': 'رتب الحروف', 'ترتيب الحروف': 'رتب الحروف',
}
TIERS = ('easy', 'medium', 'hard')
TIER_AR = {'easy': 'سهل', 'medium': 'وسط', 'hard': 'صعب'}
ROWS_DEFAULT = 3      # DCFG.rows in 01-data-and-bank-model.js
ROWS_MAX = 7          # NRMAX

# category -> the kind of item it holds. Everything the game treats differently by category.
PIC_CATS = ('أعلام', 'معالم حول العالم', 'صور وكلمة')
KIND = {
    'من أنا': 'who',
    'صح أم خطأ': 'tf',
    'ترتيب': 'ord',
    'أكمل المثل': 'fill',
    'الدخيل': 'odd',
    'رتب الحروف': 'scramble',
    'إيموجي': 'emoji',
    'أعلام': 'pic',
    'معالم حول العالم': 'pic',
    'صور وكلمة': 'pic',
}

EMOJI_RE = re.compile(
    '[\U0001F000-\U0001FAFF\U00002600-\U000027BF\U0001F1E6-\U0001F1FF\u2190-\u21FF\u2B00-\u2BFF]'
)
AR_LETTER_RE = re.compile(r'[\u0621-\u064A]')
DIAC = re.compile(r'[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]')
PUNCT = '؟،؛:.!«»"\'()[]{}<>_…/\\|*+=~^%$#@&'
GAP_CATS = ('أكمل المثل', 'أمثال شعبية مصرية', 'ألغاز')
CONNECTORS = {'و', 'أو', 'او', 'من', 'في', 'على', 'عن', 'إلى', 'الى', 'ثم', 'مع', 'بـ', 'كـ', 'ال',
              'هو', 'هي', 'أن', 'ان', 'التي', 'الذي', 'كما', 'حتى', 'بين', 'عند', 'كان', 'كانت'}


# ---------------------------------------------------------------- text helpers
def nfc(s):
    return unicodedata.normalize('NFC', s or '')


def strip_diac(s):
    return DIAC.sub('', nfc(s))


def fold(s):
    """Letters only, folded: for "is this the same word?" comparisons."""
    s = strip_diac(s)
    s = s.replace('\u2212', '-').replace('\u2013', '-').replace('\u2014', '-')
    s = re.sub(r'[أإآٱ]', 'ا', s).replace('ى', 'ي').replace('ة', 'ه')
    return s


def norm_text(s):
    """Dedupe / leak key. Keeps emoji and digits (the إيموجي questions are the same sentence
    plus a different emoji, so dropping the emoji would make 92 questions look duplicated).
    Variation selectors are dropped: they are invisible, so they never make two questions different."""
    s = fold(s).replace('\ufe0f', '').replace('\ufe0e', '').lower()
    for ch in PUNCT:
        s = s.replace(ch, ' ')
    return re.sub(r'\s+', ' ', s).strip()


def words(s):
    return [w for w in norm_text(s).split(' ') if w]


def letters(s):
    """Arabic letters of a word, in order, folded. 'ال' prefix removed."""
    s = fold(s)
    return ''.join(AR_LETTER_RE.findall(s))


def word_in(needle, hay):
    """Whole-word containment on folded text (so '5' does not match '1453')."""
    n, h = norm_text(needle), norm_text(hay)
    if not n or not h:
        return False
    return re.search(r'(?<![\w\u0600-\u06FF])' + re.escape(n) + r'(?![\w\u0600-\u06FF])', h) is not None


def short(s, n=70):
    s = ' '.join(nfc(str(s)).split())
    return s if len(s) <= n else s[:n - 1] + '…'


# ---------------------------------------------------------------- the bank
class Item:
    __slots__ = ('raw', 'cat', 'cat_index', 'tier', 'pos', 'kind', 'qid')

    def __init__(self, raw, cat, cat_index, tier, pos, kind):
        self.raw, self.cat, self.cat_index, self.tier, self.pos, self.kind = raw, cat, cat_index, tier, pos, kind
        self.qid = str(raw.get('id') or '') if isinstance(raw, dict) else ''


def load_game_cats(path):
    """Pull CATS and WHO out of the game source when it is available; otherwise use the copy above."""
    cats, who = list(DEFAULT_CATS), None
    try:
        src = open(path, encoding='utf-8').read()
    except OSError:
        return cats, who, False
    i = src.find('const CATS')
    if i >= 0:
        j = src.find('[', i)
        depth, k = 0, j
        while 0 <= k < len(src):
            if src[k] == '[':
                depth += 1
            elif src[k] == ']':
                depth -= 1
                if depth == 0:
                    break
            k += 1
        found = re.findall(r"'([^']*)'", src[j:k])
        if found:
            cats = found
    m = re.search(r'WHO\s*=\s*(\d+)', src)
    if m:
        who = int(m.group(1))
    return cats, who, True


def load_bank(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


# ---------------------------------------------------------------- checks
class Report:
    def __init__(self):
        self.errors = []
        self.warns = []
        self.stats = Counter()
        self.by_code = defaultdict(list)

    def err(self, code, qid, msg, detail=None):
        self.errors.append({'code': code, 'id': qid, 'msg': msg, 'detail': detail})
        self.by_code[code].append(self.errors[-1])

    def warn(self, code, qid, msg, detail=None):
        self.warns.append({'code': code, 'id': qid, 'msg': msg, 'detail': detail})
        self.by_code[code].append(self.warns[-1])


def walk(bank, cats, report):
    """Yield Item for every question object in the bank, in file order."""
    out = []
    if not isinstance(bank, dict):
        report.err('STRUCT', '', 'bank root is not a JSON object')
        return out
    if 'version' not in bank:
        report.err('STRUCT', '', 'no "version" key (the game shows it in the bank status line)')
    elif not str(bank.get('version') or '').strip():
        report.err('STRUCT', '', '"version" is empty')
    catsj = bank.get('cats')
    if not isinstance(catsj, list) or not catsj:
        report.err('STRUCT', '', 'no "cats" list')
        return out
    for ci, c in enumerate(catsj):
        if not isinstance(c, dict):
            report.err('STRUCT', '', 'cats[%d] is not an object' % ci)
            continue
        name = str(c.get('name') or '').strip()
        if not name:
            report.err('CAT', '', 'cats[%d] has no name' % ci)
            continue
        kind = KIND.get(name, 'plain')
        for tier in TIERS:
            arr = c.get(tier)
            if not isinstance(arr, list):
                report.err('STRUCT', name, 'category "%s" has no "%s" list' % (name, tier))
                continue
            for pos, raw in enumerate(arr):
                if not isinstance(raw, dict):
                    report.err('STRUCT', '', 'category "%s" / %s item %d is not an object' % (name, tier, pos))
                    continue
                out.append(Item(raw, name, ci, tier, pos, kind))
    return out


def check_fields(it, report):
    r = it.raw
    report.stats['chk:FIELD'] += 1
    qid, cat, kind = it.qid, it.cat, it.kind
    where = '%s / %s' % (cat, TIER_AR[it.tier])
    if not qid:
        report.err('FIELD', '', '%s: no id (item %d)' % (where, it.pos))
    for k in ('q', 'a', 'hint', 'id'):
        if k in r and not isinstance(r[k], str):
            report.err('FIELD', qid, '%s: field "%s" is not a string' % (where, k))
    q = r.get('q')
    a = r.get('a')
    ch = r.get('ch')
    clues = r.get('clues')

    if kind == 'who':
        if not isinstance(clues, list):
            report.err('FIELD', qid, '%s: "من أنا" needs a clues list' % where)
        else:
            filled = [str(x).strip() for x in clues if str(x).strip()]
            if len(filled) < 3:
                report.err('FIELD', qid, '%s: "من أنا" has %d clues, needs 3 (the screen shows clue 1..3)' % (where, len(filled)))
            if len(clues) > 3:
                report.warn('FIELD', qid, '%s: %d clues, the game only shows the first 3' % (where, len(clues)))
            for i, cl in enumerate(clues):
                if not str(cl).strip():
                    report.warn('FIELD', qid, '%s: clue %d is empty' % (where, i + 1))
        if not str(a or '').strip():
            report.err('FIELD', qid, '%s: no answer' % where)
        if isinstance(ch, list) and any(str(x).strip() for x in ch):
            report.warn('FIELD', qid, '%s: "من أنا" has choices, the screen never shows them' % where)
        if not isinstance(ch, list):
            report.err('FIELD', qid, '%s: "ch" missing (the game reads q.ch.length)' % where)
        return
    if not str(q or '').strip():
        report.err('FIELD', qid, '%s: empty question text' % where)
    if not str(a or '').strip():
        report.err('FIELD', qid, '%s: empty answer' % where)
    if not isinstance(ch, list):
        report.err('FIELD', qid, '%s: "ch" missing (the game reads q.ch.length)' % where)
        return
    if not any(str(x).strip() for x in ch):
        report.err('FIELD', qid, '%s: no choices (the choices lifeline shows an empty list)' % where)
        return
    if any(not isinstance(x, str) for x in ch):
        report.err('FIELD', qid, '%s: a choice is not a string' % where)
        return
    if any(not x.strip() for x in ch):
        report.err('FIELD', qid, '%s: an empty choice (%r)' % (where, ch))
    want = 2 if kind == 'tf' else 4
    if len(ch) != want:
        (report.err if len(ch) < 2 else report.warn)('FIELD', qid,
            '%s: %d choices, expected %d' % (where, len(ch), want))
    if not str(r.get('hint') or '').strip() and kind not in ('who',):
        report.warn('FIELD', qid, '%s: no hint (the hint lifeline shows a placeholder)' % where)


def check_dups(items, report):
    seen_q, seen_id = {}, {}
    for it in items:
        report.stats['chk:DUP'] += 1
        r = it.raw
        key = norm_text(r.get('q') or ' '.join(str(x) for x in (r.get('clues') or [])))
        if not key:
            continue
        # a picture question is only the same question when it shows the same pictures
        key += ' #' + ','.join(sorted(str(x) for x in (r.get('imgs') or [])))
        # A ترتيب question is the stem AND the set of items being ordered: «رتب الأعداد من الأصغر إلى
        # الأكبر» over 12/25/48/100 and over 4/9/14/20 are two different puzzles, and from v621 the stem
        # no longer lists the items, so the items are read off the choices. Same stem and same items is
        # still a duplicate. This applies to ترتيب and to nothing else - the DUP rule is not loosened for
        # any other category.
        if it.cat == 'ترتيب':
            items_key = sorted(fold(x) for c2 in (r.get('ch') or [])
                               for x in re.split(r'[←→]|->|=>', str(c2)) if x.strip())
            key += ' ##' + '|'.join(sorted(set(items_key)))
        if key in seen_q:
            first = seen_q[key]
            report.err('DUP', it.qid, 'duplicate question text (same as %s, %s / %s)' % (first.qid, first.cat, TIER_AR[first.tier]),
                       {'text': short(r.get('q') or (r.get('clues') or [''])[0]), 'with': first.qid})
        else:
            seen_q[key] = it
        if it.qid:
            if it.qid in seen_id:
                report.err('DUP', it.qid, 'duplicate id (also used by %s / %s)' % (seen_id[it.qid].cat, TIER_AR[seen_id[it.qid].tier]))
            else:
                seen_id[it.qid] = it


def check_answer(it, report):
    r = it.raw
    qid, kind = it.qid, it.kind
    a = str(r.get('a') or '').strip()
    ch = r.get('ch')
    where = '%s / %s' % (it.cat, TIER_AR[it.tier])
    if kind == 'who' or not a or not isinstance(ch, list):
        return
    report.stats['chk:ANSWER'] += 1
    chs = [str(x) for x in ch]
    if any(x.strip() for x in chs):
        if a not in [x.strip() for x in chs]:
            near = [x for x in chs if fold(x).strip() == fold(a).strip()]
            if near:
                report.err('ANSWER', qid, '%s: answer is not spelled like a choice (differs only in hamza/ة/ى/spacing): %r vs %r'
                           % (where, a, near[0]), {'answer': a, 'choices': chs})
            else:
                report.err('ANSWER', qid, '%s: answer %r is not one of the choices' % (where, a),
                           {'answer': a, 'choices': chs})
    # choices that collapse to the same text: the choices lifeline then shows two identical options
    keys = [norm_text(x) for x in chs if x.strip()]
    dup = [k for k, n in Counter(keys).items() if n > 1]
    if dup:
        report.err('ANSWER', qid, '%s: two choices read the same (%s)' % (where, short(dup[0], 40)), {'choices': chs})
    # choices that read the same once "ال" and the hamza spelling are set aside: the reader cannot tell them apart
    bare = defaultdict(list)
    for x in chs:
        if not x.strip():
            continue
        bare[re.sub(r'^\u0627\u0644', '', fold(x).strip())].append(x.strip())
    for k, v in bare.items():
        if len(set(v)) > 1:
            report.warn('ANSWER', qid, '%s: two choices differ only in spelling / "\u0627\u0644" (%r)' % (where, v))


def check_type(it, report):
    """The item has to fit the kind of question its category deals."""
    r = it.raw
    qid, kind = it.qid, it.kind
    q = str(r.get('q') or '')
    a = str(r.get('a') or '').strip()
    ch = [str(x).strip() for x in (r.get('ch') or []) if str(x).strip()]
    where = '%s / %s' % (it.cat, TIER_AR[it.tier])
    report.stats['chk:TYPE'] += 1

    if kind == 'tf':
        if a and not re.match(r'^(صح|غلط|خطأ|خطا)', a):
            report.err('TYPE', qid, '%s: true/false answer must start with صح / غلط / خطأ, got %r' % (where, a))
        if ch and not set(fold(x) for x in ch) <= {'صح', 'غلط', 'خطا', 'خطأ'}:
            report.err('TYPE', qid, '%s: true/false choices must be صح and خطأ/غلط, got %r' % (where, ch))
        if ch and len(ch) == 2 and len(set(fold(x) for x in ch)) != 2:
            report.err('TYPE', qid, '%s: both choices say the same thing (%r)' % (where, ch))
        return

    if kind == 'fill':
        if q and not re.search(r'(\.\.\.|…|_{2,}|\s-{1,2}\s*$)', q):
            report.err('TYPE', qid, '%s: "أكمل المثل" question has no gap marker ( ... )' % where)
        return

    if kind == 'ord':
        items = order_items(q)
        if len(items) < 3:
            # No item list in the stem. That is allowed: from bank v621 the ترتيب stem carries the task and
            # nothing else, because every item it used to list is already spelled out in all four choices -
            # the player was reading the same four items twice. So the items are read off the choices
            # instead, and the check is stricter than the one it replaces: the four choices must be
            # permutations of ONE set of 3+ items, and the key must be one of those orderings. A stem that
            # lists its items still takes the old path below.
            # A bracketed instruction - «(الأصغر أولاً)» - is not a list at all: order_items reads it as one
            # item, but the task is the bracket. Only a bracket that is separated into items («أ - ب - ج»)
            # with fewer than three of them is a broken list rather than the new listless shape.
            listish = re.search(r'[\(（][^\)）]*(?:\s+[-–—]\s+|\s*[،,|]\s*)[^\)）]*[\)）]', q or '')
            if items and listish:
                report.err('TYPE', qid, '%s: "ترتيب" question lists %d items, needs 3+ in ( )' % (where, len(items)),
                           {'question': short(q)})
                return
            chs = [[x.strip() for x in re.split(r'[←→]|->|=>', str(c2)) if x.strip()] for c2 in (ch or [])]
            if len(chs) < 2 or any(len(x) < 3 for x in chs):
                report.err('TYPE', qid, '%s: "ترتيب" question lists %d items in ( ) and its choices are not '
                                        'orderings of 3+ items either' % (where, len(items)),
                           {'question': short(q)})
                return
            base = Counter(fold(x) for x in chs[0])
            if any(Counter(fold(x) for x in c2) != base for c2 in chs[1:]):
                report.err('TYPE', qid, '%s: "ترتيب" choices are not permutations of one set of items'
                           % where, {'choices': ch[:4]})
                return
            # A key that is not one of the choices is the ANSWER rule's job, not this one's: once the four
            # choices are permutations of one set, any key drawn from them is one of the orderings, so a
            # check here could never fire. It was written, could not fail, and was removed - an assertion
            # that cannot fail reads as coverage without being any.
            return
        got = [x.strip() for x in re.split(r'[←→]|->|=>', a) if x.strip()]
        if len(got) != len(items):
            report.err('TYPE', qid, '%s: answer orders %d items but the question lists %d' % (where, len(got), len(items)),
                       {'answer': a, 'items': items})
            return
        want, have = Counter(fold(x).strip() for x in items), Counter(fold(x).strip() for x in got)
        if want != have:
            miss = [x for x in items if fold(x).strip() not in have]
            extra = [x for x in got if fold(x).strip() not in want]
            report.err('TYPE', qid, '%s: the answer order is not the question\'s items (missing %r, extra %r)'
                       % (where, miss[:3], extra[:3]), {'answer': a, 'items': items})
        return

    if kind == 'odd':
        items = odd_items(q)
        if len(items) < 3:
            report.err('TYPE', qid, '%s: "الدخيل" question lists %d words, needs 3+' % (where, len(items)),
                       {'question': short(q)})
            return
        if a and a not in items:
            report.err('TYPE', qid, '%s: the odd word %r is not one of the listed words %r' % (where, a, items),
                       {'answer': a, 'items': items})
        if ch:
            if Counter(fold(x).strip() for x in items) != Counter(fold(x).strip() for x in ch):
                report.err('TYPE', qid, '%s: choices are not the same set as the listed words' % where,
                           {'choices': ch, 'items': items})
        if not str(r.get('why') or '').strip():
            report.warn('TYPE', qid, '%s: no "why" (the game shows it under the answer)' % where)
        return

    if kind == 'scramble':
        given = scramble_letters(q)
        if not given:
            report.err('TYPE', qid, '%s: "رتب الحروف" question lists no letters after ":"' % where, {'question': short(q)})
            return
        if a:
            want = sorted(letters(a))
            have = sorted(given)
            if want != have:
                report.err('TYPE', qid, '%s: the answer %r uses %d letters, the question gives %d (%s)'
                           % (where, a, len(want), len(have), ' '.join(given)),
                           {'answer': a, 'letters': given})
        m = re.search(r'عدد\s*الحروف\s*[:：]?\s*([0-9٠-٩]+)', str(r.get('hint') or ''))
        if m:
            n = int(re.sub(r'[٠-٩]', lambda x: str('٠١٢٣٤٥٦٧٨٩'.index(x.group())), m.group(1)))
            if n != len(given):
                report.err('TYPE', qid, '%s: hint says %d letters, the question gives %d' % (where, n, len(given)),
                           {'hint': r.get('hint')})
        return

    if kind == 'emoji':
        if not EMOJI_RE.search(q):
            report.err('TYPE', qid, '%s: "إيموجي" question has no emoji in it' % where, {'question': short(q)})
        return

    if kind == 'pic':
        if not (r.get('imgs') or []):
            report.warn('TYPE', qid, '%s: picture category but no "imgs"' % where)


def order_items(q):
    """The (أ - ب - ج - د) list inside a ترتيب question."""
    best = []
    for m in re.finditer(r'[\(（]([^\)）]*)[\)）]', q):
        body = m.group(1)
        parts = [p.strip() for p in re.split(r'\s+[-–—]\s+|\s*[،,|]\s*', body) if p.strip()]
        if len(parts) > len(best):
            best = parts
    return best


def odd_items(q):
    """The words listed after the question mark in a الدخيل question."""
    body = q.split('؟', 1)[1] if '؟' in q else (q.split(':', 1)[1] if ':' in q else '')
    parts = [p.strip(' .') for p in re.split(r'\s*[،,]\s*|\s+-\s+', body) if p.strip(' .')]
    return parts if len(parts) >= 3 else []


def scramble_letters(q):
    body = q.split(':', 1)[1] if ':' in q else ''
    body = re.sub(r'[\(（][^\)）]*[\)）]', ' ', body)  # drop the "(دولة)" hint word
    return AR_LETTER_RE.findall(fold(body))


def leak(a, hay):
    """The answer word inside a hint/clue, allowing the usual prefixes (بـ / والـ / للـ ...)."""
    if word_in(a, hay):
        return True
    n = norm_text(a)
    if not n:
        return False
    for pre in ('و', 'ب', 'ل', 'ك', 'ف', 'ال', 'وال', 'بال', 'لل', 'كال', 'فال', 'وب', 'ول'):
        if word_in(pre + n, hay):
            return True
    return False


def check_hint(it, report):
    """A hint that spells out the answer makes the -5 point hint lifeline free."""
    r = it.raw
    qid, kind = it.qid, it.kind
    a = str(r.get('a') or '').strip()
    hint = str(r.get('hint') or '')
    where = '%s / %s' % (it.cat, TIER_AR[it.tier])
    if not a or kind == 'tf':
        return
    aw = words(a)
    if not aw:
        return
    report.stats['chk:HINT'] += 1
    if len(norm_text(a)) >= 2 and leak(a, hint):
        report.err('HINT', qid, '%s: the hint contains the answer word for word (%r)' % (where, short(a, 30)),
                   {'hint': hint, 'answer': a})
        return
    # a multi-word answer where every word of it is in the hint. At least two words of substance, so
    # "3 سنوات" against "عدد سنوات صغير" (which never says 3) does not count as a giveaway.
    content = [w for w in aw if len(w) >= 3]
    if len(content) >= 2 and all(leak(w, hint) for w in content):
        report.err('HINT', qid, '%s: the hint contains every word of the answer (%r)' % (where, short(a, 30)),
                   {'hint': hint, 'answer': a})
        return
    if kind == 'who':
        for i, cl in enumerate(r.get('clues') or []):
            if leak(a, str(cl)):
                report.err('HINT', qid, '%s: clue %d contains the answer word for word (%r)'
                           % (where, i + 1, short(a, 30)), {'clue': cl, 'answer': a})
                return
    # the answer sitting in the question text is the same leak for a "أكمل" item
    if kind == 'fill' and word_in(a, str(r.get('q') or '')):
        report.warn('HINT', qid, '%s: the answer is already in the question text' % where,
                    {'question': short(r.get('q') or ''), 'answer': a})


def check_truncation(it, report):
    """Text that stops in the middle: unbalanced bracket, dangling connector, cut choice."""
    r = it.raw
    report.stats['chk:TRUNC'] += 1
    qid, kind = it.qid, it.kind
    where = '%s / %s' % (it.cat, TIER_AR[it.tier])
    texts = [('question', r.get('q'))]
    for i, x in enumerate(r.get('ch') or []):
        texts.append(('choice %d' % (i + 1), x))
    texts.append(('hint', r.get('hint')))
    for i, cl in enumerate(r.get('clues') or []):
        texts.append(('clue %d' % (i + 1), cl))
    texts.append(('answer', r.get('a')))
    # a stem that lists its own options ends on whichever option was listed last
    stem_f = fold(r.get('q') or '')
    own_ch = [fold(x) for x in (r.get('ch') or []) if isinstance(x, str) and x.strip()]
    lists_own = bool(own_ch) and all(c and c in stem_f for c in own_ch)
    for label, t in texts:
        if not isinstance(t, str):
            continue
        t = t.strip()
        if not t:
            continue
        # unbalanced brackets / quotes
        for o, c in (('(', ')'), ('[', ']'), ('«', '»'), ('"', '"')):
            if t.count(o) != t.count(c):
                report.err('TRUNC', qid, '%s: %s has an unbalanced %r' % (where, label, o), {label: short(t)})
                break
        # an ellipsis ends the text on purpose only in a question that asks to complete something
        ends_ell = t.endswith(('...', '\u2026'))
        is_gap = ends_ell and label == 'question' and (kind == 'fill' or it.cat in GAP_CATS)
        # ends on punctuation that cannot end a sentence
        if re.search(r'[\u060c\u061b:,=\-\u2014\u2013]\s*$', t) or t.endswith('\u00ab'):
            report.err('TRUNC', qid, '%s: %s ends with %r' % (where, label, t[-1]), {label: short(t)})
            continue
        last = t.rstrip('.\u2026').split()
        lastw = last[-1].strip('()\u00ab\u00bb\u060c.') if last else ''
        # a dangling connector at the end: " ... \u0639\u0644\u0649" or " ... \u0645\u0646". A letter list (\u0631\u062a\u0628 \u0627\u0644\u062d\u0631\u0648\u0641) ends on a letter on purpose.
        one_word = len(last) <= 1
        # a text made only of one-letter words is a spelling, not a sentence that was cut off: the Arabic root
        # "ش ف و" ends on the letter و, which the connector rule below would otherwise read as a dangling "and"
        # (c19-0056 in bank v573). A cut-off sentence always carries at least one longer word, so this cannot
        # silence the rule: every other word stays visible to it.
        letters_only = len(last) > 1 and all(len(w.strip('()\u00ab\u00bb\u060c.')) == 1 for w in last)
        if lastw in CONNECTORS and kind != 'scramble' and not ends_ell and not one_word and not letters_only and not (label == 'question' and lists_own):
            report.err('TRUNC', qid, '%s: %s ends on the word %r (sentence cut off)' % (where, label, lastw),
                       {label: short(t)})
            continue
        # an ellipsis anywhere but in a question that asks to complete something is a cut-off text
        if ends_ell and not is_gap:
            report.err('TRUNC', qid, '%s: %s ends with an ellipsis (cut off)' % (where, label), {label: short(t)})
        if label == 'question' and len(fold(t)) < 10:
            report.warn('TRUNC', qid, '%s: the question text is only %d characters (%r)' % (where, len(t), t))
        # a choice that is a single character or a bare article
        if label.startswith('choice') and fold(t).strip() in ('\u0627\u0644', '\u0648', '\u0627\u0648', '\u0623\u0648'):
            report.err('TRUNC', qid, '%s: %s is just %r' % (where, label, t))


def check_pictures(it, report, index, img_dir):
    r = it.raw
    qid = it.qid
    where = '%s / %s' % (it.cat, TIER_AR[it.tier])
    imgs = r.get('imgs')
    if imgs is None:
        return
    report.stats['chk:PIC'] += 1
    if not isinstance(imgs, list):
        report.err('PIC', qid, '%s: "imgs" is not a list' % where)
        return
    if len(imgs) > 5:
        report.err('PIC', qid, '%s: %d pictures, the game keeps the first 5 only' % (where, len(imgs)))
    ialt = r.get('ialt')
    if ialt is not None:
        if not isinstance(ialt, list):
            report.err('PIC', qid, '%s: "ialt" is not a list (it must be the descriptions array)' % where)
        elif len(ialt) != len(imgs):
            report.err('PIC', qid, '%s: %d pictures but %d descriptions' % (where, len(imgs), len(ialt)))
    ops = r.get('ops')
    if ops is not None:
        if not isinstance(ops, list):
            report.err('PIC', qid, '%s: "ops" is not a list' % where)
        elif len(ops) not in (0, len(imgs) - 1):
            report.err('PIC', qid, '%s: %d pictures need %d operators, got %d' % (where, len(imgs), len(imgs) - 1, len(ops)))
    for pid in imgs:
        pid = str(pid)
        if index is None:
            continue
        if pid not in index:
            report.err('PIC', qid, '%s: picture id %r is not in img/index.json (the game silently drops the question)'
                       % (where, pid))
            continue
        rel = str(index[pid])
        if img_dir and not os.path.isfile(os.path.join(img_dir, rel)):
            report.err('PIC', qid, '%s: picture id %r points to img/%s, which does not exist' % (where, pid, rel))


def game_cat(name, cats):
    """The app category a bank name lands on, or None when CAL() would return -1 and drop it.
    Alias spellings are matched the way CAL() matches them, ignoring ة/ه and hamza differences."""
    if name in cats:
        return name
    if name in CAL_ALIASES:
        return CAL_ALIASES[name]
    f = fold(name).strip()
    for k, v in CAL_ALIASES.items():
        if fold(k).strip() == f:
            return v
    return None


def check_categories(bank, items, cats, who, report, source_known=True):
    """Every category the bank declares has to reach the board, and every game category needs data."""
    catsj = bank.get('cats') if isinstance(bank, dict) else None
    if not isinstance(catsj, list):
        return
    counts = Counter()
    per_tier = defaultdict(Counter)
    report.stats['chk:CAT'] += len([c for c in catsj if isinstance(c, dict)])
    for it in items:
        counts[it.cat] += 1
        per_tier[it.cat][it.tier] += 1
    known = {}
    for c in catsj:
        if not isinstance(c, dict):
            continue
        name = str(c.get('name') or '').strip()
        if not name:
            continue
        game = game_cat(name, cats)
        if game is None:
            # WARNING, not an error, on purpose. DEFAULT_CATS is a cross-repo assumption: it is the game's
            # category list as it looked when this file was written, copied into a repository that does not
            # control the app. The app has moved since - it deals فلك, طب, لغة عربية and لغة إنجليزية today,
            # and none of the four is in that list - and a hardcoded copy in another repo will always drift
            # again. A name the copy does not recognise is a reason to look at the app, not a reason to fail
            # the bank: a playtester put all four on the served build, each one tiled the board and dealt
            # questions labelled with itself. Do not turn this back into an error, and do not make the bank
            # agree with the list. The checks that do not need the game's own name still run below.
            report.warn('CAT', '', 'category "%s" is not in this file\'s copy of the game\'s category list, so '
                                   'that list is out of date and cannot say whether the app deals it '
                                   '(%d question(s) in the bank)' % (name, counts.get(name, 0)))
        else:
            if game in known:
                report.err('CAT', '', 'category "%s" and "%s" both map to the game category "%s"' % (known[game], name, game))
            known[game] = name
        if not counts.get(name):
            report.err('CAT', '', 'category "%s" has no questions' % name)
        # the game needs 2 x rows per tier (question + alternate)
        for tier in TIERS:
            n = per_tier[name][tier]
            need = 2 * ROWS_DEFAULT
            if n < need:
                report.err('CAT', '', 'category "%s" / %s has %d questions, the game needs %d to fill %d rows (2 each)'
                           % (name, TIER_AR[tier], n, need, ROWS_DEFAULT))
            elif n < 2 * ROWS_MAX:
                report.warn('CAT', '', 'category "%s" / %s has %d questions, enough for %d rows only'
                            % (name, TIER_AR[tier], n, n // 2))
    for it in items:
        m = re.match(r'^c(\d+)-', it.qid)
        if m and int(m.group(1)) != it.cat_index + 1:
            report.warn('FIELD', it.qid, 'id says category %d but the question sits in category %d ("%s")'
                        % (int(m.group(1)), it.cat_index + 1, it.cat))
    # Only the app's own CATS list may say a category is missing from the bank. When the source was not
    # found the list is the built-in copy, and a spelling from the import alias table must never turn into
    # a "this category has no questions" warning.
    if not source_known:
        report.warn('CAT', '', 'the app source was not found (--game), so the category names come from a built-in '
                               'copy and were not checked against the app')
        return
    for c in cats:
        if c not in known:
            report.warn('CAT', '', 'game category "%s" has no questions in the bank, so its tile stays disabled' % c)
    if who is not None and who < len(cats) and cats[who] != 'من أنا':
        report.warn('CAT', '', 'WHO in the game source is %d ("%s"), not "من أنا"' % (who, cats[who]))


# ---------------------------------------------------------------- run
def validate(bank_path, img_dir, game_path):
    rep = Report()
    cats, who, have_src = load_game_cats(game_path)
    try:
        bank = load_bank(bank_path)
    except OSError as e:
        rep.err('STRUCT', '', 'cannot read %s: %s' % (bank_path, e))
        return rep, cats, None
    except ValueError as e:
        rep.err('STRUCT', '', '%s is not valid JSON: %s' % (bank_path, e))
        return rep, cats, None

    index = None
    if img_dir:
        ip = os.path.join(img_dir, 'index.json')
        if os.path.isfile(ip):
            try:
                index = json.load(open(ip, encoding='utf-8'))
            except ValueError as e:
                rep.err('PIC', '', 'img/index.json is not valid JSON: %s' % e)
        else:
            rep.warn('PIC', '', 'no img/index.json, picture ids cannot be checked')

    items = walk(bank, cats, rep)
    for it in items:
        check_fields(it, rep)
        check_answer(it, rep)
        check_type(it, rep)
        check_hint(it, rep)
        check_truncation(it, rep)
        check_pictures(it, rep, index, img_dir)
    check_dups(items, rep)
    check_categories(bank, items, cats, who, rep, have_src)

    rep.stats['questions'] = len(items)
    rep.stats['errors'] = len(rep.errors)
    rep.stats['warns'] = len(rep.warns)
    rep.stats['game_source_read'] = 1 if have_src else 0
    return rep, cats, bank


CODES = {
    'STRUCT': 'file shape (version / cats / tiers)',
    'FIELD': 'missing or empty required field',
    'DUP': 'duplicate question text or id',
    'ANSWER': 'answer not one of the choices',
    'TYPE': 'item does not fit its question type',
    'HINT': 'hint gives away the answer',
    'CAT': 'category no question uses / too few to deal',
    'PIC': 'picture path does not exist',
    'IDREUSE': 'an id is never reused for a different question',
    'TRUNC': 'truncated text or choice',
}
def idmap_of(bank):
    """id -> folded question text, for every question in the file."""
    out = {}
    for c in (bank.get('cats') or []):
        for tier in ('easy', 'medium', 'hard'):
            for raw in (c.get(tier) or []):
                if isinstance(raw, dict) and raw.get('id'):
                    t = raw.get('q') or ((raw.get('clues') or [''])[0])
                    out[str(raw['id'])] = norm_text(t)[:120]
    return out


def check_idmap(bank, path, report):
    """Compare this file's ids against a remembered id -> text map. An id that comes back with a
    different question is an error; a small wording change is a warning so a typo fix still passes."""
    import difflib
    cur = idmap_of(bank)
    report.stats['chk:IDREUSE'] = report.stats.get('chk:IDREUSE', 0) + len(cur)
    try:
        with open(path, encoding='utf-8') as f:
            old = (json.load(f) or {}).get('ids') or {}
    except (OSError, ValueError):
        report.warn('IDREUSE', '', 'no id map at %s yet, nothing to compare' % path)
        return cur
    for qid, t in cur.items():
        o = old.get(qid)
        if o is None or o == t:
            continue
        r = difflib.SequenceMatcher(None, o, t).ratio()
        if r >= 0.6:
            report.warn('IDREUSE', qid, 'wording changed since the map was written (%.0f%% alike); confirm it is an edit and not a new question' % (r * 100))
        else:
            report.err('IDREUSE', qid, 'this id now holds a different question (map text is only %.0f%% alike)' % (r * 100))
    return cur


def write_idmap(bank, path, cur):
    old = {}
    try:
        with open(path, encoding='utf-8') as f:
            old = (json.load(f) or {}).get('ids') or {}
    except (OSError, ValueError):
        old = {}
    merged = dict(old)
    merged.update(cur)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump({'v': 1, 'ids': merged}, f, ensure_ascii=False, indent=0, sort_keys=True)
    return len(merged)


ORDER = ['STRUCT', 'FIELD', 'DUP', 'ANSWER', 'TYPE', 'HINT', 'CAT', 'PIC', 'TRUNC', 'IDREUSE']


def group_warns(ws):
    """Collapse warnings that say the same thing about different questions: (msg, [ids])."""
    groups = {}
    for w in ws:
        key = re.sub(r"'[^']*'", "'…'", re.sub(r'\d+', 'N', w['msg']))
        key = re.sub(r'\d+', 'N', key)
        g = groups.setdefault(key, {'msg': w['msg'], 'ids': []})
        g['ids'].append(w['id'] or '-')
    return sorted(groups.values(), key=lambda g: -len(g['ids']))


def main(argv=None):
    ap = argparse.ArgumentParser(description='Validate bank.json for the family quiz game.')
    ap.add_argument('--bank', default='bank.json')
    ap.add_argument('--img-dir', default='img')
    ap.add_argument('--game', default=os.path.join('src', 'js', '01-data-and-bank-model.js'))
    ap.add_argument('--json', action='store_true', help='machine readable output')
    ap.add_argument('--max', type=int, default=20, help='how many items to print per check (default 20)')
    ap.add_argument('--only', default='', help='comma separated check codes, e.g. DUP,ANSWER')
    ap.add_argument('--no-warn', action='store_true', help='hide warnings')
    ap.add_argument('--strict', action='store_true', help='warnings also fail')
    ap.add_argument('--idmap', default='', help='id -> text map to compare against (ids are never reused)')
    ap.add_argument('--write-idmap', default='', help='remember the ids in this file into the map')
    args = ap.parse_args(argv)

    rep, cats, bank = validate(args.bank, args.img_dir, args.game)
    idmap = None
    if args.idmap or args.write_idmap:
        idmap = check_idmap(bank, args.idmap or args.write_idmap, rep)
    if args.write_idmap and idmap is not None:
        n = write_idmap(bank, args.write_idmap, idmap)
        sys.stderr.write('id map: %d ids remembered in %s\n' % (n, args.write_idmap))
    only = [c.strip().upper() for c in args.only.split(',') if c.strip()]
    errs = [e for e in rep.errors if not only or e['code'] in only]
    warns = [] if args.no_warn else [w for w in rep.warns if not only or w['code'] in only]

    if args.json:
        print(json.dumps({
            'bank': args.bank,
            'questions': rep.stats.get('questions', 0),
            'errors': len(errs), 'warnings': len(warns),
            'by_code': {c: sum(1 for e in errs if e['code'] == c) for c in ORDER},
            'warnings_by_code': {c: sum(1 for w in warns if w['code'] == c) for c in ORDER},
            'checked': {c: rep.stats.get('chk:' + c, 0) for c in ORDER},
            'items': errs, 'warning_items': warns,
        }, ensure_ascii=False, indent=2))
    else:
        name = os.path.basename(args.bank)
        nc = len(bank.get('cats') or []) if isinstance(bank, dict) else 0
        print('bank check: %s  (%d questions, %d categories)' % (name, rep.stats.get('questions', 0), nc))
        if only:
            print('  only: %s' % ', '.join(only))
        for code in ORDER:
            es = [e for e in errs if e['code'] == code]
            ws = [w for w in warns if w['code'] == code]
            n = rep.stats.get('chk:' + code, 0)
            tag = 'FAIL' if es else 'ok  '
            print('  %s  %-6s %-42s %d item(s) checked%s'
                  % (tag, code, CODES[code], n, (', %d warning(s)' % len(ws)) if ws else ''))
            for e in es[:args.max]:
                print('        %-9s %s' % (e['id'] or '-', e['msg']))
            if len(es) > args.max:
                print('        ... %d more (--max to show, --json for all)' % (len(es) - args.max))
            for g in group_warns(ws):
                ids = ', '.join(g['ids'][:6]) + (', …' if len(g['ids']) > 6 else '')
                print('        warn x%-3d %s  [%s]' % (len(g['ids']), g['msg'], ids))
        print('')
        if errs:
            print('BANK CHECK FAILED: %d error%s, %d warning%s'
                  % (len(errs), '' if len(errs) == 1 else 's', len(warns), '' if len(warns) == 1 else 's'))
        else:
            print('BANK CHECK PASSED: 0 errors, %d warning%s' % (len(warns), '' if len(warns) == 1 else 's'))

    fatal = any(e['code'] == 'STRUCT' and ('cannot read' in e['msg'] or 'not valid JSON' in e['msg'])
                for e in rep.errors)
    if fatal:
        return 2
    return 1 if (errs or (args.strict and warns)) else 0


if __name__ == '__main__':
    sys.exit(main())
