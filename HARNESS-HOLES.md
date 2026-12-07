# Harness holes, named and dated

Named so they do not get lost. This file is untracked on purpose until after the 9.63 cut: any edit to a tracked file
moves the gate stamp, and the gate is running.

## H1. The gate stamp ignores staged-but-uncommitted changes (found 2026-12-07, by the parent's cache question)

gate.sh line 41: `STAMP="$(git rev-parse HEAD)-$(git diff | sha1sum)-$(sha1sum "$BANK")"`.

`git diff` shows unstaged changes only. Stage an edit without committing it and HEAD does not move and the diff is
empty, so the stamp does not move and a cached green survives a changed tree. That is the same shape as the stale log
line that cost an hour on 2026-12-07: a pass that is evidence about a different tree.

Fix, one line: `git diff HEAD` instead of `git diff`. It moves the stamp once, so it lands after the cut.

Why deferring is safe today: the tree is clean, every change is committed, and the gate stamp on disk
(ca3d6ea-<empty diff>-<bank>) matches the tree it is running against.

## H2. Six tests carry the developer's own page path instead of taking it from the caller (found 2026-12-07, by the clean-machine gate)

`tests/t564.js` line 45:

    const b=await launch(w,h,'/tmp/w/repo/dist/index.html',true);

check.sh passes the built page as `argv[2]`, and every other layout test uses `process.argv[2]`. t564 ignores it, so
on any box where the repo is not at `/tmp/w/repo` the test drives a page that never loaded: it dies in 4 s with
`ReferenceError: normCfg is not defined` and `CRASH at 390x844`, on a tree whose page is fine. Reproduced twice,
standalone and in gate group 40.

Five more tests carry the same path as a default: t565, t566, t567, t568, t569, each as
`process.env.FQ_PAGE||'/tmp/w/repo/dist/index.html'`. They work on a fresh box only if FQ_PAGE is set.

Fix: every test takes the page from `process.argv[2]` (or `FQ_PAGE` for the ones that want an override), and no test
carries a path of its own. `grep -rn "/tmp/w/repo" tests/` must come back empty.

Workaround used for the 9.63 gate (environment only, stamp unchanged): `/tmp/w/repo` was symlinked to the extracted
tree, so the hardcoded path resolves to the same `dist/index.html` the rest of the gate drives. With the symlink,
t564 passes (22 assertions, HEADER OVERLAP ALL PASSED).

## H3. gate.sh exports FQ_SKIP_PREP=1 and check.sh never reads it (found 2026-12-07, in the clean-machine gate)

gate.sh's run_group does `FQ_SKIP_PREP=1 FQ_ONLY="$ids" timeout ... bash ./check.sh`. check.sh has no reference to
FQ_SKIP_PREP, so every group runs the whole prepare block again: page drift, two builds, the bank validator, the
static checks, the release build. Measured at about 5 s a group, which is 63 x 5 s of the gate spent rebuilding the
same page 63 times, and on a box where one command gets 120 s it is the margin that decides whether a group fits.

Fix: honour the variable in check.sh (skip 0a1 through 1 and 0c when it is set, since prep already proved them for
this stamp), or stop exporting it so nobody believes it works.

## H4. The gate log never carries t548's known-fail line on a passing run (found 2026-12-07)

t548 prints, on every run, `5 sizes pass, 1 known fail: 820x1180` plus the KNOWN FAIL line with its numbers. check.sh
captures the test's whole output in a variable and echoes it only in the failing branch:

    if want t548; then o=$(run t548 180); echo "$o" | grep -q "LAYOUT ALL PASSED" && ok "..." || { bad "..."; echo "$o"|grep FAIL|head -12; }; fi

So on a pass the line is produced and thrown away, and group37.txt reads clean. That is the shape the parent ruled
out on 2026-12-07: a gate that reads green while the parked failure is nowhere in the log. The 9.63 gate passed 63
of 63 with the line missing from the log, and the verdict was accepted on the test's own standalone output instead.

Fix: in the passing branch, also `echo "$o" | grep -i "known fail"`. One line, no behaviour change.
