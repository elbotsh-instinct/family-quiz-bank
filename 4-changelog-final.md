# Changelog

Newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions are `9.x`. The build number is the same number with the dot removed (`9.38` becomes `938`), and it must always grow.

The question bank has its own version, written `vNNN` with its item count beside it. The number quoted in an entry is the bank built into that release's page, because that is the copy the artifact carries and anyone can read it back out of the file. Any entry that changes the bank names the bank version it carried, so the app history and the bank history can be read against each other. The two numbers are independent: the app version moves when the page changes, the bank version moves when questions change, and a bank publish does not create an app entry.

9.70 was built on 2026-12-08 and never published, so it has no entry here: nothing from it reached anyone on its
own. It is listed in the gap between 9.69 and 9.71 only so the missing number reads as a decision and not a mistake.

## [9.95] - 2026-12-14 (build 995)

Bank v493, 5,316 items. The page carries its own copy of the bank; the number here is the one inside this
release's index.html and can be read back out of the file.

### Fixed
- The last line of a long hint was cut in half at the bottom of the panel. The panel keeps a cue that says there is
  more to read, and the text underneath the cue was painting into the panel's padding and border, so the box showed a
  half line where it promised a whole one. At 320x568 with an 83-character hint, the cue ran 301..325 and eleven rows
  of body text sat below it, the brightest of them at ink 188.1, the same as the brightest row in the body. The cue now
  runs 313..337 and there are no rows below it: 137.9, 128.6, 119.2, 110.5 falling into the cue, then 0 from row 322 to
  the box's last row, with the peak ink in the box unchanged. The taller-cue version was tried and rejected because it
  added 12 px of empty scroll (scrollHeight 148 -> 160, maximum scroll 31 -> 43); the shipped form leaves it at 148.
- A finger could not scroll the hint panel. The card behind it is a scroll container and was claiming the gesture, so
  the panel accepted a mouse wheel and a script but not a touch drag. The panel now takes the finger's travel itself:
  at 320x568 a drag takes it to its maximum (31 px) and the position holds at 300, 700, 1500, 2500 and 4000 ms after
  the finger lifts, with the card behind at 0 and the page at 0 through the drag. A control on the same page - a plain
  scrolling div with 200 px of content - was driven through the same dispatchTouchEvent path first, so the harness was
  proved able to scroll a box before the panel was called broken.
- The open card's scroll bound at 360x640 (t600) was 60 px, and it was met by a one-line panel: the bound was measuring
  the defect. The panel is a dismissible sheet that covers the question stem and not the answers (overlap with the
  answer row is 0.0 px at 320 and at 360, and closing it restores the card to its pre-hint geometry exactly), so the
  bound is now 120 px with the measured capacity of this card written beside it. The same state measured 88 px and 105 px
  on the same bytes an hour apart, which is why the bound keeps headroom instead of tracking the last observation.

### Known issues
Two assertions are red in this release and both were red before it. Neither is in a file this build changed, and both
belong to Millionaire mode:
- t543, the mode contract: seven assertions fail. The mode's fields are half-defined and starting a round does not
  leave a live game rendering.
- t552, the strings test: one assertion left after the inventory repair, the dead `ml.cast.*` keys in 00e-strings.js.
Both were proved pre-existing the same way - identical test md5 and identical failures on the older tree - so neither
was introduced here. The rest of the gate is green: 77 of 79 names, all run fresh on these bytes.

### Content pack
The v493 content pack is published as `content-v493.zip` (3,767,594 B, sha256
`791b7e48c3cdee9d779851bd2d9515d0a0eff573b022479fee9494c6001c2810`), with `content.json` pointing at it, so the app
and the page play the same bank. The rule for the future: a bank change bumps `APP_BUILD` in the same commit, because
`bank.json` is fetched as `bank.json?v=APP_BUILD` and that number is the only thing that separates a new bank from the
edge's cached copy.

### Source
The source tree that produced this page is preserved on branch `fq-9.95-gated-02405fd4` as a git bundle
(`fq-9.95-02405fd4-dc6a7957.bundle`, 3,274,489 B, sha256
`dd4706002581ebb9ca544f0746c8c6bd6cddfc307b6086fbdc4842e0baa9c0ce`), because the 9.93 to 9.95 sources were never
committed. The bundle carries one root commit, `029a6c1d`, whose tree builds this page exactly (index.html
4,120,679 B, md5 `02405fd488461061fc06dbc2f0b04cdf`); recover it by downloading the file and running
`git fetch <the bundle>`.

Two things whoever reconciles this should know. The bundle's commit and this repository's history are unrelated -
no common ancestor - so a merge needs `--allow-unrelated-histories` and would mean deciding, path by path, which
side wins for every shared file: the tree is 251 files, and `main` currently builds 9.92 while this tree builds the
page that is live. And a branch you can clone and build does not exist yet: putting the tree itself on a branch
needs either push credentials or a workflow on `main`, and that is the next thing this repository needs.

## [9.78] - 2026-12-08 (build 978)

### Fixed
- The chip that opens a picture is drawn with its thumbnail when the picture is already known. The category splash
  draws the question card a second time about a second after the first, and that draw made the chip with no src and
  waited for a timer to copy the url in, so a frame could paint the chip back in its waiting state («صورة», thumbnail
  hidden) with the picture already loaded. The playtester saw it in 6 of 20 quiet runs on 9.77. A card drawn before
  its picture has arrived is unchanged: it still waits, and still upgrades when the picture lands (t576).
- Not changed in this build: the arrival times. The code that sets the thumbnail is the same as on 9.73; the playtester
  re-measures its twenty runs on this page to see whether the median comes back.

## [9.77] - 2026-12-08 (build 977)

### Fixed
- The air above the question card is measured from zero on every fit pass, and it is only spent while the card's own
  rows still fit above the pinned act row. On 9.76 the card kept 53 px of empty space above it at 320x440 and 360x440
  while its rows were 44 px taller than the room above صح/غلط, so the lifeline row was drawn under the answer buttons:
  unreadable, untouchable, and a scroll away with the buttons on top of it. It now sits 6 px above صح/غلط at both
  sizes, and 9 px above it at 915x412. Nothing is taken from a row: the room comes from the empty band above the card.
- A card that fits is centered exactly as before: its overflow is 0, so the air it is given is the same air it had.

### Tests
- t580 states the card's room rule at 320x440, 360x440 and 915x412 (nothing in the card's flow may sit under the act
  row). It was red on the 9.76 tree at 320x440 and 360x440 with the panel 44 px under the bar, and it is wired into
  check.sh now, beside t579 which owns the lifeline button itself.

## [9.76] - 2026-12-08 (build 976)

### Fixed
- The lifeline buttons on a short screen (520 px of height and below) stacked their icon over their word, which made
  every button 53 px tall. They now put the icon beside the word with a 16 px icon, so each button is 40 px and still
  carries its whole word: the longest label takes two lines inside the same 40 px. Measured with a pinned question and
  a spent lifeline, before then after: 53.2 px tall with the icon 25.6 px above its word at 320x440 and 360x440, and
  39.2/42.2/42.2 at 915x412; now 40/40/40 at all three sizes, the icon and the word on one band (0.1 px apart).
- The count badge on a spent lifeline sat on top of the word; it is drawn in the button's corner now.

### Tests
- t579 states the button's rule at 320x440, 360x440 and 915x412: the three buttons stay side by side, each keeps a
  touch height of 40 px or more, the icon sits beside the word rather than above it, and the word's drawn text stays
  inside the button. It is wired into check.sh and it was red on the 9.75 page (6 of its 9 checks).
- t580 states the card's room rule: nothing in the card's flow may sit under the pinned act row. It is red on this
  build at 320x440 and 360x440 (44 px, the lifeline panel) and green at 915x412, and it is NOT wired into check.sh
  yet: buying that room means deciding what the screen gives up, and that decision is not this change.

## [9.75] - 2026-12-08 (build 975)

### Fixed

- The hint state on a short screen. With a hint spent the card carries one more block, and at 440 px of height the card
  is a flex child that shrinks to the stage, so its grid rows were handed less than their content: the lifeline row
  landed on top of صح/غلط (20 px of overlap at 320x440 and 360x440), the second choices row sat 12 px under the hint
  box, and صح/غلط hung 11 px below the viewport. The room is bought back without losing a control and without touching
  type: the hint box's padding (12 to 6) and bottom margin (10 to 4), the question row's margins (6 to 2), the choice
  gap (4 to 1) and the padding of the three button rows (صح/غلط 45 to 40, اظهر الإجابة 36 to 32), all of it at 520 px
  of height and below. Measured on this build at 320x440 and 360x440: the lifeline overlap 20 to 8 px, the choices
  under the hint box 12 to 3 px, صح/غلط inside the viewport (11 px clipped to 0), the card's own overflow 329 to 315
  in 312. What is still open: the last 8 px of lifeline overlap, because the lifeline buttons are 53 px tall from
  their own content (an icon above a word) and padding alone cannot bring them to 40. That is the next lever and it is
  a change to the button's inside, not to the card.

### Changed

- «سؤال 1 من 42» is not drawn at 460 px of height and below. It is the one thing the card gives up in that state, and it
  is the progress line rather than a control, the hint text or a choice. What is lost, said plainly: at 320x440,
  360x440 and 915x412 a player no longer sees which question of the round they are on.

### Tests

- t559's «سؤال N من M» line is height aware now: it demands the line above 460 px of height and its deliberate absence
  at 460 and below. Old line, `qm.qn2ok&&pm.qn2ok` at every height; new line, `qm.qn2ok===wantQn2&&pm.qn2ok===wantQn2`
  with `wantQn2=H>460`. Seen red both ways: on this build the old line fails at 320x440 and 360x440, and on the 9.74
  build the new line fails at those two sizes because the line is still drawn there.
- t564 to t569 took their page from a hardcoded absolute path into the author's working tree, and t564 had no fallback at
  all, so on a box where that file existed they measured whatever was there and on a clean box they opened an error page
  and died with a ReferenceError instead of a verdict. All six read `process.argv[2]` now, the way the rest of the suite
  does, and each one computes the md5 of the file it was handed, prints it with its verdict and fails before it opens a
  browser if `FQ_PAGE_MD5` (which check.sh now exports) does not match. t564 also waits for the card to be drawn instead
  of sampling a fixed 320 ms after the pick: on a slow box the draw landed after that and every metric came back null at
  320x568 and 360x640, which read as a defect. Run against the 9.74 page: t564, t565, t566, t567, t568 and t569 all
  report ALL PASSED with page md5 b2c4470137907eef0d40dace0b52de5c.
- t565 was the one of the six that also takes flags, and check.sh passed it only `--size WxH`, never a page: it took the
  page from a `.html` argument now and check.sh passes it on every call, so the nine sizes and the full play-through
  measure the tree the gate is running against. t500's budget is 200 s instead of the 110 s default: it drives the app
  under a simulated slow link and needs more than 110 s to reach its verdict, which is how it came back as a failure with
  no failing line.

## [9.74] - 2026-12-08 (build 974)

### Fixed

- The points capsule was drawn under the category chip at the two short portrait sizes. At 360x440 the capsule was laid
  out 26 px left of its own group and 24 px of it sat under the chip, which paints over it, so «10 نقاط» read «10 نقـ»;
  at 320x440 the same overlap was 24 px and the spill 102 px. The cause was the one line head row added in 9.73: it set
  `flex-wrap: nowrap` and `min-width: 0` on the row's two groups, and the points group has no shrink rule of its own, so
  it was sized under its content and its capsule spilled out of the left edge. The groups are content sized now and the
  row wraps when they do not both fit. The capsule is content sized in every state too: on a halved picture question it
  was clamped at 100 px against 121 px of text and lost 21 px of «اختيارات» at 320x440 and 320x568, which is an older
  defect that 9.73 made worse at the short sizes.
- 360x440 was in no test list, which is how the size the one line row was built for was never drawn: `tests/sizes.js`
  now holds it, so every screen test renders it.

### Changed

- The picture chip's waiting state is a drawn thing now, and it is named here as its own change rather than folded into
  the fixes above, because the archive should not read as a pure bug-fix release. Before it, the chip waiting for its
  picture was a solid blue rectangle with the word «صورة» on it and no icon at all, because the glyph's content lived in
  a rule the chip does not carry on a short stage. It is drawn on purpose now: a 2 px dashed frame in the chip's own
  colour, the word, and an 18 px picture glyph beside it (a dashed frame with a sun and a hill inside it, masked so it
  takes the chip's colour in every theme). The frame goes back to a plain edge and the word and glyph step aside the
  moment the thumbnail takes the face, and the chip is 64x44 in both states.

### Tests

- t559 measures the head row's children against each other at every size in the list, on the plain, the picture, the
  halved-with-hint and the challenge question: the points capsule may not intersect the category chip, the name, the
  difficulty dots, the «سؤال N من M» line or the question text, may not be laid out outside its own group, and its text
  may not be clipped. Old assertion, on the who label alone: `wh.cut===false&&wh.w>=wf`. New:
  `m.head.worst<=0&&m.head.spill<=0&&!m.head.clipped` over that wider set, plus `m.head.rowShort<=0`, which is the same
  defect stated as its cause: the head row is as tall as the group inside it.
- t576 measures the waiting state instead of only the absence of a thumbnail: the frame is dashed, the glyph is drawn,
  the word is shown, and after the picture lands the frame is solid and the glyph is gone. Two plants: take the dashed
  frame out and the frame line goes red ("border-style none"); take the glyph's content out and the glyph line goes red
  ("::before none").
- t570's at-the-floor escape allowed any overflow at all: `r.over <= allow || (r.fs>=20 && r.vis===4)`. With the 66fbe46
  measure planted (scrollHeight minus clientHeight instead of the lowest child's flow position) all nine L checks
  passed under that line, 83 px of overflow at 320x568 among them, which is a pass that says nothing about the card.
  The escape has a measured ceiling now, `ATFLOOR = {'320x568': 35, '915x412': 20}`, 0 at every other size, which is
  the 31 px and 16 px measured on this build plus 4 px of headroom. Same plant, new line: TEXT FIT FAILED 9, every L
  check red at 8 px or more over its ceiling. Without the plant the build is TEXT FIT ALL PASSED: 0 px at seven sizes,
  31 px at 320x568, 16 px at 915x412, and the 400 character X case still scrolls 363 px at the floor.
- Two labels that named something untrue, text only. check.sh described t576 as drawing 56x36 while this build draws
  54x36, which the gate never noticed because the assertion is a non-zero box. tests/t576.js still called itself parked
  and not wired into check.sh while check.sh has run it since 9.73, and its header now also says what it cannot see: it
  looks once, 1200 ms after the picture lands, so a state that lasts one frame is over before it looks.

## [9.73] - 2026-12-08 (build 973)

### Fixed

- The home screen's cards were cut on a short screen. At 360x440 the first card ran from 402 to 470 in a panel that ends
  at 440, and at 915x412 the same card ran to 527 in a panel that ends at 412. The brand line, the hero and the tiles
  give up the room instead (118 to 56, 88 to 64, 68 to 56), and the first card now ends at 348 and 371 with its whole
  height on the screen.
- The question card's head row took two lines on a phone, and that was 32 of the 17 px the card was over. Pinned to one
  line with 2 px gaps: the row's top went from 83 to 51 px and the card fits at 360x440 with the type floor at 20.
- The team name was a single ellipsised line, so «الفريق الأول الأسطوري» and «الفريق الأول المشاغب» both read
  «الفريق الأول الأسـ…» on the one label that says whose turn it is. It wraps to two lines now, hard clamped at two: at
  320 wide the two cards clipped the name 65 and 46 px and clip 0, the card growing 8 px. A name past the 24 character
  input cap stops at two lines and ellipsises there rather than pushing the card 26 px.
- The picture chip's thumbnail only arrived if the picture was already there when the card was drawn. A picture that
  landed a moment later left the chip as a plain «صورة» button for the rest of the question, and that was carried as a
  known defect from 9.71 into 9.72. The chip now takes the picture's url when the image itself loads, once per picture,
  and the card is measured again only when the chip actually changed state. t576 proves it in both directions: four red
  lines with the self-heal taken out, fourteen green with it in.
- The category chip yields before the team name does: 4x8 padding and an ellipsis at 84 px took the name from 63 to
  79 px at 320x440. A floor of 80 px there was not met, and forcing it produced a sideways scroll, so the floor is the
  measured one and it is width dependent: 76 px at 330 wide and below, 80 px above.

### Changed

- The smallest type on the question card is 20 px, up from 16. The floor was stated in three places that disagreed, and
  a question screen at 360x440 only fitted by shrinking text below what a player across a table can read. The card may
  now scroll rather than go under 20 px, and the test allows that scroll only when the type is 20 or more and all four
  answers are on the card.
- The supported screen range is declared in one place, `tests/sizes.js`, as 320 to 1200 px wide and 440 to 1180 px
  tall, with a guard that throws on a size outside it, and the same sentence is in README.md. Below 320 px wide the
  question card is not supported and will not be fixed. 195x844 left the size list for that reason: it is narrower than
  Android's own smallest supported width, and the question card is broken there (sideways scroll, 76 px of overflow on a
  plain question and 144 on a picture one). The claim is narrowed and written down; the defect is not fixed and not
  hidden.

### Tests

- t559, t572, t575 and t578 take their size list from `tests/sizes.js` instead of carrying three private copies, so a
  size cannot be measured by one screen test and quietly skipped by another.
- t577 fails a run that leaves a browser profile directory behind.
- t559 decides whether the chip is a working way into the picture by reachability, a 44x44 box with the chip or
  something inside it as the element at its centre, instead of by the chip having visible words. The definition is at
  line 107 of tests/t559.js (`tapOK`) and the assertion that reads it is at line 221, "picture at least 120 px wide with
  four choices, or behind a tap". The chip's thumbnail face hides the word «صورة» by design, so the old rule failed the
  chip exactly when it was doing its job. The corrected assertion was shown red on a plant, an overlay over the chip, at
  320x568 and 360x640.
- t575 measures the line boxes the text needs instead of scroll height. This Arabic face draws a glyph box taller than
  its line height (2.9 px over on each side at 15 px), so a two line name reports 49 px of scroll height in a 47 px box
  with nothing clipped. Counting the line boxes is the rule the clamp states: a 24 character name must need two lines or
  fewer and not overflow sideways at every supported width, and a 60 character name at 320 must need more than two and
  be shown as two.

## [9.72] - 2026-12-08 (build 972)

### Fixed

- The home screen is drawn in tests again. Every test since 2026-12-05 injected a flag that hid the home screen, so no
  test had drawn it in three days, and the two defects that lived there (a browser profile leaked on every launch, and a
  close that cost four seconds) only became visible once the flag was removed and the harness had to start the game with
  a real click on «لعبة جديدة».
- The harness deletes each browser's profile directory when the browser exits, and a preflight check refuses to start the
  gate on a box whose memory or /tmp is already exhausted, instead of failing forty groups later with an unnamed timeout.

### Changed

- t559 measures its seven sizes in one browser with a fresh context and page per size instead of fourteen launches: 122
  assertions in 98 s. The launch count was never what the test measured.
- Version, build, `version.json` and the service worker's build move to 9.72 / 972 together, so the in-app update path has
  the same number on both sides.

### Tests

- 68 tests in `check.sh`, all passing on this tree, and t559 keeps the same coverage at a tenth of the launches.


## [9.71] - 2026-12-08 (build 971)

Bank v440, 5053 items, 17 categories. This is the version running on the live site.

### Fixed

- The empty slot on the board is drawn as the slot the family expects instead of a blank card.
- A picture question shows a thumbnail of the image inside the chip, with a lens that opens it full size, instead of the
  word «صورة» on its own.
- The bank moved to v440: 27 duplicate questions replaced, 40 hints that stated the answer outright rewritten, 3 repeated
  emoji cleaned up, and one question that was simply wrong replaced.

### Added

- A lock button in the modal, so a stray tap cannot dismiss the panel the family is reading.

### Known at release

- If the picture arrived after the card was drawn, the chip stayed the word «صورة» instead of the thumbnail. Fixed in
  9.72, which is why 9.72 exists.


## [9.69] - 2026-12-08 (build 969)

### Fixed

- The home screen opens on a cold load again. `openHome()` was called before `FQ.hScene` was defined, and the
  ReferenceError was swallowed by a silent catch, so the page stopped on the "how to play" screen and never drew the
  home. The defect was present in every build in the repository from 2026-12-05, which is every version that shipped
  in that window.
- The home title was clipped at the top at 320x568, 360x440 and 360x640, and clipped on the left at narrow widths. One
  mechanism now sets both axes.

### Changed

- Dead code removed: 24 unused variables, 39 declaration lines, one dead fallback, and the 9.59 comment that described
  a mechanism the code no longer had.

### Tests

- New t572: a clean load with no parameters at seven sizes - `#home` exists and is drawn, the game name sits inside the
  banner, no DIAG line from 19-board-and-turns and no TypeError, and no console.error at load.


## [9.68] - 2026-12-08 (build 968)

### Fixed

- The question text has a 20 px floor. The rule at 41-board-question.css:242 is `max(20px, var(--qtext-fs,
  clamp(...)))`, so the 15 px type at 360x440 and 375x450 is gone while a question that has to shrink still may.
- The winner sheet's bottom padding is 10 px, and 6 px under 340 px of width: the 320x568 winner screen is 568 in 568
  with both tiebreak cards drawn, where it was 572 in 568.

### Changed

- The dead `--fq-cardmax` declarations are deleted, along with the 9.60 comment claiming a measurement the code no
  longer made and the stale sentence in 18-flow.js. Computed max-height is `none` and the card height is identical to
  a tenth of a pixel at six sizes before and after.

### Tests

- New t571: geometry assertions with numbers at eight sizes - question text at least 20 px where CSS sets it, a shrunk
  question never under 16 px, the drawn picture whole with a floor or the chip as the top element, the action bar
  inside the card, and the winner screen's page no taller than the viewport with both tiebreak cards drawn. Three
  plants (fs15, picshrink, barout, onecard) each fail it.


## [9.67] - 2026-12-07 (build 967)

### Changed

- The winner screen is a results sheet. The first screen keeps the title, the trophy, both highlight cards, both team
  cards with score and rank, and the three buttons as the page's last row; the footer is no longer sticky. The rank
  badge appears only where the podium is not drawn, below 760 px of height.
- The six per-player rows, the category chips, the best-category line and the player-name line are folded behind one
  «تفاصيل اللاعبين» row, closed by default. It opens as a panel over the screen with its own close button and its own
  scroll.
- On a screen 480 px tall or shorter the trophy is a 40 px icon above the title and the block padding drops from 26 to 8.
- The winner block's z-index rises to 60 while the details are open, so the confetti layer cannot paint over the panel.


## [9.66] - 2026-12-07 (build 966)

### Fixed

- The «جاوب: <name>» line under the header wraps to a second line when a team name is long, and clamps there with a
  visible ellipsis as the fallback: `white-space: normal`, `overflow-wrap: anywhere` and a two-line clamp under 600 px
  wide, no font shrink and no viewport-specific rule. The old short-screen override that set `text-overflow: clip` on
  that line is gone. At 320x568 with a 77-character name the box holds about 43 px and the text about 88 px over two
  lines, the second line ending in an ellipsis, and the page does not scroll; a picture question at 320x568 behaves the
  same, and the team chip with that name stays inside its border instead of running over the timer ring.
- The picture row at 820x1180 moves its cap up by the leftover, so the picture takes the slack and the action bar stays
  on the card's bottom edge.
- The landscape tie screen keeps its three instruction lines with the page height equal to the viewport.

## [9.65] - 2026-12-07 (build 965)

### Fixed

- The play header on a phone is two rows: the turn dot and the score on the first, the team name on its own row at the
  full width of the chip, wrapping instead of ellipsising, with a 16 px floor. «الفريق الأحمر» is whole on one line at
  16 px at 320, 390 and 412, and the longest name the setup allows («الفريق الأحمر الكبير جدا») is whole in two lines.
  The name box is 109 px at 320, 144 at 390 and 155 at 412; the bar is 52 px with a normal name and 71 px with 24
  characters, against 48 px before.
- 820x1180 is inside t548's asserting matrix again and passes: under 0, above 10, topBand 293, botBand 292. The matrix
  reads "6 sizes pass, 0 known fail", and the parked size from 9.63 is gone.
- t534 asserted that a shared answer across two topics is placed exactly once. The board only promises at most once,
  and each topic draws 4 of its 6 items, so a topic omits any given item with probability 1/3 and both omit the shared
  one about one run in nine: the test was red at random, not the game. It asserts at most once now, with the
  arithmetic and the 36/4/0-of-40 measurement recorded beside it.

### Changed

- The gate identifies the tree it ran on, not just a commit: it stamps on `git diff HEAD`, and in a tree with no .git
  the stamp is the hash of the files themselves. Before this, two different trees carrying the same bank got the same
  stamp and 63 cached greens were served for the wrong tree.
- The gate counts its own verdicts: a test that was wanted and never reported is a failure, and a run that wanted
  nothing at all is a failure too, so "ALL CHECKS PASSED" can no longer be printed by a run that ran nothing.
- A gate group no longer repeats the prepare block it has already passed (FQ_SKIP_PREP is honoured): about 5 s off
  each of the 63 groups.
- t548's known-fail line reaches the gate log on a passing run.
- The 9.63 entry is restored here. It was written for 9.63 but the 9.64 build was made on a tree that did not
  carry it, so the changelog shipped with 9.64 jumped from 9.64 straight to 9.62. The entry is as it was written at the
  time; only its place in the file was missing.

## [9.64] - 2026-12-07 (build 964)

### Fixed

- The winner title fits any team name the setup allows. The name line shrinks to a 20 px floor and then wraps to a
  second line, and it never truncates. Before this it was fitted on a shorter name: the longest name the setup allows
  («الفريق الأحمر الكبير جدا», 24 characters) needed 356 px in a 274 px box at 320x568 and 82 px was cut. Measured
  after the fix with that same name at all nine sizes: 274 px in 274 at 23 px on 320, 344 in 344 at 28.64 on 390,
  366 in 366 at 30.9 on 412, and whole at 360, 820x1180, 915x412, 1056x660 and 1920x1080.

### Added

- t565 carries the auditor's exact 24-character name at all nine sizes, so the class is measured, not one sample of it.

## [9.63] - 2026-12-07 (build 963)

### Changed

- The mini-game's items read «إجابات» (plural) everywhere, the chain rule is one sentence of text, the starter has
  alternates, and the bus scoring table is on screen.
- The mini-game header is 89 px at 320x568 instead of 215, and the title is whole at 17 px.
- The winner title is «الفايز» on its own small label, with the team name alone on the big line at full width. At
  320 px it is whole: 274 px in 274 px, where it was 291 px in 274 and clipped.
- «الفايز» is spelled one way everywhere; dialogs sit above toasts and the action bar sits above the confetti.
- A question's text shrinks to fit instead of scrolling, with a 16 px floor and an overflow measurement that says
  when even that is not enough. The fit costs six layouts instead of eighty.
- A picture gives way before the type does, so a picture question keeps its question whole.

### Fixed

- The mini-game score line is back on the 14 px floor.

### Added

- Harness: every browser call has a 45 s deadline, the teardown waits by polling live processes instead of a fixed
  sleep, and a failing test prints its exit code and its first error line.


## [9.62] - 2026-12-07 (build 962)

### Fixed

- The tie screen's two team buttons are on the screen at every size, at full size, without scrolling and without the
  block being scaled. They sat at 642..712 in a 412 px viewport at 915x412, at 665..740 in 660 at 1056x660, and
  mostly off at 320x568. On a short screen the trophy is 48 px, on a 320 wide phone it steps aside, and on a landscape
  phone shorter than 430 px it moves beside the title, so the buttons keep their size. The note stays, as one line
  («أسرع فريق يجاوب صح يكسب») on a landscape phone.
- The tie buttons wear the game's own colours (terracotta and mint). They were Tailwind cyan and orange, colours that
  appear nowhere else in the game.
- The winner screen is no longer scaled. An end-block fit scaled the whole screen when it ran past the viewport, so the
  title was drawn at 17 px on a 320 phone and 22 px at 915x412 while its own transform read as none. Nothing on either
  end screen is scaled now; the winner screen scrolls instead, because it is a report you read.
- The winner title stays on one line: its type shrinks to fit and below a 36 px floor the ellipsis takes over. The best
  player line under the podium does the same, so a 24 character team or player name never wraps a lone word.
- The cancel button in the lifeline confirm dialogs («حذف إجابتين», «تلميح») rendered as an empty 48x61 box: the
  button's markup was broken inside the template literal. It reads «إلغاء» again.
- «دور فريق الفريق 2» is gone. One helper builds a «team X» sentence and adds the word «فريق» only when the name does
  not already start with it, so the default team name is no longer doubled in the turn, playing and time up lines.

### Added

- t564 header overlap: the card centres in the band under the teams bar at the seven audited sizes, driven by playing,
  in the plain and the four-choice state. Ten consecutive passes before it was wired.
- t565 end screens: nine sizes, one process per size through a seam that reaches the end screen by the app's own route,
  plus one full play-through per run that proves the seam matches reality. Asserts the tie buttons are on screen at full
  size, the team colours, that nothing is scaled (drawn height over layout height), the one line title and best player
  name, and that the tie note is present.
- t566 lifeline confirm dialogs: no unlabelled button, the cancel button reads the cancel string.
- t567 team word: four name cases (default, already «فريق», plain, «الفريق ...») never double the word.
- t548 measures the top band under the teams bar, the same band the card is centred in.

## [9.61] - 2026-12-07 (build 961)

### Fixed

- The swipe hint under a question («اسحب لتحت...») is gone. It told the player to scroll a card that no longer scrolls.
- The action bar is the card's last row and the card ends at its bottom edge. On a stage taller than the card the
  leftover is split evenly above and below, so there is never one band of background under the card.
- The picture chip is at least 44x44 with the same label and title, and it sits in the header row, so a tap on it
  always reaches it. At 320 px the counter moves into the who row and the who label still reads whole.
- The picture on a phone is behind the chip and the card no longer carries 8-10 px of phantom scroll.
- The answer label reads «جاوب:» instead of «جاوب::».
- The 1920 picture draws at 144x96, above the 120 px floor.

### Added

- check.sh compares the committed page with a fresh build from src (page drift), so the page and the source cannot
  come apart again.

## [9.60] - 2026-12-07 (build 960)

### Fixed

- Question screen, every size: the action bar is now a row of the question card instead of a bar drawn over it, so
  nothing can sit under it. At 1920x1080 that closes the last 4 px, and the dead space above the bar is measured at
  4 px or less at every audited size.
- Question screen, short stages (320x568, 915x412) and the phone: the picture leaves the row and a chip in the header
  opens it, so the four choices, the answer row and the lifelines keep their room. A two-picture question leaves the
  row the same way, and the chip opens every picture of the question.
- Question screen: the question text never goes below 20 px. When the room runs out the arrangement changes (gaps,
  then a compact counter, then the picture behind the chip, then the card scrolls with the bar as its last row),
  never the type size.
- «سؤال N من M» is back on every size, written «١/٤٢» when the header is tight.
- The 390x844 phone fits with twelve pixels to spare instead of exactly zero.

### Added

- t559: the geometry of the question card at the seven audited sizes (390x844, 360x640, 320x568, 820x1180,
  1920x1080, 1056x660, 915x412): drawn picture width, question font, the counter, dead space, scroll and clipping.
- t561: the picture chip, opened and closed, with the question and the game state unchanged.
- t548 extended: a picture question keeps every lifeline on screen, big enough to tap and above the bar.

## [9.59] - 2026-12-06 (build 959)

### Fixed

- Question screen on a short phone: all four choices are on screen without scrolling at 390x844, 360x640, 320x568,
  915x412 and the sizes between (measured with `tests/t559.js` at seven sizes). Four causes, each fixed where it
  lives: the question text was pinned at 28 px by an important rule, the choices were one per row on a phone (now two
  columns), the picture was capped by screen height instead of by the room left in the card, and the question text
  on a big screen took half the card.
- The picture is sized in CSS only (no measuring). It is always whole. With the choices showing and a long question
  it can shrink to 48 px on a phone; on a screen with room (900 px wide or 1000 px tall, never under 600 px tall) it keeps at least 120 px.
- Home screen at 320 px wide: no tile hangs off the edge (columns may shrink, labels may wrap to two lines).
- Question card at 820x1180 had 3 px of sideways scroll: the timer ring box was not square.
- `t460` no longer races the card's entrance animation; `t559` is new and covers the question, picture, challenge
  and home screens, and the over-shrink case.

## [9.58] - 2026-12-06 (build 958)

### Changed

- Every word on every screen now comes from one strings table (`src/js/00e-strings.js`): 21 files carried 832
  Arabic literals and now carry none, with six content files named and excluded for a reason. The page is the same
  page; the wording has one home, so a rewrite of the instructions is one file and not thirty.
- `gate.sh` is the one entry point for the whole gate and one verdict: it runs every test check.sh knows about, one
  per call, and a test that never printed PASS counts as never ran. It calls check.sh through `bash`, so a tree
  restored without executable bits still runs.
- The five update tests (t410, t411, t535, t536, t537) are back in check.sh. They had been in the tree but not in
  the runner since 9.53, which is how they stayed silent. t410 now checks the worker's own decisions
  deterministically, with no browser and no stopwatch; the other four drive a real service worker through an
  update, a CDN skew, an offline load and the cache cleanup.

### Fixed

- A strings regression the gate caught: the settings file picker carried `toast(STR(...))` inside an `onchange`
  attribute, a new inline handler and a global looked up at click time. The handler is a plain `bbFile(...)` call
  again and the confirmation is shown by `bbFile` itself.

## [Unreleased]

- Repository state: app 9.52 (build 952); the live question bank is v277, 3,511 items. The bank is published on its own schedule, so the live bank runs ahead of the built-in one.

## [9.52] - 2026-12-05 (build 952)

### Changed

- The choices are shuffled for every question and stay in that order for as long as the question is on the board, so the right answer is no longer always in the same place.
- The board no longer deals the same answer twice, once in the main cell and once in the alternate.
- A release check now fails if the page registers its service worker with a build number other than its own.

Question bank: v112, 1,971 questions.

## [9.51] - 2026-12-05 (build 951)

### Fixed

- The hint lifeline refuses on a question that has no hint text: it says so in one line, spends nothing, and the charge is not used.

Question bank: v112, 1,971 questions (unchanged).

## [9.50] - 2026-12-05 (build 950)

### Changed

- New stylesheets must prefix their selectors, and a ratchet stops the unprefixed count from growing: 2,073 down to 2,066 in this build. The wheel is the first file converted, and the media queries moved into their own file.

Question bank: v112, 1,971 questions (unchanged).

## [9.49] - 2026-12-05 (build 949)

### Added

- The modes registry (seam 2), with the contract that a mode may not write score, log or turn state and has to award through one centre function.

### Changed

- The built-in question bank was refreshed to v112, 1,971 questions.

Question bank: v112, 1,971 questions.

## [9.48] - 2026-12-05 (build 948)

### Added

- The action registry (seam 1): a new `00b-actions.js`, one listener on the document, and `data-action` names that cannot be registered twice. Old screens keep their inline handlers and a ratchet stops that number from growing, so new work has one clean place to go without a rewrite.

Question bank: v100, 1,955 questions (unchanged).

## [9.47] - 2026-12-05 (build 947)

### Fixed

- t460, which had been failing intermittently, is root-caused and fixed.

### Changed

- The README no longer quotes a question count that goes stale. The page itself changed only in the two version lines.

Question bank: v100, 1,955 questions (unchanged).

## [9.46] - 2026-12-05 (build 946)

### Changed

- CI screenshot paths and the t66 test name were corrected, the README was rewritten, and the approved Arabic wording fixes went in.

Question bank: v100, 1,955 questions (unchanged).

## [9.45] - 2026-12-05 (build 945)

### Fixed

- Four clean-clone fixes: the check.sh test path, the t500, imp_auto and mkvar paths, the cdp chrome lookup (which now uses a temporary profile), and build.py making the protect pass optional. The t66 skip rule now keys off FQ_FINAL_BANK.

Question bank: v100, 1,955 questions.

## [9.44] - 2026-12-05 (build 944)

### Changed

- The gate runs from a fresh clone: the staging hacks came out of the CI workflow, and the test and cdp paths were fixed so a clone builds the same way the working tree did.

Question bank: v99, 1,934 questions (unchanged).

## [9.43] - 2026-12-05 (build 943)

### Changed

- Top-level CSS names moved into a namespace, only where no inline handler references them: 21-room-scene first, then 25-perf.

Question bank: v99, 1,934 questions.

## [9.42] - 2026-12-05 (build 942)

### Changed

- Stylesheet sections were moved at file level, so each file holds one thing. A 240-shot screenshot matrix against the result found no differing files.

Question bank: v98, 1,913 questions.

## [9.41] - 2026-12-05 (build 941)

### Fixed

- The phone header, which was drawing over the top of the screen.

Question bank: v97, 1,895 questions.


## [9.40] - 2026-12-05 (build 940)

### Fixed

- A half-downloaded page can no longer be saved or served: only a complete copy is kept, and a saved copy that is not whole is ignored. Nothing changes on screen when the copy is whole.
- If the app starts without its question bank, it now clears its own saved copy and asks for a fresh one once, instead of sitting blank.
- The question bank downloads on a slow connection: it gets a longer budget and one retry before giving up.
- The saved question bank is checked question by question now, so a bank of broken questions is refused and the built-in one plays instead of empty cells.

## [9.38] - 2026-12-05 (build 938)

### Changed

- A slow connection no longer looks like no connection. The update check waits longer and tries once more before giving up, and then says it could not check rather than saying the tablet is offline.
- In Settings, the image room now says it is still loading while the pack downloads, instead of saying it is not available yet, and the row updates itself when the pack arrives.

## [9.37] - 2026-12-05 (build 937)

### Added

- 21 new questions about transport: vehicles, the metro and the road (question bank v93, 1,884 questions).

### Changed

- The stylesheets now load in a fixed, numbered order that the build checks. If a file is missing from the order or sits in the wrong place, the build stops instead of shipping. Nothing changes on screen.

## [9.36] - 2026-12-05 (build 936)

### Changed

- Nothing changes on screen. The stylesheet that draws the settings screens is now named as the late layer, the one that has to load after the theme and play styles, which is what keeps those screens looking the way they do.

## [9.35] - 2026-12-05 (build 935)

### Changed

- Nothing changes on screen. The font declarations moved to the top of the stylesheet, so they are read before the rules that use them.

## [9.32] - 2026-12-05 (build 932)

### Fixed

- The hint button no longer appears on "who am I" questions or on questions where the team types the answer, where it could only ever do nothing.

## [9.31] - 2026-12-05 (build 931)

### Changed

- Small labels and headings take their letter spacing from the design again, instead of every element on the page being forced to normal spacing.

## [9.30] - 2026-12-05 (build 930)

### Changed

- Nothing changes on screen. This build only tidies the stylesheets: every colour, size and position stays as it was.

## [9.29] - 2026-12-05 (build 929)

### Changed

- Moved the last theme colours onto the design tokens. Nothing changes on screen.

## [9.28] - 2026-12-05 (build 928)

### Fixed

- Retried the image-room pack once when the first load failed, so the room no longer stayed drawn for the rest of the session.
- Fixed a startup error where the home screen asked for pictures before the picture module had loaded.

## [9.27] - 2026-12-05 (build 927)

### Fixed

- Made team names and scores readable on the emerald, matte and majlis themes.

## [9.26] - 2026-12-05 (build 926)

### Fixed

- Made team names and scores readable on the warm theme.

## [9.25] - 2026-12-05 (build 925)

### Added

- A device speed setting (auto, light, full) that drops blur and heavy shadows on slow tablets.

## [9.24] - 2026-12-05 (build 924)

### Changed

- On wide screens the picture in a picture question now sits beside the question text, so it can stay large.

## [9.23] - 2026-12-05 (build 923)

### Fixed

- A picture can no longer push the help buttons under the answer bar; it shrinks to fit instead.

## [9.22] - 2026-12-05 (build 922)

### Changed

- Raised the smallest text to 14 px across the screens.

## [9.21] - 2026-12-05 (build 921)

### Changed

- Reworded the credits screen and updated its list of photo sources.

## [9.20] - 2026-12-05 (build 920)

### Changed

- Internal stylesheet cleanup, with no intended change on screen.

---

Everything before 9.20 lives in the git history: `git log --oneline -- version.json` walks the version numbers, and `git log -p -- src` shows what changed in each one.
