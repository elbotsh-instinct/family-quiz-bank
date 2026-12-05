# Art drop-in and other repo notes

These notes lived in the old README. They are the instructions for dropping in artwork, and the few places in the build that look odd on purpose.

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

## Design tokens and the hex ratchet (cleanup stage 1, build 9.10)

`src/css/00-tokens.css` holds the colour, spacing, radius, shadow and type-size tokens (`--fq-*`). They are not used yet.
`python3 hexcheck.py` (run by check.sh) fails when a css file gets a hex colour it did not have before. As hex values
are replaced by tokens, run `python3 hexcheck.py --update` to lower tests/hex-baseline.json. Visual check for every
cleanup stage: `allshots.sh` (tests/shots.js) takes all screens x 7 themes x phone/tablet/TV, `pdiff.py` compares two sets.
