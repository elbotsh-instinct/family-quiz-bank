# Harness holes, named and dated

Named so they do not get lost. This file is untracked on purpose until after the 9.63 cut: any edit to a tracked file
moves the gate stamp, and the gate is running.

## H0. The two shapes of a wait, and which one an assertion is (2026-12-25)

Every assertion that reads the page after a render has to answer one question: is it measuring a state, or is it
asserting a deadline? There are only two correct answers, and a fixed sleep is neither of them. Sort every such
assertion against these two shapes before trusting it.

**Shape 1 - a settle poll: "measure this when it is at rest."** Poll a signature of exactly the boxes the assertion
reads, and require two identical readings a short interval apart before measuring, with a hard budget. Then assert
that it settled, so a future slower or longer animation turns the wait red instead of quietly measuring a moving
page. Example, t568 (2026-12-25): the bus scoring table was measured after `sl(400)` while opening a mini game runs a
600 ms entry animation - the card's top reads 61 at 0 ms, 53.6 at 245 ms, 53 from about 370 ms, and the animation name
stays applied until about 600 ms. It now polls the table's box, the panel's bottom and the header's height until two
readings 120 ms apart agree and reports "settled in 618 ms" - the animation, not a delay anyone chose. Same shape in
t460 (waits for no running finite animation, then two identical overflow readings; a reading during the entrance
animation once put the action bar 115 px too high), t608, t609 and t615.

**Shape 2 - a deadline assertion: "this must be finished by now."** When the question really is "is it over by the
time a person would look", sample at a named moment and assert the state then, and state the measured duration beside
the deadline so the margin is visible. Example, t614: one reading at the moment a game opens (the animation must be
running) and one 800 ms later (identity transform, opacity 1), against a measured animation of about 600 ms. It fails
if the animation grows past the margin, which is the point; it is not a measurement of the resting layout and does not
pretend to be.

The defect these shapes exist for, 2026-12-25: t615 measured a glyph's paint 140 ms after the render, while the letter
was still arriving, and read a 5-6% canvas-versus-DOM disagreement that did not exist at rest (0.1 px once settled).
Both of its assertions had been measuring a smaller glyph than the page settles at, so a paint defect at final size
could have passed. A test that reads too early does not just risk a flake - it can be easier to pass than the real
thing.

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

## H5. The «final» line's block box overlaps the close button while no glyph does (found 2026-12-08, 9.77, a false positive)

The auditor reported the lock ✕ and the «final» label overlapping in the details sheet at 320, 360 and 412. Measured on
9.77 (page md5 205284d9caddcfba4d30d85d79561901) with the sheet open at 320x568, 360x640, 412x915, 320x440, 360x440 and
915x412, each at the top, scrolled 80 px and scrolled 200 px: the close button is 38x36 at x 31..69 (21..59 at the wide
sizes), the drawn text of the «final» line starts at x 72..77 (120 at 915x412), and the intersection with the drawn text
is 0 px² in all eighteen measurements. The button is `position: sticky; float: inline-end`, so it shortens the first line
box and the names begin beside it.

What does intersect is the «final» line's BLOCK box: 1216 px² at the phone sizes and 988 px² at 915x412, because a block
box spans the panel and the button sits inside it. A tool that measures element rectangles reports that as an overlap; a
player sees the names beside the circle. The parent ruled on 2026-12-08: the rule the suite carries is the drawn text, and
t581 asserts that (no intersection with the drawn text, the ✕ whole and inside the panel, the line keeps its text). The
box number is printed in the same line as information and is not asserted.

Shown to fail when the defect is present: with FQ_DEFECT=nofloat the button is put back over the first line, and all three
C checks fail with 1368 px² of drawn-text intersection at 320x568 and 360x640 and 1178 px² at 915x412. So the green run is
a real zero and not a check that cannot see the thing.

## H6. A GitHub App cannot write `.github/workflows`, so that directory is frozen against automation (found 2026-12-21)

Every carrier that tried to commit a change to a workflow file was refused at the push, after the commit succeeded:

```
 ! [remote rejected] HEAD -> main (refusing to allow a GitHub App to create or update workflow
   `.github/workflows/land-601.yml` without `workflows` permission)
```

`permissions: workflows: write` is not a way around it: that key does not exist, and the workflow file is rejected as
invalid before it runs ("Invalid workflow file: (Line: 9, Col: 3): Unexpected value 'workflows'").

So `.github/workflows/` changes by hand through the web editor, never by a carrier. Nobody should spend another hour
rediscovering this. The corollary that cost the most: a test that needs a package the play job does not install cannot
be fixed by editing check.yml from a workflow — fix the test. t570 used playwright-core, which the play job never
installs, so on the runner it died at its first require and the gate reported "the test's last line is not a verdict".
It now runs on tests/cdp.js like every other test here.

### Which shell forms actually abort a GitHub step, proved side by side (2026-12-21)

| form, under `set -e`                                        | aborts the step? | why                                       |
|-------------------------------------------------------------|------------------|-------------------------------------------|
| `grep -q MISSING file`                                       | yes              | a bare failing command                    |
| `grep -q MISSING file \|\| { echo ::error::..; exit 1; }`      | yes              | the list's last command fails             |
| `grep -q A file \|\| grep -q B file` (both missing)           | yes              | same: the final command in the list fails |
| `! grep -q X file`                                           | NO               | POSIX: a `!`-inverted command is exempt from errexit |

A negated check cannot fail a step, however it reads. If a step must refuse when something is present, write
`if grep -q X file; then echo "::error::..."; exit 1; fi`. `|| true` swallows a failure the same way, and a grep whose
exit code is not the step's last command is decoration.

## H7. No measurement without a settle condition (found 2026-12-21, five times in one night)

Every fault of that night was the same shape: a measurement that reported on a state the thing was not yet in, and
reported in the direction that looks like a finding.

- a clearance sweep waited 120 ms where the test waits 1200, and invented a different set of "flipped" cards each run
  with the same +76 px delta - a layout change does not pick new victims;
- the gate was handed the pinned bank fixture instead of the tree's own bank, so it compared the page against v452;
- t600 was handed a relative page path, so it loaded a different document and died on `normCfg is not defined`;
- cdp.js gave a cold browser 10 s to answer its debugging port;
- a carrier's guard was written `! grep -q ...`, which cannot abort.

The rule: poll until the geometry stops moving (`scrollHeight`, `clientHeight` and the class list unchanged on two
consecutive reads), wait for `document.fonts.ready` before any text metric, and where a settle condition is impossible,
print that the measurement is unsettled instead of the number alone. A fixed sleep is a guess, and a guess that fails
produces a number rather than an error.

## H8. The app's bank comes from a third-party URL, not the site's own `/bank.json` (found 2026-12-21, open question)

`src/js/16-bank-sync.js:3` sets `BANK_URL` to `https://raw.githubusercontent.com/elbotsh-instinct/family-quiz-bank/main/bank.json`,
and `bankSync` fetches that with `?v=APP_BUILD` and `cache:'no-store'`, then writes `fqebank` and `fqebankmeta` with no
version comparison (`16-bank-sync.js:164` runs it at boot). `src/static/sw.js:55` returns early for any request whose
origin is not the page's own, so that fetch bypasses the worker entirely - and the worker's same-origin `/bank.json`
handling (`sw.js:57`) serves and refreshes a file the app's bank path never asks for.

Two consequences worth deciding in daylight, not at night:

1. The file the site serves and the file the app reads can disagree without anything noticing. A harness that rewrites
   the origin's `/bank.json` and expects the app to adopt it is testing a file the app does not read.
2. The update prompt and the adoption are independent mechanisms: the prompt says something changed, and the adoption
   happens on the next boot because `bankSync` takes whatever the remote has. Adding a version comparison there to
   "fix" the adoption would refuse a bank the remote has legitimately moved past.

## H9. A page-only change never reaches an installed device while `sw.js` stays byte-identical (found 2026-12-21)

The worker's cache is `fq-app-<BUILD>-<BANKV>` and its install step is what replaces the cached `index.html`
(`src/static/sw.js:28-38`). A build that changes only the page and keeps both BUILD and BANKV leaves the built `sw.js`
byte-for-byte identical, so the browser sees no new worker, no install runs, and the navigation handler keeps serving the
cached page (`sw.js:73-74`: the cache wins whenever it has a whole copy; the network is only consulted when it has none).

So a twelve-pixel reserve shipped without a build bump reaches new visitors immediately and existing devices never -
not late, never - until something else changes BUILD or BANKV. That is fine as a decision for a padding change (a
family should not be interrupted mid-game to receive one) and wrong as a side effect, and the difference is whether
anyone wrote it down.

The signal, if a page-only change must reach devices, is a build bump: APP_BUILD, `sw.js`'s BUILD and `version.json`
move together, the worker reinstalls, the cache is renamed, and the announcement the page already handles fires.

## H10. A carrier left on main is a live landmine

A carrier is a workflow whose job is to rewrite files and commit them. It runs on `workflow_dispatch`, so it sits
there looking harmless - and its payload is still armed. `land-card-air2.yml` stayed on main after it landed, with a
gzip blob for `src/js/18-flow.js`, `tests/t570.js`, `gate.sh` and `HARNESS-HOLES.md`: one dispatch and the tree goes
back to a state nobody is measuring, with a green run to prove it happened.

The rule: a carrier deletes itself in the same commit that lands its change (`git rm` of its own path works, even
though creating or updating a workflow file does not - see H6), and any `land-*.yml` found on main is treated as
armed until it is removed **and** the files its payload writes are checked against what is measured. Deleting the
file alone is not enough: the question is whether the tree still matches what the tests were run on.

`check.sh` enforces the first half: it fails if any `.github/workflows/land-*.yml` exists, so a carrier that forgets
to remove itself turns the gate red on its own commit instead of waiting for someone to notice.

## H11. A measurement taken from the build being tested, quoted as if it described the shipped page (found 2026-12-21, three attempts)

The hint panel was measured on a working copy that already carried a fix attempt, and the number was reported to Main
as if it described the page players had. Main's reply is the rule: "The question's box ends at 291 and its glyphs end
at 314.56. The question's text is overflowing its own box by 23px." That 314.56 came from my modified build. On the
shipped tree the question's glyphs end 5px inside their box, which is ordinary padding. A number is a claim about a
particular tree, and quoting it without naming the tree turns a measurement into a false statement about production.

The rule: measure on the tree that is being described. Before a number goes into a report, a commit message or a test
threshold, name the tree it came from - a commit hash, or the built page's md5 as the tests here print it - and if the
tree is a working copy with an attempt in it, say so in the same sentence as the number.

The same fault in the other direction is H7's: a number taken before the layout settled. Both are the same question -
what was actually on screen when the instrument read it - and neither is answered by the instrument's own confidence.

A plant that does not plant belongs here too (found 2026-12-21, t583): the "reach" plant set `overflow: hidden` on the
card expecting the answer row to become unreachable, but `overflow: hidden` still allows a programmatic `scrollTop`, so
the plant stayed green and proved nothing. A plant is only evidence once it has been seen to turn its own assertion
red; run it and read the verdict, do not reason about what it should have done.

## H12. A plant that cannot fail is a check that cannot fail, one level up (found 2026-12-21, t583's first "reach" plant)

t583's fourth assertion is that the rows the panel pushed down can still be tapped. The plant for it set `overflow: hidden`
on the card, expecting the answer row to become unreachable. It stayed green: `overflow: hidden` stops the player's
scroll gesture, not `scrollTop` set from script, so the plant scrolled the card anyway and the assertion passed on a
card that was, in the plant's own terms, broken. Had it gone unnoticed the assertion would have been reported as proved
when nothing had proved it.

The rule: a plant is evidence only once it has been run and seen to turn its own assertion red, with the verdict line
to show it. Reasoning about what a plant should do is not a run. The replacement plant - `pointer-events: none` on the
two rows - fails the assertion directly, because it removes the very thing the assertion is about, and the rule for
choosing a plant follows from that: make the plant remove the property, not the surrounding condition.

## H13. A same-length edit can be invisible to git, so the tree looks clean and the commit drops the change (found 2026-12-21, twice in one night)

`const APP_BUILD=1028;` and `const APP_BUILD=1031;` are the same number of bytes. When the file's size and its
index-recorded mtime are unchanged, git trusts its stat cache and never reads the content: `git status` says the tree is
clean, `git add -A` stages nothing for that path, and the commit goes out with the old blob. Measured here: the worktree
blob was 900cf82 and HEAD's was 8f0d286 - different contents - while git reported a clean tree, and a `touch` followed
by `git add` staged it at once. Two commits (1029, 1030) shipped a page at 1030 over a source at 1028 because of it, and
the gate caught what the working tree had been telling me was fine.

The rule: a build bump is verified out of the commit, not out of the working tree - `git show HEAD:src/js/17-app-update.js`
and `git show HEAD:index.html` - and the four numbers (source, page, sw.js, version.json) are read from there before the
push. `python3 driftcheck.py && python3 pageguard.py` reads the same thing and takes two seconds; it now runs before
every push, and it is what would have caught this one before the gate did.

AND WHEN A NUMBER LIVES IN FOUR PLACES, THE CHECK COMPARES THE FOUR TO EACH OTHER AND TO THE COMMIT. Four agreeing
locally is exactly what 1029 and 1030 looked like from the disk: source 1031, page 1031, sw.js 1031, version.json 1031,
all four read off a working tree that git called clean while the commit carried 1028. So the reading that counts is
`git show HEAD:<path>` for each of the four, and the comparison is between those four strings, not between four files
on a disk that may not be the tree being pushed.

## H14. A crash is not a red, and a red you did not read is not a proof (found 2026-12-21, proving the t583 gate group)

Proving the new t583 group red, the first two attempts died with "cdp timeout 45000ms on Runtime.evaluate ... could not
open a blank tab (fetch failed)" - a browser that never started. The gate said FAILED, and a FAILED that names no
assertion would have been accepted as "the group goes red" by anyone reading the verdict line alone. The third attempt
on the same tree produced the red that meant something: "HINT PANEL IN FLOW FAILED 2", the two box assertions, by name.

The rule: a red is evidence only when it names the assertion it failed. A crash, a timeout or a missing verdict is an
unanswered question and has to be re-run before it is counted as either colour - which is what the gate already does for
groups, and what a person reading one line at the end of a run will not do unless the line tells them to.

## H15. A test given a relative page path navigates to nothing and dies with "X is not defined" (found 2026-12-21, by the lane's own hands)

Preparing the 1035 commit, `node t552.js ../dist/index.html` from tests/ died every time with
`ReferenceError: openHome is not defined`. Two runs, deterministic, on a page that `t585` played happily in the same
minute and that a probe found fully booted (`typeof openHome === 'function'`, readyState complete). The cause is in
`launch()`: it does `file.startsWith('http') ? file : 'file://' + file`, so a relative path becomes
`file://../dist/index.html`, which is not a URL the browser can open - the tab stays on about:blank and every name is
undefined. `check.sh` never hits it because `run()` passes `$R/dist/index.html`, an absolute path.

The rule: pass tests an absolute page path by hand, the way `run()` does, and read a "X is not defined" as a suspect
instrument before calling it a broken build - the page's own bytes and a `typeof` probe answer it in one run. Control
that proved it: the same test on the same bytes in another directory (absolute path) passed twice, and on the
committed HEAD page it passed twice as well.

## H16. A plant aimed at a string the file does not contain plants nothing, and the check goes green (found 2026-12-21, the second time today)

Proving the new t552 scanner red, the first battery planted `const hasChoices` into 19-board-and-turns.js. That line is in
06-lifelines-undo-import.js; the replace matched nothing, the file was never touched, and all four "must FAIL" cases came
back PASS - a check that could not fail, reported as a check that passed. Same class as H12's `overflow:hidden` plant: a
plant is evidence only after it has been seen to turn its own assertion red, and the way to know it was planted at all is
to assert the file changed (`assert add in text`) inside the planting step, which is what the second battery did.

The rule: the planting step asserts that its edit landed, and the battery prints the planted line, before any verdict is
read. A green from a plant you cannot see in the file is not a pass, it is a missing test.

## H17. A test file named without checking check.sh overwrites a real test (found 2026-12-21, caught by the group list)

Writing t601 for the card-lock work, the number was free in `tests/` and taken in `check.sh`: tests/t601.js already
existed (the bank-update-signal test, 9,403 bytes) and was overwritten. Nothing warned - a new file and a replaced file
look identical to `git status` - and the only reason it was caught is that the new group was inserted next to an
existing `if want t601` line, which made the duplicate visible.

The rule: before naming a test, `grep -n "want tNNN" check.sh` - the number must be free in BOTH places, and check.sh
is the one that knows. And when adding a group, insert it and then read the neighbouring lines, because that is where a
duplicate announces itself. Restored from git, and the new test is t602.

## H18. A measurement read a surface the thing under test does not write to, and reported data loss that was not there (found 2026-12-21, seventh of the day)

Investigating the questions importer for Main, the first measurement of "did the import empty the bank" counted rows
carrying question text in `S.bank`. It read 0 on the imported page, which looked like a wiped bank. It also reads 0 on a
healthy page: the app fills `S.bank`'s rows from the bank it loaded, so at rest the grid is empty of text whether the
bank is fine or not. Two conclusions came out of that number - one of them wrong - and the wrong one went to Main
before the same surface, read after a real deal, showed the card. A second instrument fault in the same hour had the
same shape from the other side: the test called `pick()` without putting `S.view` back to `board`, so `pick()` returned
early and the card it read was the previous card, and the "the bank survived" assertions passed on a tree where it did
not.

The rule, and it is the one 1034's stale tests taught in a different form: measure what a player sees. The card's own
question text (`.q .text.qtext`) after a real deal is the surface the feature writes to; a variable that ought to mirror
it is a guess about the implementation, and it is wrong exactly when the implementation is the thing under test. And
when a check can pass on a broken tree - a row count that is zero either way, a `grep -c` NUL test that counts lines -
it is not a check; read what it would print if the file were broken before believing what it printed when it was not.

## H19. The gate can go red without saying why, and the summary is where a reader stops (found 2026-12-21, twice in one evening)

Two runs went red tonight and both times the step summary carried one line: `G25 FAILED (t604)`, later `G62 FAILED (t583)`.
The reason existed the whole time — `showfail()` prints the exit code, the test's own last line, the failing assertions by
name and the context around the first one — but it prints at two spaces of indent, and the summary's block keeps only
lines indented by four, which is what a *passing* group prints (its sweep note and its DUR). So the summary was shaped
around the passing case and silently dropped the failing one, and each red cost a dig through the raw job log to find a
line the gate already had.

The class is the same as a test that cannot fail: a report that cannot say where trains a reader to open the log every
time, and then to stop reading the summary at all. The summary now repeats every failed group's whole block under its
own heading, and the awk that selects it was run against a synthetic gate.out with a failed group between two passing
ones before it was committed — the same rule as a plant: read what the report prints when the thing it reports on is
broken, before believing what it printed when it was not.

## H20. A planted card was reported as a player-facing defect (found 2026-12-22, by the playtester, after the fix shipped)

1044's commit message calls the tall hint a defect a host meets: "a host who taps «تلميح» on that card lands reading the
end of the hint". That card was the TEST's, not the bank's. The row's real hint is 16 characters; the 678 px panel came
from a hint injected at the length the old capped panel needed to overflow. Measured on the real bank by the playtester:
the longest hint is 108 characters, which renders about four lines, and the largest panel any real row produces at
either size is 130 px against card windows of 375 to 443. No real row reaches a panel taller than its card.

The fix stays - it is correct, it leaves a panel that fits on the untouched smallest-scroll path, and it becomes reachable
the moment the host types his own questions with longer hints - but it is ROBUSTNESS FOR LONGER HINTS, not a defect
players meet, and it has to be described that way from now on.

The rule, and it is the same one as H19 from the other end: a measurement carries the population it was taken from. Every
number in a commit message should say whether the card was dealt from the bank or built by the test, because a reader six
hours later cannot tell, and a fix described as player-facing when it is not is how a queue fills with work nobody needed.

## H21. A push is the ancestry, not the commit you are thinking of (found 2026-12-22, after a four-commit push that was meant to be one)

The lane meant to push one commit — a test wording fix — and pushed four: a plant commit, a docs correction, the
action-row pin build and the wording fix, because the branch had been reset onto a later commit and its ancestors came
with it. Nothing was wrong with the code and the gate covered all four, but the attribution was gone: a red in the pin
could no longer be told apart from a red in a test, which is the one thing a one-commit-per-push rule exists to protect.

`git push origin <sha>:main` reads as "push this commit". What it does is "make main this commit, and everything it
stands on". A single-commit diff hides that completely.

The rule: before every push, run `git log --oneline origin/main..HEAD` and read the list, not the tip. If the list is not
exactly what was intended, stop. It is the same class as a plant that plants nothing: the action looked like one thing and
was four, and only the list would have said so.

## H22. The gate summary is readable from outside, but only through a real browser session (corrected 22 Dec 2026)

Read on 22 Dec 2026 while shipping 1047, and CORRECTED the same day while shipping 1050. The first version said the gate
summary could not be read from outside at all. That was too strong, and it cost an hour: a red gate was known only as
"play failed", and the group that failed had to be found before anything could be decided.

What is true:

- The public REST API still does not carry it. `/actions/runs/<id>/jobs` returns job and step status with no summary
  text, and the job's `/logs` endpoint answers 404 to a fetch, same-origin or not.
- The job page DOES carry it, in the log view, and a real browser session can read it. The log is virtualised: a single
  page read only ever shows the window the viewer is anchored on, so a plain read shows the last screen and the summary
  looks absent. Scrolling the document in roughly 0.3-screen steps and collecting `document.body.innerText` at each step
  collects every rendered line, and the summary block and the failing group's lines are in it.
- On a FAILED job the failing group's block is reachable this way too: the group line (`G23     FAILED  (t608)`), the
  test's own output, check.sh's verdict line, and the last lines of the group file. That is how the 1050 red was
  identified: t608 crashed on `SyntaxError: Unexpected token 'o', "no" is not valid JSON`, which was its own static
  server's 404 body reaching a `.json()` call.
- On a PASSED job the summary block sits behind the expanded step and the `gate summary` step itself renders nothing
  (0s), so a green gate is still read from the job conclusions - `play` succeeded plus the run's Status line - which is
  sound because check.sh exits non-zero unless it prints GATE: PASSED.

The improvement worth building, unchanged from the first version: have the workflow put the verdict line where the API
carries it - the check-run output title or summary field - so a machine, not a person with a browser, can read it.

## H23. A page that changes bytes must change its build number, because the service worker decides by number

Read on 22 Dec 2026, building the 1048 panel cap. The cap commit carried a page whose `APP_BUILD` was still 1047 - the
same number as the page then on main, with different bytes (4,410,973 against 4,403,113). The gate did not catch it as a
number problem; it caught it as a stale-file problem, and the number collision was found by reading the two files.

The service worker's update check compares `APP_BUILD`, not bytes (`good()` in sw.js reads the number out of the fetched
page and matches it against `BUILD`). So a page that changes and keeps its predecessor's number is a page players are
never offered: their browser sees the number it already has and keeps the old bytes. That is worse than a red gate,
because nothing fails - the fix simply never arrives.

The rule: a commit that changes the built page changes `APP_BUILD` with it, and the new number is greater than the
number on main at the time of the push. The build already refuses to write a page whose number disagrees with
version.json and sw.js; what is missing is the comparison against main.

The check that would catch it, in pageguard.py, not built yet: fetch the served `version.json` (or read `origin/main`'s
page) and fail when the committed page's `APP_BUILD` is not greater than the published one. The existing byte comparison
between the committed page and a build of src stays as it is - it catches the stale file, and this catches the stale
number.

## H24. Three stale-file incidents in one day is a missing step, not bad luck

22 Dec 2026, third time: `git commit --amend` staged only the source files, so the rebuilt page stayed out of the commit
and the committed blob was a page its own src no longer built (0e7a243 was a stat-cache illusion, 517a844 a NUL blob,
this one a partial stage). Each time the diff looked right and the tree held something else, and each time CI was what
said so - after a 35-minute wait.

Owed, not built: a step that refuses the commit when the staged page differs from a build of the staged src - a
pre-commit hook, or a wrapper script that every commit goes through. It has to compare the STAGED blob, not the working
file, because the working file is exactly what misled here.

Until it exists, the manual rule: after any commit that touches src, run `git show HEAD:index.html | md5sum` against the
built page's md5 before pushing. That is one command and it would have caught all three.

## H25. A push cancels the gate that is running on the branch, so the push that "obviously" should win still needs asking

22 Dec 2026, twice in one morning. check.yml sets `concurrency: check-play-${{ github.ref }}` with cancel-in-progress, so
pushing to a branch cancels the run already going on that branch. The first time it was a fix for a red tree and there was
nothing to lose; the second time a run had just started on the commit before the gate existed, and pushing the gate
cancelled it - defensible, because that run would have judged a tree without the gate, and still not mine to decide.

The rule: a push never cancels a running gate without the owner's word, even when the newer tree is plainly the one that
matters. Ask first; the cost of asking is a minute and the cost of the habit is a commit nobody verified. The one
exception is a tree that cannot build at all, and even that gets said out loud in the same message.

## H26. The instruments failed silently, and every one of them failed in the direction of passing

22 Dec 2026. Five separate instruments produced a green reading of something that was not true, and none announced it.
Each was a measurement that could only err one way. This is the day's most useful pattern.

1. The tap probe read `DIV.splash` at every centre on every build: the start splash was still over the card, so the
   probe measured the splash, not the lifeline row. It reported clean routing on a build where a tap on the lifeline row
   awarded the question.
2. "Covered" was defined as the row intersecting the action bar's band - a geometry question. On 1048 the row came to
   rest inside the band, where a tap on اختيارات hit «صح» and scored the question, and geometry alone could not see it.
3. The cap count asked the wrong question. "One row capped" measured the panel's drawn height against an assumed room;
   the right question was whether an inline max-height was actually written, and that answer is nine.
4. t608 died on a 404 body before printing an assertion, and passed on this machine only because a stale
   `dist/bank.json` was lying in a build directory that `build.py` never writes.
5. The flag-set harness - `S.cur.hint = true; S.cur.halved = true; render(); revealHint()` - measured 1,011 overflowing
   rows and found the panel under the answer row on ZERO of them, while the pressed state had it 193 px under on a real
   row. The flags ran the reveal LAST, so the state they built was always the order that works; the defect lives in the
   order a player performs - hint, then choices - because the choices purchase rebuilds the card subtree and the scroll
   the reveal wrote dies with the old node.

THE RULE THAT FOLLOWS, and it is worth more than any single test: a check is not evidence until it has been seen to turn
its own assertion RED on the build that has the defect. Four of these five were green on defective builds; the fifth was
green because of a file that should not have been there. A green that has never been red means nothing.

AND THE COROLLARY, learned the hard way over an afternoon: measure the state the app produces, not the state your
harness can inject. The pressed-state instrument - real tiles, `button.lfk` controls, the «تمام، استخدمها» confirmation,
the ~3 s card lock honoured, CDP mouse events at the control's centre - reproduced the defect on its first run after
three harnesses had failed, and the mechanics it needed were not written down anywhere until the playtester handed them
over. Those mechanics are now in `probe-pressed.js`, and they are part of the record because the next person will need
them for the next render-order bug.

## H27. The cap stays, and the chip clipping on nine rows is its accepted price (settled 22 Dec 2026)

Asked whether the cap could come out now that the footer is pinned, since the pinning keeps the footer clear and the cap
was the other candidate for that job. Measured on a no-cap build at 320x568, one row, the panel grown in steps, card at
rest:

    content  99, no cap:   panel 321.1-421.7   bottom 3.7 px into the answer row, nothing else touched
    content 272:           panel 292.1-566.1   bottom 148 px below the answer row's top, under the lifeline row and into the bar's band
    content 416:           panel 129.1-547.5   top above the header's bottom, bottom under the answer row, the lifeline row and the bar
    content 619:           panel -25.9-594.8   from above the viewport to below the bar

At the scroll end each one comes clear, because the card can scroll to it. So without the cap a tall panel is one long
text running beneath four pinned controls - the header, the answer row, the lifeline row and the action bar - which is the
reading model 1042 replaced with the cap and the case the reveal's clamp exempts by design.

The trade, settled: the cap keeps the panel's box ending above the pinned answer row, scrolling inside itself, and it
costs partial chip visibility on nine rows of the 1,152 chip rows at 320 (depths 19.7 px on four, 38.7 px on five, in the
hint-open state). The nine rows are the smaller cost, because a player can still scroll the card to read the chips, and a
tall panel without the cap puts the hint's own text under four controls.

The lesson worth keeping is not the number: the auditor had measured that removing the cap leaves the FOOTER where the
pinning puts it, and that measurement was correct. The cap's remaining job was never the footer - it was the panel - and
nobody had asked the panel question until the footer answer made the cap look like pure cost. A question that is right
about one control can still be the wrong question about the feature.

## H28. A change to a served page that does not bump the build never reaches a device that has the build

662e0be fixed two update-path defects and left APP_BUILD at 1055, with version.json still reading build 1055. Every
device already holding 1055 was unreachable by all four routes at once: sw.js bytes did not change, so no new worker
installs and no cache is rebuilt; navigations are answered cache-first, so the worker returns the cached index.html
before the network is asked; version.json says "no update"; and the stale-worker recovery returns early when APP_BUILD
is at or above the served build, which it is. Only a fresh profile, a bypass-cache load, or a manual unregister gets
the fix. Nothing was broken for the player by it - the two defects were update-path only - but the claim "1055 is live
with those fixes" was false for exactly the devices most likely to hold them.

The rule: ANY change to a served page bumps the build, even when the bank does not move. The build number is not a
version label, it is the delivery mechanism. A content hash in version.json would close the same class from the other
side; the bump is the cheap one and it is the one we use. A commit that touches index.html and does not move APP_BUILD
is the shape to look for in review.
