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

## H3. The chip falls back to its waiting face for one frame at the picture's arrival (found 2026-12-08, 9.74, by the playtester)

The event: at about 1035 ms from the cell click, one frame where the chip's thumbnail has no src and is display:none, so
the chip shows the word «صورة» again before the next frame restores the thumbnail. Ours, not the browser's: the chip is
drawn again at the arrival and the fresh chip starts with no src, then chipThumb fills it on the following frame.

Measured with the playtester's own probe (fastchip73.js, its fixture and bank untouched): 1 hit in 5 runs on dbd5722, 0
in 4 on the 9.73 build, on one machine, which ranks nothing. The number to beat is the playtester's 4 of 10 on 9.73,
from the same probe.

Not in 9.74 (parent, 3:53 PM): one frame, about 16 ms, no player sees it, and the fix is a construction change (keep the
thumbnail across the arrival re-draw) that should not ride inside a layout fix. Goes to 9.75 with the frame-sampled
assertion, whose red plant is this probe.

## H4. A sampler that required a src could not see a frame with no src (found 2026-12-08, 9.74, mine)

My own frame sampler counted a defect only when the thumbnail had a src and a zero box. The flash is a frame where the
thumbnail has no src at all, so the sampler was blind to exactly the state the defect lives in, and it reported 0 of 10
on both builds with confidence. The playtester's definition (tw === 0 || tnat === 0, no src required) found it on the
first run.

That is the same failure as a size nobody rendered: the instrument, not the build. A sampler must define what counts
before it runs, and it must be able to fail on the state the defect occupies.

Quiet re-check (parent, 3:54 PM, after the playtester withdrew 4 of 10 as a busy-machine number): the same probe, five
runs on dbd5722 with nothing else running, 0 hits. So (d) does not persist quietly on this build and it stays an
observation here, not a 9.74 item. What 9.75 fixes is the other one, the chip painting at 38x26 for one frame before its
64x44 box applies, and the frame-sampled assertion lands with it.
