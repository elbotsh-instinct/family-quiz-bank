# مسابقة العيلة (Family Quiz)

An Arabic (RTL) quiz game for two teams on one shared tablet, built and shipped as a single HTML file.

**Play:** https://elbotsh-instinct.github.io/family-quiz-bank/

![Home screen](docs/screenshot.png)

## Features

- Two teams on one screen: a category board worth 10, 20 or 30 points, turn tracking, and undo of the last move.
- 1,800+ questions in a pool of categories you switch on per game: دين، جغرافيا، تاريخ، كورة قدم، ألغاز، معلومات عامة، من أنا، ترتيب، صح أم خطأ، أكمل المثل، الدخيل، إيموجي، رتب الحروف، أمثال شعبية مصرية، أعلام، معالم حول العالم، صور وكلمة. A game uses whichever subset you tick, and the rows per category decide how many questions each one brings, so the list can grow without this page going stale. Picture rounds (flags, landmarks, drawn word pictures) come from the same pool.
- Lifelines: choices (halves the points), a hint, and a question swap.
- Seven mini games between rounds: bidding, taking turns, speed question, speed true/false, word chain, "who am I", and complete the bus.
- Offline first: one file plus a service worker, all state on the device, with backup and restore.

## Quick start

```bash
python3 build.py --bank bank.json --out dist      # build into dist/
FQ_TESTS=$PWD/tests bash check.sh bank.json       # build, static checks, play tests
python3 build.py --bank bank.json --out .         # release build in place
```

`check.sh` needs Node and Chrome, and a full run takes about two and a half minutes. `FQ_ONLY="t63 t74"` runs only the named tests. The t66 test needs `final_bank.json`, which is kept out of this repo. Run it as `bash check.sh`: the file is stored without the executable bit, so `./check.sh` does not work on a fresh clone. That is cosmetic and does not change the results.

## What is where

```
index.html          the built game (generated; do not edit by hand)
version.json        what the update button reads: {"version","build","minVersion","file"}
sw.js               service worker: the offline copy and the updater
manifest.webmanifest, icon-192.png, icon-512.png   web app files
bank.json           the shared question bank
build.py            builds src/ into one index.html
check.sh            build, static checks and play tests
hexcheck.py         colour ratchet: no new hex outside src/css/00-tokens.css
src/                53 files: index.template.html, css/ (22), js/ (26), static/ (4)
tests/              browser tests (t*.js) and their helpers, run by check.sh
img/                fl/ flags, lm/ landmark photos, rb/ word pictures, index.json
room/               image-room layer pack
docs/               the screenshot, and the art drop-in notes
```

## Why one HTML file

The service worker saves one file for offline play, the update button replaces that one file, the "export a copy" feature writes the game's own source back out of it, and the Android app bundles the same file. Splitting the build into many requests would break all four.

## Version and build number

`const VER` in `src/js/06-lifelines-undo-import.js` and `const APP_BUILD` in `src/js/17-app-update.js` carry the release. The build number is the version with the dot removed (`9.29` becomes `929`), it must always grow, and `check.sh` fails when the two disagree. Those lines, and the other marker lines the tests look for, must keep their exact spacing: a formatter breaks the update check and the export.

## Publishing

1. `bank.json`, if it changed. It is independent: the game fetches it at runtime.
2. `index.html`, plus `sw.js`, `manifest.webmanifest` or the icons if they changed.
3. `version.json` **last**.

Players are offered an update only after `version.json` changes, so the new `index.html` is always in place before they take it.

## Private questions

Private question sets stay on the device, in browser storage. They are never added to this repo, and never to any published file. The only bank in the repo is the shared `bank.json`.

## Licence

No licence has been chosen yet, so treat the code as all rights reserved until a `LICENSE` file is added.
Third-party images, flags and fonts keep their own licences: [CREDITS.md](CREDITS.md).


## Two things about a clean clone
- **The protect pass.** The shipped file is the plain build. `build.py` has a `--protect` option that runs `protect.js` from `FQ_GUARD_DIR` (default `/tmp/w/guard`), which is deliberately not published, and it is not used for the shipped build: on a clean clone `--protect` prints `protect: skipped` and builds without it, so the `index.html` in this repo is exactly what is served.
- **The export test.** `t66` needs a real bank file (`final_bank.json`) that is not published either. Without it the test prints `SKIP t66` with the reason and `check.sh` records a skip, not a pass. Set `FQ_FINAL_BANK=/path/to/final_bank.json` to run it.


## Ordering seams that are easy to break
These are held by file order and by exact text alone. Nothing in the code says so, which is why they are written here.
- **The light appearance beats the themes by loading last.** The settings row "الوضع الفاتح" (`CFG.light`, marked experimental) sets `html[data-light]`; its variable overrides live in `40-flow.css` and `41-board-question.css`, which load after `20-screens-details.css` and `30-themes-scene.css` and match the theme blocks at equal specificity. Move either file earlier in the manifest and the theme wins.
- **Two switches are both called light and are not the same one.** `data-light` is the light appearance above. `data-perf="light"` is performance mode (no blur, no heavy shadows, rules in `70-perf.css`). Do not merge them or read one for the other.
- **`render` is wrapped twice, and 18 must stay outermost.** `15-home.js` reassigns `render`, then `18-flow.js` reassigns it again around that. Reversing them drops the flow wrapper.
- **The browser tests wait for the app, not for a clock.** `tests/cdp.js` polls until the app's own state exists before a test evaluates anything. It used to sleep 800 ms, and a cold browser profile could take longer, which made a test fail with "X is not defined" and look like a broken build.
- **`.ans` in `24-mini-games.css` beats the bare `.ans` in `11-base.css` and the shared rules in `20-screens-details.css`** because it loads after them. Harmless today, since only a mini game emits that class; it will bite the day the main question screen starts using `.ans`.
- **Two spacing styles on purpose.** `const VER='9.xx';` and `const APP_BUILD=9xx;` have no spaces, because the update check and `sw.js` find them with a regex on that exact text. `const APP_NAME = 'مسابقة العيلة';` has spaces, because `build.py` reads it with its own regex and it is the one place the name is written. Both are read as raw text, not as code, so a formatter run over either one breaks something with no error message.


## Release check
`./check.sh` builds, checks JS syntax and marker lines, then runs the play tests (t63 full game, t66 final export, t74 mini games). Test scripts are copied in tests/ (t66 also needs final_bank.json, kept out of the repo on purpose).

## Shot gate (screens x themes x viewports)
`bash tests/gate-shots.sh [build/index.html] [outdir]` shoots the whole set with one command: 20 screens (16 normal plus 4 modals: the lifeline confirm, the hint confirm, score adjust, keyboard shortcuts) x 7 themes x 4 viewports (390x844, 360x640, 820x1180, 1920x1080) = 560 shots. It needs google-chrome, node 22 and python3 with Pillow, so it stays out of check.sh and runs at release time.
Compare with `python3 tests/pdiff.py BASELINE RUN`: it prints the differing files and how many differ by more than 2/255 in any channel.
A baseline lives in the repo as text, not as images: `python3 tests/shots-sums.py make OUTDIR tests/shots-baseline.sha256` writes the hashes, and `python3 tests/shots-sums.py check tests/shots-baseline.sha256 OUTDIR` proves a regenerated set matches.
Between changes, shoot the subset instead of the whole set: one theme across all screens and all four viewports, plus a board and an active question across all seven themes at two viewports, about 120 shots.
The 16 normal screens wipe any open dialog before the shot so they stay comparable with older sets; the 4 modal screens keep it on purpose.

## Inline handler ratchet (t520)
`grep -rohE '\bon[a-z]+="' src/js` counts inline handler attributes. The count is 208 and the ceiling lives in `tests/handler-baseline.txt`; `check.sh` fails when the count goes above it. It only ever goes down, and the number in the file is the authority, not anything remembered. It counts text, so a comment that contains `onclick="` will also trip it.

