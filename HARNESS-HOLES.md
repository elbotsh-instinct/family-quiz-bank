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
