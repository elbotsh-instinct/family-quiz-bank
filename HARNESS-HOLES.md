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

## H2. A killed browser holds its debugging port long enough to poison the next test (found 2026-12-08, 9.71)

Symptom: inside a chunk of browser tests, one test dies with a cdp timeout and a Node stack from tests/cdp.js. It is
never an assertion, and the same test passes standalone seconds later. On 2026-12-08 it hit t460, t411, t74, t330 and
t350 in different chunks, each of them green when run alone (t330 in 12 s, t460 in 9.5 s).

Cause: wait_chrome_gone() in check.sh kills chrome and polls until it disappears, then slept 0.5 s. A browser that was
just killed can still be holding its debugging port for a moment, so the next test either binds the dying browser page
or times out on its first call. It is a harness race, not a defect in the game: nothing in the app is involved.

Fix: a 2 s settle after the kill (check.sh, wait_chrome_gone), committed on its own so it can be reverted in one step.
Proof it matters: the chunk that used to die (t460, t411, t330) was run twice after the settle and came back green both
times. Cost: about two minutes on a full run of 67 tests.
