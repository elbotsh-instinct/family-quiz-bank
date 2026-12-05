#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate bank.json for the family quiz game.

A warning nobody counts is no check at all. That is the state this validator was in: it printed
"BANK CHECK PASSED: 0 errors, 2447 warnings" while 27 questions printed their own answer in the
stem, one of them backwards. Asking whether the pieces are right is not asking whether they are in
the right places, and asking whether two strings match is not asking whether they are the same word.
Both checks were right in principle and wrong in one comparison.

What the hint check cannot see: a paraphrase that uses none of the stem's words but still gives the
answer away. That is what the human read is for. A clean run here is not "the hints are fine".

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
        # Counted, not printed: one line of coverage says more than 2,445 identical warnings, and a
        # missing hint on a hard item is a wasted lifeline while on an easy one it is nothing.
        report.stats['nohint:' + it.tier] += 1
    if str(r.get('hint') or '').strip():
        report.stats['hinted:' + it.tier] += 1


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
            report.err('TYPE', qid, '%s: "ترتيب" question lists %d items, needs 3+ in ( )' % (where, len(items)),
                       {'question': short(q)})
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


# ---------------------------------------------------------------- the three rules
# Ported from the auditor's RULES.md and its reference implementation. The shared predicate is
# deliberately strict: no prefix matching, no substring matching, no edit distance. A validator that
# reports الظل inside الظلام trains people to ignore it, and that is how 2,445 lines became invisible.
_S_DIAC = re.compile('[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]')


def s_fold(s):
    """Fold for comparison only: harakat and tatweel out, letters unified, digits to ASCII."""
    s = _S_DIAC.sub('', str(s or ''))
    for a, b in (('أ', 'ا'), ('إ', 'ا'), ('آ', 'ا'), ('ٱ', 'ا'), ('ى', 'ي'), ('ة', 'ه'),
                 ('ؤ', 'و'), ('ئ', 'ء'), ('ی', 'ي'), ('ک', 'ك')):
        s = s.replace(a, b)
    s = re.sub('[\u0660-\u0669]', lambda m: str(ord(m.group()) - 0x0660), s)
    return re.sub(r'\s+', ' ', s).strip()


def _s_variants(w):
    out = {w}
    if w.startswith('ال'):
        out.add(w[2:])
    if len(w) > 1 and w[0] in 'وفبلك':
        out.add(w[1:])
        if w[1:].startswith('ال'):
            out.add(w[3:])
    return out


def same_word(x, y):
    """Equal after folding, optionally with one leading و/ف/ب/ل/ك and/or ال removed. Nothing fuzzier."""
    return bool(_s_variants(s_fold(x)) & _s_variants(s_fold(y)))


S_STOP = set('ما من في على عن هو هي هذا هذه ذلك الذي التي الى الي مع او اي كم هل اسم شيء الشيء '
             'كان كانت يكون فيه فيها منه منها به بها له لها ثم متى اين كيف لماذا ماذا كل بعض غير '
             'بين عند قد'.split())


def s_content_words(s):
    return [w for w in re.findall(r'[\w\u0600-\u06FF]+', s_fold(s)) if len(w) >= 3 and w not in S_STOP]


def s_members(text):
    """Split an items list on ' - ' with the spaces required, so -5 stays one member."""
    return [x.strip() for x in re.split(r'\s+[-–]\s+', text) if x.strip()]


def arrow_parts(text):
    return [x.strip() for x in re.split(r'[←→]|->|=>', text) if x.strip()]


def pick_items_group(q, answer_parts):
    """The parenthetical group whose member multiset is the answer's. A stem may carry a direction
    group first, e.g. '(من الأحمر): (الأحمر - الأخضر ...)', and that one is not the items."""
    want = Counter(s_fold(a) for a in answer_parts)
    for g in re.findall(r'[\(（]([^\)）]*)[\)）]', q):
        m = s_members(g)
        if m and Counter(s_fold(x) for x in m) == want:
            return m
    return None


def seq_equal(a, b):
    return len(a) == len(b) and all(same_word(x, y) for x, y in zip(a, b))


def check_order_seq(it, report):
    """Rule 1: the items must not be printed in the answer's order, nor in its reverse.
    A bracket in reverse is exactly as free as a bracket in order."""
    r = it.raw
    qid, kind = it.qid, it.kind
    if kind not in ('ord', 'scramble'):
        return
    q = str(r.get('q') or ' '.join(str(x) for x in (r.get('clues') or [])))
    a = str(r.get('a') or '')
    where = '%s / %s' % (it.cat, TIER_AR[it.tier])
    report.stats['chk:ORDER'] += 1
    if kind == 'ord':
        parts = arrow_parts(a)
        if len(parts) < 3:
            return
        items = pick_items_group(q, parts)
        if items is None:
            return  # the existing TYPE check owns a bracket that is not the answer's members
        if seq_equal(items, parts):
            report.err('ORDER', qid, '%s: the items are listed in the answer\'s order, so the stem '
                       'prints the answer' % where)
        elif seq_equal(items, list(reversed(parts))):
            report.err('ORDER', qid, '%s: the items are listed in the reverse of the answer\'s order, '
                       'so the stem prints the answer backwards' % where)
        return
    m = re.search(r'[:：]\s*([^()（）]*)$', q)
    if not m:
        return
    given = [c for c in s_fold(m.group(1)) if '\u0621' <= c <= '\u064A' or c == 'ه']
    ans = [c for c in s_fold(a) if '\u0621' <= c <= '\u064A' or c == 'ه']
    if ans[:2] == ['ا', 'ل'] and len(given) == len(ans) - 2:
        ans = ans[2:]
    if len(given) != len(ans):
        return  # the multiset/size check owns this
    if given == ans:
        report.err('ORDER', qid, '%s: the letters are printed in the answer\'s order' % where)
    elif given == list(reversed(ans)):
        report.err('ORDER', qid, '%s: the letters are printed in the reverse of the answer\'s order' % where)


def check_length_tell(it, report):
    """Rule 2: a choice visibly much longer or shorter than the others gives the answer away.
    Length is counted after folding but with the spaces kept, because that is what the player sees."""
    r = it.raw
    qid, kind = it.qid, it.kind
    ch = r.get('ch')
    a = str(r.get('a') or '')
    if kind in ('tf', 'who') or not isinstance(ch, list) or len(ch) < 3 or not a:
        return
    report.stats['chk:LENGTH'] += 1
    where = '%s / %s' % (it.cat, TIER_AR[it.tier])
    others = [s_fold(o) for o in ch if not same_word(o, a)]
    if not others:
        return
    n = len(s_fold(a))
    mx, mn = max(len(o) for o in others), min(len(o) for o in others)
    if n - mx >= 5 and n * 10 >= mx * 16:
        report.err('LENGTH', qid, '%s: the answer is %d characters longer than every choice and %.1f '
                   'times the longest (answer %r %d chars, longest %d chars)'
                   % (where, n - mx, n / mx, s_fold(a), n, mx))
    elif mn - n >= 5 and mn * 10 >= n * 16:
        report.err('LENGTH', qid, '%s: the answer is %d characters shorter than every choice and the '
                   'shortest is %.1f times it (answer %r %d chars, shortest %d chars)'
                   % (where, mn - n, mn / n, s_fold(a), n, mn))


def check_restate(it, report):
    """Rule 3: a hint that only says the stem again adds nothing. The existing check covers a hint
    that contains the answer; this is the other half."""
    r = it.raw
    qid = it.qid
    hint = str(r.get('hint') or '')
    if not hint.strip():
        return
    stem = str(r.get('q') or ' '.join(str(x) for x in (r.get('clues') or [])))
    report.stats['chk:RESTATE'] += 1
    hw = s_content_words(hint)
    if len(hw) < 2:
        return
    sw = s_content_words(stem)
    hit = [w for w in hw if any(same_word(w, x) for x in sw)]
    if len(hit) >= 2 and len(hit) >= 0.8 * len(hw):
        report.err('RESTATE', qid, '%s / %s: the hint only repeats the question (hint %r, shared words: %s)'
                   % (it.cat, TIER_AR[it.tier], hint, ', '.join(hit)))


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
    # A word list is not a truncated sentence. Two narrow stand-downs for the dangling-connector
    # rule only (brackets, quotes, ellipses and bare articles are still checked):
    #   1. a choice that is one word cannot be a cut-off sentence, even if it is a connector;
    #   2. a stem that ends on one of the choices is quoting the option list, not dangling.
    choice_tokens = set()
    for c in (r.get('ch') or []):
        if isinstance(c, str) and c.strip():
            choice_tokens.add(fold(c).strip())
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
        word_choice = label.startswith('choice') and len(fold(t).split()) == 1
        if (lastw in CONNECTORS and kind != 'scramble' and not ends_ell
                and not word_choice and fold(lastw) not in choice_tokens):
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
            report.err('CAT', '', 'category "%s" is not a name the game knows (CAL() returns -1), so none of its %d questions is ever dealt'
                       % (name, counts.get(name, 0)))
            continue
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
        check_order_seq(it, rep)
        check_length_tell(it, rep)
        check_restate(it, rep)
        check_truncation(it, rep)
        check_pictures(it, rep, index, img_dir)
    check_dups(items, rep)
    check_categories(bank, items, cats, who, rep, have_src)

    rep.stats['questions'] = len(items)
    # Hint coverage is counted here, once, and printed as one line: a missing hint is a warning that
    # must never be an error (emptying restating hints was an ordered decision), but 2,445 identical
    # lines buried the report. The split by tier is the part that means something.
    for t in TIERS:
        tier_items = [it for it in items if it.tier == t]
        rep.stats['cov:' + t + ':total'] = len(tier_items)
        rep.stats['cov:' + t + ':hinted'] = sum(1 for it in tier_items if str(it.raw.get('hint') or '').strip())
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
    'TRUNC': 'truncated text or choice',
    'ORDER': 'the stem prints the answer in order, or in reverse',
    'LENGTH': 'the answer length gives it away',
    'RESTATE': 'the hint only repeats the question',
}
ORDER = ['STRUCT', 'FIELD', 'DUP', 'ANSWER', 'TYPE', 'HINT', 'ORDER', 'LENGTH', 'RESTATE',
         'CAT', 'PIC', 'TRUNC']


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
    ap.add_argument('--hint-floor', type=float, default=0.20,
                    help='fail if hint coverage on hard items is below this fraction (default 0.20)')
    args = ap.parse_args(argv)

    rep, cats, bank = validate(args.bank, args.img_dir, args.game)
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
        tot = rep.stats.get('questions', 0)
        cov = []
        for t in TIERS:
            n, h = rep.stats.get('cov:' + t + ':total', 0), rep.stats.get('cov:' + t + ':hinted', 0)
            cov.append('%s %d of %d (%d%%)' % (TIER_AR[t], h, n, round(100.0 * h / n) if n else 0))
        hinted = sum(rep.stats.get('cov:' + t + ':hinted', 0) for t in TIERS)
        print('  hint coverage: %d of %d items (%d%%); %s'
              % (hinted, tot, round(100.0 * hinted / tot) if tot else 0, '; '.join(cov)))
        hh, ht = rep.stats.get('cov:hard:hinted', 0), rep.stats.get('cov:hard:total', 0)
        hcov = (hh / ht) if ht else 1.0
        if hcov < args.hint_floor:
            print('  hint floor: hard coverage %d%% is below the floor of %d%% (--hint-floor)'
                  % (round(100 * hcov), round(100 * args.hint_floor)))
        print('')
        if errs:
            print('BANK CHECK FAILED: %d error%s, %d warning%s'
                  % (len(errs), '' if len(errs) == 1 else 's', len(warns), '' if len(warns) == 1 else 's'))
        else:
            print('BANK CHECK PASSED: 0 errors, %d warning%s' % (len(warns), '' if len(warns) == 1 else 's'))

    hh, ht = rep.stats.get('cov:hard:hinted', 0), rep.stats.get('cov:hard:total', 0)
    below_floor = bool(ht) and (hh / ht) < args.hint_floor
    fatal = any(e['code'] == 'STRUCT' and ('cannot read' in e['msg'] or 'not valid JSON' in e['msg'])
                for e in rep.errors)
    if fatal:
        return 2
    return 1 if (errs or (args.strict and warns) or below_floor) else 0


if __name__ == '__main__':
    sys.exit(main())
