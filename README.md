# مسابقة العيلة (Family Quiz)

Offline Arabic (RTL) quiz game for one shared tablet, two teams. The game is **one HTML file** (`index.html`) on purpose: the service worker, the in-game update button, offline use and the Android app's bundled copy all depend on that.

## Layout

```
index.html            built game (generated, do not edit by hand)
version.json          what the "update" button reads: {"version","build","file"}
sw.js, manifest.webmanifest, icon-*.png   web app files
bank.json             question bank (separate project, loaded online by the game)
build.py              builds the game from src/
src/
  index.template.html page shell with two placeholders (/*@CSS@*/ and /*@JS@*/)
  css/NN-name.css     style files, joined in name order
  js/NN-name.js       script files, joined in name order
  static/             files copied as-is next to index.html
```

CSS and JS files are joined in file-name order with nothing added between them, so the number prefix is the load order.

## Build

```
python3 build.py --bank bank.json --out dist
```

Writes `dist/index.html` (game with the built-in offline bank), `dist/version.json` and the static files.
Version: `const VER` in `src/js/06-lifelines-undo-import.js` and `const APP_BUILD` in `src/js/17-app-update.js`. Raise both for every release; `build` must always grow, or the update button will not offer it.

## Publish (order matters)

1. `bank.json` (if changed) can go any time, it is independent.
2. Upload `index.html` (and `sw.js` etc. only if changed).
3. Upload `version.json` **last**. Players see the update only after this file changes, so the new `index.html` is always already there.

## Rules for private questions

Private question sets stay on the device (browser storage). They must never be added to this repo or to any file that is published.

## Status

The code is being cleaned in small phases (split into files, formatting, dead CSS removal, fewer `!important`). Every phase must keep the screens pixel-identical and pass the tests before it ships.

## Do not reformat these lines
The game reads its own source text, so these lines must stay exactly as written (no spaces around `=`):
`const VER='..';`, `const APP_BUILD=..;`, `const SRCB='';`, `const PRE=null;`, `const SAMPLE=[`, `const TYS=`.
Running a code formatter over them breaks the update check or the final-file export. build.py and the tests catch it.

## Home slots (Round 5 art drop-in)
- Room: set `--home-room-img: url(...)` on `.home` and `data-room="img"` on the `.home` element; the drawn SVG scene is then hidden.
- Logo: `HLOGO` in src/js/15-home.js is the only place the logo markup lives.
- Icons: use `ico('name')` (src/js/02-state-and-storage.js) for drawn icons. Do not use emoji as icons.

## Room styles (8.6)
- Settings > Appearance > Room style: "drawn room" (the SVG room, default and fallback) or "image room".
- The image room reads `room/pack.json` (same folder as index.html): `{"v":1,"layers":{"cat":{"src":"room/cat.png"}, ...}}`.
  `src` is a file path or a data URI. Optional `x,y,w,h` (room space 800x700) overrides the default spot in `ROOMLAY` (js/22-room-layers.js).
- Layer ids: window, curtains, art, clock, shelf, lamp, armchair, sofa, cushions, throw, rug, table, tea, bowl, cat, plant.
- Pictures are drawn on solid green. The game keys the green out once. A layer with no picture stays as the SVG drawing.
- Animations stay attached to the layer: lamp glow, tea steam, cat breathing and zz, clock second hand, plant sway, curtain sway.
- The "image room" button is disabled until a pack exists.

## Picture questions (8.7)
- Categories added at the end: أعلام (14), معالم حول العالم (15), صور وكلمة (16). Old saved boards are padded, nothing is lost.
- Question fields: q, a, ch, hint, ex as before, plus imgs (ids), alt (descriptions, kept as ialt; an array, not the old replacement-question object), ops (shown between pictures, default "+").
- Pictures are files in img/ with img/index.json mapping id to file. They are kept in the Cache API (fq-img), fetched in the background when online. A missing picture shows its description.
- qPics(q) in js/23-pictures.js builds the pictures block; styles in css/16-pictures.css.

## Release check
`./check.sh` builds, checks JS syntax and marker lines, then runs the play tests (t63 full game, t66 final export, t74 mini games). Test scripts are copied in tests/ (t66 also needs final_bank.json, kept out of the repo on purpose).

## Design tokens and the hex ratchet (cleanup stage 1, build 9.10)
src/css/00-tokens.css holds the colour, spacing, radius, shadow and type-size tokens (`--fq-*`). They are not used yet.
`python3 hexcheck.py` (run by check.sh) fails when a css file gets a hex colour it did not have before. As hex values
are replaced by tokens, run `python3 hexcheck.py --update` to lower tests/hex-baseline.json. Visual check for every
cleanup stage: `allshots.sh` (tests/shots.js) takes all screens x 7 themes x phone/tablet/TV, `pdiff.py` compares two sets.
