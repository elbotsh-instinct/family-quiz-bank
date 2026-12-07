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

## H5. With no .git the gate stamp is identical between trees, and it served 63 cached greens for the wrong tree (found 2026-12-07)

gate.sh builds its stamp as `$(git rev-parse HEAD || echo nogit)-$(git diff | sha1sum)-$(sha1sum "$BANK")`. In a tree
unpacked from a tarball there is no .git, so the stamp is `nogit` + sha1 of an empty diff + the bank sha, and it is
**character-identical for any two trees that carry the same bank**, whatever their code. On the f3c9dbd tarball the
first launch printed `PREP cached` and `G1 cached` and reached `GATE: PASSED` in six seconds with all 63 groups
cached from the 809af5c tree: a verdict about the wrong tree, which is exactly what cost an hour this morning.

Fix: when `git rev-parse HEAD` fails, derive the tree identity from the files - sha256 of the sorted per-file sha256
list, which is what pack_artifact.py already writes as ARTIFACT-SHA256.txt - and use that in the stamp.

Until then, on a nogit tree: run the gate with a fresh `FQ_GATE_OUT` directory, and treat the tarball sha256 plus the
built page sha256 as the tree identity. Never trust a cache hit on a nogit stamp.
