#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Self-test for bank_validate.py: every rule has to fire on a bank that breaks it.

    python3 bank_validate_selftest.py

Builds a small correct bank in a temp folder (one category per question type), checks that the
validator finds nothing wrong with it, then breaks one thing at a time and checks that the
expected check reports the expected question id. Prints PASS/FAIL per case, exits 1 on any FAIL.
"""
import json
import os
import shutil
import sys
import tempfile

import bank_validate as V

TIERS = ('easy', 'medium', 'hard')
CATS = ['دين', 'صح أم خطأ', 'الدخيل', 'ترتيب', 'رتب الحروف', 'أكمل المثل', 'إيموجي', 'من أنا']
WHO = CATS.index('من أنا')


WORDS = [('بحر', 'ب ح ر'), ('نهر', 'ن ه ر'), ('جبل', 'ج ب ل'), ('قمر', 'ق م ر'), ('شمس', 'ش م س'),
         ('باب', 'ب ا ب'), ('كتاب', 'ك ت ا ب'), ('قلم', 'ق ل م'), ('بنت', 'ب ن ت'), ('ولد', 'و ل د'),
         ('سوق', 'س و ق'), ('ليل', 'ل ي ل'), ('صبح', 'ص ب ح'), ('حصان', 'ح ص ا ن'), ('جمل', 'ج م ل'),
         ('نار', 'ن ا ر'), ('بقر', 'ب ق ر'), ('تمر', 'ت م ر')]
EMO = ['🐘', '🦁', '🐫', '🌙', '☀️', '🚗', '✈️', '🚢', '🏠', '🌳', '🔑', '📚', '⚽', '🎈', '🍎', '🐟', '🦷', '🪥']


def plain(n):
    return {'q': 'سؤال رقم %s في الدين؟' % n, 'ch': ['جواب١', 'جواب٢', 'جواب٣', 'جواب٤'],
            'a': 'جواب١', 'hint': 'تلميح %s' % n, 'id': 'c01-%04d' % n}


def tf(n):
    return {'q': 'صح أم خطأ؟ العبارة رقم %s صحيحة.' % n, 'ch': ['صح', 'خطأ'], 'a': 'صح',
            'hint': '', 'id': 'c02-%04d' % n}


def odd(n):
    words = ['كلمة%da' % n, 'كلمة%db' % n, 'كلمة%dc' % n, 'كلمة%dd' % n]
    return {'q': 'ما الدخيل بين هذه الكلمات؟ %s' % '، '.join(words), 'ch': words, 'a': words[3],
            'hint': '', 'why': 'لأنها مختلفة', 'id': 'c03-%04d' % n}


def order(n):
    items = ['عنصر%da' % n, 'عنصر%db' % n, 'عنصر%dc' % n, 'عنصر%dd' % n]
    ans = ' ← '.join(items)
    return {'q': 'رتب من الأقدم: (%s) (اختر الترتيب الصحيح)' % ' - '.join(items),
            'ch': [ans, ' ← '.join(reversed(items)), ' ← '.join(items[1:] + items[:1]),
                   ' ← '.join(items[2:] + items[:2])],
            'a': ans, 'hint': '', 'id': 'c04-%04d' % n}


def scramble(n):
    w, letters = WORDS[n % len(WORDS)]
    others = [x[0] for x in WORDS if x[0] != w][:3]
    return {'q': 'رتب الحروف رقم %s لتكوّن كلمة (شيء): %s' % (n, letters), 'ch': [w] + others,
            'a': w, 'hint': 'عدد الحروف: %d' % len(letters.split()), 'id': 'c05-%04d' % n}


def fill(n):
    return {'q': 'أكمل العبارة رقم %s: العلم في الصغر كـ...' % n,
            'ch': ['النقش على الحجر', 'الرسم على الرمل', 'البناء في الهواء', 'الكتابة على الماء'],
            'a': 'النقش على الحجر', 'hint': 'تلميح %s' % n, 'id': 'c06-%04d' % n}


def emoji(n):
    return {'q': 'ما الذي تعبر عنه هذه الإيموجي رقم %s؟ %s' % (n, EMO[n % len(EMO)]),
            'ch': ['الأسد', 'الفيل', 'الحمار', 'الجمل'], 'a': 'الفيل',
            'hint': 'الفئة: حيوان %s' % n, 'id': 'c07-%04d' % n}


def who(n):
    return {'clues': ['أعيش في الماء رقم %s.' % n, 'أتنفس بالخياشيم رقم %s.' % n,
                      'يصطادني الصيادون رقم %s.' % n],
            'a': 'السمكة', 'ch': [], 'hint': '', 'id': 'c08-%04d' % n}


MAKE = [plain, tf, odd, order, scramble, fill, emoji, who]


def clean_bank(per_tier=6):
    """A small correct bank: every question type, 6 per tier (what the game needs for 3 rows)."""
    cats = []
    for i, name in enumerate(CATS):
        c = {'name': name}
        for ti, tier in enumerate(TIERS):
            c[tier] = [MAKE[i](ti * 100 + k + 1) for k in range(per_tier)]
        cats.append(c)
    return {'version': 'v-test', 'cats': cats}


GAME_JS = "const CATS = [%s],\n  WHO = %d,\n  NRMAX = 7;\n" % (', '.join("'%s'" % c for c in CATS), WHO)


def item(bank, cat, tier, pos):
    return [c for c in bank['cats'] if c['name'] == cat][0][tier][pos]


def run(bank, files=None, game_missing=False, game_js=None):
    """Validate a bank object in a temp folder. files: {relative path: text}.
    game_missing: pretend the app source is not there, so the built-in category copy is used.
    game_js: a different app source (for a fixture category list)."""
    d = tempfile.mkdtemp()
    try:
        os.makedirs(os.path.join(d, 'img'), exist_ok=True)
        with open(os.path.join(d, 'game.js'), 'w', encoding='utf-8') as f:
            f.write(game_js or GAME_JS)
        with open(os.path.join(d, 'bank.json'), 'w', encoding='utf-8') as f:
            json.dump(bank, f, ensure_ascii=False)
        for name, text in (files or {}).items():
            p = os.path.join(d, name)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'w', encoding='utf-8') as f:
                f.write(text)
        rep, cats, b = V.validate(os.path.join(d, 'bank.json'), os.path.join(d, 'img'),
                                  os.path.join(d, 'nope.js') if game_missing else os.path.join(d, 'game.js'))
        return rep
    finally:
        shutil.rmtree(d, ignore_errors=True)


def has(rep, code, qid, level='error'):
    pool = rep.errors if level == 'error' else rep.warns
    return any(e['code'] == code and (qid is None or e['id'] == qid) for e in pool)


def mentions(rep, text, level='warn'):
    pool = rep.errors if level == 'error' else rep.warns
    return any(text in e['msg'] for e in pool)


CASES = []


def case(name, code, qid=None, files=None, level='error', negate=False, game_missing=False):
    def deco(fn):
        CASES.append((name, code, qid, fn, files, level, negate, game_missing))
        return fn
    return deco


@case('empty question text', 'FIELD', 'c01-0001')
def _(b):
    item(b, 'دين', 'easy', 0)['q'] = '   '


@case('empty answer', 'FIELD', 'c01-0002')
def _(b):
    item(b, 'دين', 'easy', 1)['a'] = ''


@case('empty choice', 'FIELD', 'c01-0003')
def _(b):
    item(b, 'دين', 'easy', 2)['ch'][1] = ' '


@case('no choices', 'FIELD', 'c01-0004')
def _(b):
    item(b, 'دين', 'easy', 3)['ch'] = []


@case('"من أنا" with two clues', 'FIELD', 'c08-0001')
def _(b):
    item(b, 'من أنا', 'easy', 0)['clues'] = ['أعيش في الماء.', 'أتنفس بالخياشيم.', '']


@case('duplicate question text', 'DUP', 'c01-0002')
def _(b):
    item(b, 'دين', 'easy', 1)['q'] = item(b, 'دين', 'easy', 0)['q']


@case('duplicate question across categories', 'DUP', 'c02-0001')
def _(b):
    item(b, 'صح أم خطأ', 'easy', 0)['q'] = item(b, 'دين', 'easy', 0)['q']


@case('duplicate id', 'DUP', 'c01-0001')
def _(b):
    item(b, 'دين', 'easy', 1)['id'] = item(b, 'دين', 'easy', 0)['id']


@case('answer not one of the choices', 'ANSWER', 'c01-0001')
def _(b):
    item(b, 'دين', 'easy', 0)['a'] = 'جواب٩'


@case('answer differs only by hamza/ة', 'ANSWER', 'c01-0001')
def _(b):
    q = item(b, 'دين', 'easy', 0)
    q['ch'] = ['أحمد', 'محمود', 'خالد', 'سعيد']
    q['a'] = 'احمد'


@case('two choices read the same', 'ANSWER', 'c01-0001')
def _(b):
    item(b, 'دين', 'easy', 0)['ch'][2] = 'جواب١'


@case('true/false answer is not صح/غلط', 'TYPE', 'c02-0001')
def _(b):
    item(b, 'صح أم خطأ', 'easy', 0)['a'] = 'القاهرة'


@case('odd word is not in the listed words', 'TYPE', 'c03-0001')
def _(b):
    item(b, 'الدخيل', 'easy', 0)['a'] = 'كلمة١٠٠b'


@case('odd choices are not the listed words', 'TYPE', 'c03-0002')
def _(b):
    item(b, 'الدخيل', 'easy', 1)['ch'] = ['كلمة١', 'كلمة٢', 'كلمة٣', 'كلمة٤']


@case('order answer is not the question items', 'TYPE', 'c04-0001')
def _(b):
    q = item(b, 'ترتيب', 'easy', 0)
    q['a'] = ' ← '.join(['عنصر١a', 'عنصر١b', 'عنصر١c', 'عنصر٩z'])
    q['ch'][0] = q['a']


@case('order question lists only two items', 'TYPE', 'c04-0002')
def _(b):
    item(b, 'ترتيب', 'easy', 1)['q'] = 'رتب: (عنصر١ - عنصر٢) (اختر الترتيب الصحيح)'


@case('scramble letters do not match the answer', 'TYPE', 'c05-0001')
def _(b):
    item(b, 'رتب الحروف', 'easy', 0)['q'] = 'رتب الحروف لتكوّن كلمة (دولة): ب ح ر ن'


@case('scramble hint letter count is wrong', 'TYPE', 'c05-0002')
def _(b):
    item(b, 'رتب الحروف', 'easy', 1)['hint'] = 'عدد الحروف: 5'


@case('"أكمل" question has no gap', 'TYPE', 'c06-0001')
def _(b):
    item(b, 'أكمل المثل', 'easy', 0)['q'] = 'أكمل المثل: العلم في الصغر'


@case('"إيموجي" question has no emoji', 'TYPE', 'c07-0001')
def _(b):
    item(b, 'إيموجي', 'easy', 0)['q'] = 'ما الذي تعبر عنه هذه الصورة؟'


@case('hint contains the answer word for word', 'HINT', 'c01-0001')
def _(b):
    item(b, 'دين', 'easy', 0)['hint'] = 'الإجابة هي جواب١ بلا شك'


@case('hint contains the answer with a prefix', 'HINT', 'c01-0002')
def _(b):
    q = item(b, 'دين', 'easy', 1)
    q['ch'] = ['المشط', 'الكلب', 'القط', 'الحصان']
    q['a'] = 'المشط'
    q['hint'] = 'شيء يشبه بالمشط'


@case('clue contains the answer', 'HINT', 'c08-0001')
def _(b):
    item(b, 'من أنا', 'easy', 0)['clues'][1] = 'أنا السمكة التي تصطادها الشباك.'


@case('category with no questions', 'CAT', None)
def _(b):
    b['cats'][0]['easy'] = []
    b['cats'][0]['medium'] = []
    b['cats'][0]['hard'] = []


@case('tier too small to fill 3 rows', 'CAT', None)
def _(b):
    b['cats'][0]['easy'] = b['cats'][0]['easy'][:4]


@case('picture id missing from the index', 'PIC', 'c01-0001',
      files={'img/index.json': json.dumps({'fl/eg': 'fl/eg.svg'}), 'img/fl/eg.svg': '<svg/>'})
def _(b):
    item(b, 'دين', 'easy', 0)['imgs'] = ['fl/eg', 'fl/zz']


@case('picture file missing on disk', 'PIC', 'c01-0002',
      files={'img/index.json': json.dumps({'fl/eg': 'fl/eg.svg', 'fl/xx': 'fl/xx.svg'}),
             'img/fl/eg.svg': '<svg/>'})
def _(b):
    item(b, 'دين', 'easy', 1)['imgs'] = ['fl/xx']


@case('picture descriptions count differs', 'PIC', 'c01-0003',
      files={'img/index.json': json.dumps({'fl/eg': 'fl/eg.svg'}), 'img/fl/eg.svg': '<svg/>'})
def _(b):
    item(b, 'دين', 'easy', 2)['imgs'] = ['fl/eg']
    item(b, 'دين', 'easy', 2)['ialt'] = ['علم مصر', 'وصف زائد']


@case('question with an unbalanced bracket', 'TRUNC', 'c01-0001')
def _(b):
    item(b, 'دين', 'easy', 0)['q'] = 'سؤال رقم ١ في الدين (ناقص'


@case('question ends on a comma', 'TRUNC', 'c01-0002')
def _(b):
    item(b, 'دين', 'easy', 1)['q'] = 'سؤال رقم ٢ في الدين،'


@case('question cut off after a connector', 'TRUNC', 'c01-0003')
def _(b):
    item(b, 'دين', 'easy', 2)['q'] = 'سؤال رقم ٣ في الدين عن'


@case('choice cut off with an ellipsis', 'TRUNC', 'c01-0004')
def _(b):
    item(b, 'دين', 'easy', 3)['ch'][1] = 'جواب...'


@case('ellipsis in a category that is not a gap', 'TRUNC', 'c01-0005')
def _(b):
    item(b, 'دين', 'easy', 4)['q'] = 'سؤال رقم ٥ في الدين عن...'


@case('question text is a stub', 'TRUNC', 'c01-0006', level='warn')
def _(b):
    item(b, 'دين', 'easy', 5)['q'] = 'ما هو؟'


@case('a stem that lists its own options ends on a preposition', 'TRUNC', 'c03-0001', negate=True)
def _(b):
    it = item(b, 'الدخيل', 'easy', 0)
    it['q'] = 'ما الدخيل بين هذه الكلمات؟ لن، على، إلى، في'
    it['ch'] = ['لن', 'على', 'إلى', 'في']
    it['a'] = 'لن'


@case('a one-word choice that is itself a preposition', 'TRUNC', 'c03-0002', negate=True)
def _(b):
    it = item(b, 'الدخيل', 'easy', 1)
    it['ch'] = ['على', 'بيت', 'باب', 'قلم']
    it['a'] = 'بيت'


@case('a stem cut off on a preposition', 'TRUNC', 'c03-0003')
def _(b):
    it = item(b, 'الدخيل', 'easy', 2)
    it['q'] = 'ما هو الشيء الذي يستخدم في'
    it['ch'] = ['المدرسة', 'البيت', 'السوق', 'الحديقة']
    it['a'] = 'البيت'


@case('a choice of single letters ends on و (a root, not a cut sentence)', 'TRUNC', 'c03-0004', negate=True)
def _(b):
    it = item(b, 'الدخيل', 'easy', 3)
    it['ch'] = ['ش ف و', 'ش ف ي', 'ش ي ف', 'س ش ف']
    it['a'] = 'ش ف ي'


@case('a choice cut off at a conjunction', 'TRUNC', 'c03-0005')
def _(b):
    it = item(b, 'الدخيل', 'easy', 4)
    it['ch'] = ['ذهب الولد إلى المدرسة و', 'البيت', 'السوق', 'الحديقة']
    it['a'] = 'البيت'


def main():
    fails = 0
    base = clean_bank()
    rep = run(base)
    if rep.errors:
        fails += 1
        print('FAIL  the correct bank is reported as broken: %d error(s)' % len(rep.errors))
        for e in rep.errors[:10]:
            print('        %-9s %s' % (e['id'], e['msg']))
    else:
        print('PASS  the correct bank passes (%d questions)' % rep.stats['questions'])
    for name, code, qid, fn, files, level, negate, game_missing in CASES:
        bank = json.loads(json.dumps(base))
        fn(bank)
        rep = run(bank, files, game_missing)
        ok = has(rep, code, qid, level)
        if negate:
            ok = not ok
        print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> %s %s' % (name, code, qid or ''))
        if not ok:
            fails += 1
            got = sorted({(e['code'], e['id']) for e in (rep.errors if level == 'error' else rep.warns)})
            print('        expected %s %s (%s)%s, got %s'
                  % (code, qid or '(any)', level, ' NOT to be reported' if negate else '', got[:8] or 'nothing'))
    # no app source next to the script: the category names come from the built-in copy, and no category may be
    # reported as missing because of a spelling that only exists in the import alias table
    rep = run(clean_bank(), game_missing=True)
    ok = (not rep.errors) and not mentions(rep, 'game category')
    print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> CAT' % 'no app source: no false dead-category warning')
    if not ok:
        fails += 1
        for e in rep.errors[:5]:
            print('        error %-9s %s' % (e['id'], e['msg']))
        for w in [w for w in rep.warns if 'game category' in w['msg']][:5]:
            print('        warn  %s' % w['msg'])

    # the exact bug this guards against: كورة قدم is the app's category, كرة قدم is only an import spelling
    fb = json.loads(json.dumps(base))
    fb['cats'][0]['name'] = 'كورة قدم'
    rep = run(fb, game_missing=True)
    bad = [w['msg'] for w in rep.warns
           if 'has no questions' in w['msg'] and ('كرة قدم' in w['msg'] or 'كورة قدم' in w['msg'])]
    bad += [e['msg'] for e in rep.errors if 'is not a name the game knows' in e['msg']]
    ok = not bad
    print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> CAT' % 'football category is not called dead (no source)')
    if not ok:
        fails += 1
        for m in bad[:3]:
            print('        %s' % m)

    # a category name the built-in copy does not know is a warning that names it, not an error. DEFAULT_CATS is
    # a cross-repo copy of the app's category list and it drifts: the app deals فلك, طب, لغة عربية and لغة
    # إنجليزية today and none of the four is in that copy. The three CAT cases above (no questions, tier too
    # small, two names on one game category) are the errors that still have to fire.
    ub = json.loads(json.dumps(base))
    ub['cats'][0]['name'] = 'فلك'
    rep = run(ub)
    cat_err = [e['msg'] for e in rep.errors if e['code'] == 'CAT']
    named = [w['msg'] for w in rep.warns
             if w['code'] == 'CAT' and 'فلك' in w['msg'] and 'out of date' in w['msg']]
    ok = (not cat_err) and len(named) == 1
    print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> CAT' % 'unknown name: one warning naming it, no error')
    if not ok:
        fails += 1
        print('        CAT errors: %s' % (cat_err[:2] or 'none'))
        print('        warnings naming it: %s' % (named[:2] or 'none'))

    # a bank category the app only knows through its import alias map must be accepted, not called dead
    gj = "const CATS = ['كورة قدم'],\n  WHO = 0,\n  NRMAX = 7;\n"
    for spelling in ('كورة قدم', 'كرة قدم', 'كوره قدم', 'كرة القدم'):
        fb = {'version': 'v-test', 'cats': [{'name': spelling,
              'easy': [plain(i + 1) for i in range(6)],
              'medium': [plain(101 + i) for i in range(6)],
              'hard': [plain(201 + i) for i in range(6)]}]}
        rep = run(fb, game_js=gj)
        bad = [e['msg'] for e in rep.errors if e['code'] == 'CAT']
        ok = not bad
        print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> CAT' % ('alias spelling "%s" is accepted' % spelling))
        if not ok:
            fails += 1
            for m in bad[:2]:
                print('        %s' % m)

    # A ترتيب question may carry its items in the stem (the old shape, which every fixture above uses) or
    # leave them out and let the four choices spell them (the shape every ترتيب row took in bank v621).
    # Both have to be accepted, and the second one has to be able to fail: a choice that is not a
    # permutation of the others is a broken row, not a new style.
    tb = clean_bank()
    row = [r for r in tb['cats'][3]['easy']][0]          # CATS[3] is ترتيب
    row['q'] = 'رتب من الأقدم'
    rep = run(tb)
    bad = [e['msg'] for e in rep.errors if e['code'] == 'TYPE']
    ok = not bad
    print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> TYPE' % 'ترتيب with no item list in the stem is accepted')
    if not ok:
        fails += 1
        for m in bad[:2]:
            print('        %s' % m)

    tb = clean_bank()
    row = [r for r in tb['cats'][3]['easy']][0]
    row['q'] = 'رتب من الأقدم'
    row['ch'][1] = row['ch'][1].replace(row['ch'][1].split(' ← ')[-1], 'عنصر آخر')
    rep = run(tb)
    ok = any(e['code'] == 'TYPE' and 'permutations' in e['msg'] for e in rep.errors)
    print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> TYPE' % 'ترتيب whose choices are not permutations reds')
    if not ok:
        fails += 1
        print('        got %s' % ([e['msg'][:60] for e in rep.errors if e['code'] == 'TYPE'][:2] or 'nothing'))

    # a broken file has to be reported, not crash
    d = tempfile.mkdtemp()
    try:
        with open(os.path.join(d, 'bank.json'), 'w', encoding='utf-8') as f:
            f.write('{"cats": [')
        rep, _, _ = V.validate(os.path.join(d, 'bank.json'), os.path.join(d, 'img'), 'nope.js')
        ok = has(rep, 'STRUCT', None)
        print(('PASS  ' if ok else 'FAIL  ') + '%-46s -> STRUCT' % 'invalid JSON is reported, not a crash')
        fails += 0 if ok else 1
    finally:
        shutil.rmtree(d, ignore_errors=True)
    print('')
    print('SELFTEST %s: %d case(s) failed' % ('FAILED' if fails else 'PASSED', fails))
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
