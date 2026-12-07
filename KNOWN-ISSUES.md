# Known issues carried in a release

Named defects that a release ships with, so nobody reads a green gate as if they did not exist.

## t534 answer de-dupe: a shared answer can be placed twice on one board (carried from 9.64 to 9.65)

The assertion, verbatim:

    FAIL a shared answer across two topics is placed only once on the board

- **Intermittent, roughly one run in three.** Three clean runs of `node tests/t534.js dist/index.html` back to back
  on an idle box, 4 s each: run 1 `FAILED 1` (15 assertions passed, this one failed), run 2
  `ANSWER DEDUPE ALL PASSED`, run 3 `ANSWER DEDUPE ALL PASSED`. The other seven assertions in the test passed in all
  three, including the roomy-pool, starved-pool and no-page-errors ones.
- **Not a regression from 9.64.** 9.64 changes the winner title on the end screen. Board dealing is untouched, and the
  question bank is byte-identical (pinned sha256 `addcf99c4ab3...`, bank v435, 5053 items). The same code and the same
  bank passed t534 in the 9.63 gate; the gate did not sample the board that shows it.
- **What it means.** The gate's 9.64 run reported 62 of 63 with t534 red. Re-running the gate will re-run only that
  group and may report green; that green would be a lucky sample, not a pass. The defect is carried to 9.65.
