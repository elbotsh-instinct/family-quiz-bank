#!/usr/bin/env python3
"""A class styled for one screen must not be applied by another.

Why this exists. A class name is global in this app. `.act` was written for the question screen's action bar
(11-base.css:649 - position sticky, z-index 5, padding, margin, a gradient) and the mini-games' side panel used the
same name to mark whose turn it was, so the panel became sticky and 6 px shorter on the side whose turn it was. It was
the third collision of that name: the lifeline button had already been patched locally against the same rule, and a
local patch is how it got to three. This check is the thing that fails next time instead of a fourth local patch.

How it decides, with no hand-written list except the table:
  * which classes a screen's CSS styles - from every selector in src/css that carries that screen's root. A file that
    draws a screen is derived from the root it writes, whether as markup (id="mini") or by creating the element
    (d.id = 'mini'); getting only the markup case is what once made this check report a clean zero for the mini shell.
  * which classes a file applies - from class="..." attributes, INCLUDING the quoted strings inside ${...} expressions,
    because a class applied conditionally is invisible to a plain attribute scan, and that blind spot is how .act
    survived three sightings.
  * what is declared - tests/class-ownership.txt: owned by a screen, shared by screens, or a KNOWN LEAK with the reason
    and what would close it. An undeclared class that reaches more than one screen is a red.

Known leaks are allowed and counted: the summary prints how many on every run, so a number that grows is seen rather
than remembered. Every way this script can fail to read the tree is itself a red, not an empty result.

Usage:  python3 tests/class-ownership.py [repo-root]
"""
import glob, os, re, sys

ROOTS = {'#mini': 'mini', '.q': 'question', '.ftc': 'question', '.board': 'board', '.over': 'result'}
CLS = re.compile(r'\.(-?[_a-zA-Z][\w-]*)')
ATTR = re.compile(r'class="([^"]*)"')
MARKERS = [(r'id="mini"|id\s*=\s*.mini.', 'mini'), (r'id="roadhost"', 'mini'), (r'class="board|fq-board', 'board'),
           (r'over res', 'result'), (r'q\.q2|data-view=.q.|ftc', 'question')]
KINDS = ('owned', 'shared', 'leak')

def die(msg):
    print('FAIL class ownership: ' + msg)
    sys.exit(1)

def selectors_of(text):
    """every selector in a css text, comments stripped, @media and @supports walked into"""
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    out, i, prelude = [], 0, ''
    while i < len(text):
        c = text[i]
        if c == '{':
            depth, j = 1, i + 1
            while j < len(text) and depth:
                if text[j] == '{': depth += 1
                elif text[j] == '}': depth -= 1
                j += 1
            sel = prelude.strip()
            if sel.startswith('@') and ':' in sel:
                out.extend(selectors_of(text[i + 1:j - 1]))
            elif sel and not sel.startswith(('@font-face', '@page', '@keyframes', '@-webkit-keyframes',
                                              '@-moz-keyframes', '@counter-style')):
                out.extend(s.strip() for s in sel.split(',') if s.strip())
            prelude, i = '', j
            continue
        if c == '}':
            prelude, i = '', i + 1
            continue
        prelude += c
        i += 1
    return out

def strip_js_comments(text):
    """remove comments before looking for a screen root or a class attribute: a comment that mentioned another
    screen's class name made a mini-only file look like it drew the question screen, and the file was then quietly
    not judged at all. That is the same kind of silence this whole check exists to break."""
    text = re.sub(r'/\*.*?\*/', ' ', text, flags=re.S)
    return re.sub(r'(?m)(^|[\s;{}()])//[^\n]*', r'\1', text)

def classes_in_attr(value):
    out = set()
    for m in re.finditer(r'\$\{([^}]*)\}', value):
        for q in re.finditer(r"'([^']*)'|\"([^\"]*)\"", m.group(1)):
            lit = q.group(1) if q.group(1) is not None else q.group(2)
            out |= {c for c in lit.split() if re.fullmatch(r'[-_a-zA-Z][\w-]*', c or '')}
    plain = re.sub(r'\$\{[^}]*\}', ' ', value)
    out |= {c for c in plain.split() if re.fullmatch(r'[-_a-zA-Z][\w-]*', c or '')}
    return out

def main():
    root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..'))
    css_files = sorted(glob.glob(os.path.join(root, 'src', 'css', '*.css')))
    js_files = sorted(glob.glob(os.path.join(root, 'src', 'js', '*.js')))
    table_path = os.path.join(root, 'tests', 'class-ownership.txt')
    if not css_files or not js_files:
        die('no css or no js under %s - the tree was not read at all' % root)
    if not os.path.exists(table_path):
        die('no tests/class-ownership.txt - the declarations are the point of this check')

    styled_by, selectors = {}, 0
    for path in css_files:
        for sel in selectors_of(open(path, encoding='utf-8').read()):
            selectors += 1
            roots = {ROOTS[k] for k in ROOTS if k in sel}
            if not roots:
                continue
            for c in CLS.findall(sel):
                styled_by.setdefault(c, set()).update(roots)
    if selectors == 0:
        die('0 selectors read from %d css files - the walk is broken, not the tree' % len(css_files))
    if not styled_by:
        die('%d selectors read and not one root-scoped class - the roots or the walk are wrong' % selectors)

    # A file is judged only where it draws exactly one screen. Most files here draw several (19-board-and-turns.js
    # draws the board, the result screen and parts of the question card), and attributing every class in such a file to
    # all of them turns this check into a list of 85 false accusations. That is a limit worth stating rather than
    # hiding: a collision inside a multi-screen file is not caught by this pass.
    applied_by, judged_files, skipped_files = {}, [], []
    for path in js_files:
        text = strip_js_comments(open(path, encoding='utf-8').read())
        screens = {name for pat, name in MARKERS if re.search(pat, text)}
        if len(screens) != 1:
            skipped_files.append(os.path.basename(path) + ('(draws ' + '+'.join(sorted(screens)) + ')' if screens else '(draws no screen)'))
            continue
        judged_files.append(os.path.basename(path))
        for m in ATTR.finditer(text):
            for c in classes_in_attr(m.group(1)):
                applied_by.setdefault(c, set()).update(screens)
    if not applied_by:
        die('no class attributes read from %d js files - the markup scan is broken' % len(js_files))
    # COVERAGE, printed on every run including a green one: a green that does not say what it looked at reads as a clean
    # sweep of the whole page, and the number that matters as much as the leak count is how many files nobody is
    # watching. A file that draws more than one screen cannot be judged by a file-level map, so it is named here.
    multi = [x for x in skipped_files if 'draws no screen' not in x]
    none = [x for x in skipped_files if 'draws no screen' in x]
    print('class ownership coverage: judged %d of %d js files (%s); skipped %d - %d draw more than one screen (%s), %d draw no screen'
          % (len(judged_files), len(js_files), ', '.join(judged_files) or 'none',
             len(skipped_files), len(multi), ', '.join(multi) or 'none', len(none)))

    decl = {}
    for raw in open(table_path, encoding='utf-8'):
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        head, _, reason = line.partition(';')
        parts = head.split()
        if len(parts) < 2 or not parts[0].startswith('.'):
            die('a line in the table is not ".class KIND [targets] ; reason": %r' % raw[:80])
        name, kind = parts[0][1:], parts[1]
        if kind not in KINDS:
            die('.%s is declared as %r, which is not one of %s' % (name, kind, ', '.join(KINDS)))
        if not reason.strip():
            die('.%s is declared with no reason - a list of names without reasons is a list nobody dares touch' % name)
        if kind in ('owned', 'shared') and len(parts) < 3:
            die('.%s is %s but names no screen' % (name, kind))
        decl[name] = (kind, ' '.join(parts[2:]).replace(',', ' '))

    bad, leaks = [], []
    for c, screens in sorted(applied_by.items()):
        styled = styled_by.get(c, set())
        entry = decl.get(c)
        if entry and entry[0] == 'leak':
            leaks.append(c)
            continue
        if entry and entry[0] == 'owned':
            owner = (entry[1].split() or [''])[0]
            outside = screens - {owner}
            if outside:
                bad.append('.%s is owned by %s and applied by %s' % (c, owner or '(nothing named)', ', '.join(sorted(outside))))
            continue
        if entry and entry[0] == 'shared':
            allowed = {w for w in re.split(r'[,\s]+', entry[1]) if w}
            outside = screens - allowed
            if outside:
                bad.append('.%s is declared shared by %s and applied by %s' % (c, ', '.join(sorted(allowed)), ', '.join(sorted(outside))))
            continue
        # undeclared and reaching a screen whose CSS does not style it at all: the gross case, and the only one a
        # file-level map can judge. A file usually draws more than one screen, so overlap means nothing here; no
        # overlap at all means the class is being used by a screen that has no rules for it.
        if styled and not (screens & styled):
            bad.append('.%s is not declared: styled for %s, applied only by %s' % (c, ', '.join(sorted(styled)), ', '.join(sorted(screens))))

    print('class ownership: %d selectors, %d root-scoped classes, %d declarations, %d known leak(s)'
          % (selectors, len(styled_by), len(decl), len(leaks)))
    if leaks:
        print('  known leaks (declared, allowed, counted every run): ' + ', '.join('.' + c for c in leaks))
    for b in bad:
        print('  ' + b)
    if bad:
        print('CLASS OWNERSHIP FAILED %d' % len(bad))
        sys.exit(1)
    print('CLASS OWNERSHIP PASSED')

if __name__ == '__main__':
    main()
