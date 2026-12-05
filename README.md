# مسابقة العيلة (Family Quiz)

An Arabic (RTL) quiz game for two teams on one shared tablet, built and shipped as a single HTML file.

**Play:** https://elbotsh-instinct.github.io/family-quiz-bank/

![Home screen](docs/screenshot.png)

## Features

- Two teams on one screen: a category board worth 10, 20 or 30 points, turn tracking, and undo of the last move.
- 1,800+ questions in 14 categories, plus picture rounds: flags, landmarks, and drawn word pictures.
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
