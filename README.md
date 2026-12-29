# مسابقة العيلة (Family Quiz)

Offline Arabic (RTL) quiz game for one shared tablet, two teams. The game is **one HTML file** (`index.html`) on purpose: the service worker, the in-game update button, offline use and the Android app's bundled copy all depend on that.

## Supported screens

The game is built for the shared tablet it is played on, and it claims a range rather than every screen there is:

**320 to 1200 px wide, 440 to 1180 px tall.** Everything inside that range must pass every screen test, and the tests
measure both corners of it (320x440 and 1200x1180) plus the phones and the tablet the family actually plays on. Nothing
outside the range is claimed. Below 320 px wide the question card is not supported and will not be fixed: that is a
decision, not an oversight, and it is written here so a future reader knows it was made.

The tested sizes live in `tests/sizes.js`, in one place, and every test that renders a screen takes its list from there,
so a screen cannot quietly opt out of a size by keeping a private list.

## What it does

- Two teams, one shared screen. The tablet is passed around, so the game never assumes one person is holding it.
- A pool of categories you switch on per game: دين، جغرافيا، تاريخ، كورة قدم، ألغاز، معلومات عامة، من أنا، ترتيب، صح أم خطأ، أكمل المثل، الدخيل، إيموجي، رتب الحروف، أمثال شعبية مصرية، أعلام، معالم حول العالم، صور وكلمة. A game uses whichever subset you tick, and the rows per category decide how many questions each one brings, so the list can grow without this page going stale.
- Points per row: 10, 20, 30, 40, 50, 60, 70. A round is any number of rows, so the game can be a quick 15 minutes or a long night.
- Lifelines per team: hint (costs 5 points), halve the choices, and undo. All are switches and can be turned off.
- A timer per question with pause and reset, and an optional shortened timer for steal questions.
- Quick games between rounds: who am I, buzz and steal, true/false, and an optional punishment wheel with a list you can edit.
- A built-in editor: type questions by hand, paste them as text and let it parse them, or import a backup. It checks the bank, shows what is missing, and keeps both teams with the same number of questions.
- Backup and restore as one file, with a safety snapshot before any restore, and no way to load a newer backup into an older build by accident.
- A final round: the last questions are exported as a separate single HTML file with the sample questions replaced by an empty list, so the file that goes on the TV holds only what that night needs.
- Works offline after the first load, and has an update button that fetches the new version when the tablet is online.
- Arabic RTL throughout, with a font floor so nothing is unreadable on a TV across the room, and a performance mode for older devices.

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

## The page is built, never edited

`index.html` at the root is what GitHub Pages serves, and it is only ever the output of `build.py` from `src/`. Editing it by hand puts work in the page that no source file owns, and the next normal build reverts it without an error.

That is not hypothetical. On 2026-12-20 the tree was found building a page at 1013 while the site served 1018, and the served page carried the whole of builds 1015-1017 - the row-sized board chip, the countdown that stopped taking a tap, the few-topics board and the winner screen's score line - none of which existed in `src/`. `APP_BUILD` in `src/js/17-app-update.js` still said 1012, so a rebuild dropped all of it and said nothing.

Two checks hold the line now, both cheap enough to run before any publish:

- `python3 driftcheck.py` - the committed page against a from-source build, byte for byte, with the embedded bank masked.
- `python3 pageguard.py` - the same comparison with the page's own base64 source copy masked too, plus every fact by name: the build number in `src`, the page, `sw.js` and `version.json`; the bank version in `bank.json`, the page and `sw.js`; and the shipped CSS and markup that no number covers (the nine markers listed at the top of the script).

`check.sh` runs both at the top of its prepare block, and `.github/workflows/page-guard.yml` runs the guard on every push without waiting for the 20-minute browser suite. Neither proves a hand-uploaded file came from the tree: the guard proves the tree is right, and a publish still has to be built from `src/`.

`pageguard.py` prints a note, not a failure, when the served page's embedded source copy or `sw.js`'s first-line comment names a build one behind the page's own number. That is what a hand-edited build token leaves behind - it is the 2026-12-20 publish - and the next real build writes both from `src/`.

## Two things a clean clone cannot reproduce
- **The protect pass, and why it is not used.** `build.py --protect` can minify and obfuscate the output, and it needs `protect.js` from `FQ_GUARD_DIR` (default `/tmp/w/guard`), which is deliberately not published. The shipped file is **not** built with it: the published `index.html` is the plain build, so the gate tests exactly the file that ships and there is no untested obfuscated copy of the game anywhere. A clean clone therefore reproduces the shipped page from source, which is what `driftcheck.py` and `pageguard.py` check; `build.py` only prints `protect: skipped` when someone asks for `--protect` without the guard present.
- **The real question bank.** The family's own questions (`final_bank.json`) are never published. The export test therefore runs against a committed fixture, `tests/fixtures/export_bank.json`: 42 questions built to break an exporter (a script close tag inside a question, quotes and apostrophes, U+2028, heavy diacritics, mixed Arabic and Latin, emoji, an empty option, a very long option). Set `FQ_FINAL_BANK=/path/to/final_bank.json` to run the same test against the real bank. With no bank found at all the test skips, and a skip is a failure when CI is set.

## The gate runs against a pinned bank

`bank.json` is edited several times an hour by the bank's own agents, so a gate that reads it cannot be reproduced and a live comparison cannot be allowed to stop a release. `check.sh` therefore builds and tests against `tests/fixtures/bank-pinned.json`, with its sha256 in `tests/fixtures/bank-pinned.sha256`. Two consequences:

- The pin moves only when the bank's **shape** changes (a new field, a renamed key, a new category level), and that is a deliberate edit: copy the new `bank.json` over the snapshot and rewrite the sha file in the same commit. Ordinary content churn (items added, options edited, hints removed) must never touch it.
- The live bank is still checked, but **advisory**: `check.sh` prints `ADVISORY bank: live bank is vX (N items), the gate pin is vY` and carries on. Drift is visible, not fatal.

The last step of `check.sh` rebuilds `dist/` from the repo `bank.json` and asserts the artifact carries it, so `dist/` always ends up holding what ships, not what was pinned.

## Publish (order matters)

1. `bank.json` (if changed) can go any time, it is independent.
2. Upload `index.html` (and `sw.js` etc. only if changed).
3. Upload `version.json` **last**. Players see the update only after this file changes, so the new `index.html` is always already there.
4. When a bank changed, the phones need it too: build the pack (`python3 pack_content.py --repo <tree> --out <dir> --expect-version v<version>`), put the zip and the manifest it wrote in the tree, and run `python3 pack_check.py` **before** the push. It is a required step, not a courtesy: it is the only thing that checks the manifest, the bytes it describes and the bank inside those bytes as one chain, and `check.sh` now runs the same script so a broken chain is a red gate rather than a thing a careful person might notice.

### A bank-only publish must change `sw.js`

The page's own update check compares `version.json`'s `build` against `const APP_BUILD` in `index.html`. A bank-only publish leaves the build alone, so that check reads as "nothing to do" and never fetches a new page by itself. What carries it is the service worker: `sw.js` names its cache `'fq-app-'+BUILD+'-'+BANKV`, so changing `BANKV` changes the script's bytes, the browser installs the new worker, and the worker's install step fetches the new `index.html` and `bank.json` into the new cache and drops the old one. If a bank publish ever leaves `sw.js` byte-identical, that path dies and only the page's raw `bank.json` sync is left. So any publish that changes `bank.json` must change `BANKV` in `sw.js` in the same commit.

**`BUILD` moves only when app code moves, and then `const APP_BUILD` in `src/js/17-app-update.js` moves in the same commit.** A bank-only publish changes `BANKV` and leaves `BUILD` alone - the cache key carries both, so the new bank still reaches every device. `version.json` never names a build that is not served. This is the rule `pageguard.py` enforces: the four places that hold the build number must agree, and src is one of them. Decided 2026-12-20, after six builds of app code reached the page and never reached src.

### Verify a current file from the live URL, the API or the asset - never from raw.githubusercontent.com

On the v625 release, raw.githubusercontent.com served badly stale copies of `bank.json` and `content.json` (v100 and v490)
while the site itself was current. It is not a source of truth for a current-file check in this repo. The three that
were right: the live Pages URL (`https://elbotsh-instinct.github.io/family-quiz-bank/<file>?cb=<random>`), the GitHub API
for metadata and commit contents, and the release asset downloaded from the URL `content.json` names.

### The `?cb=` cache-buster does not make that read fresh - check the headers, and say when you cannot

The live URL is the right source, but `?cb=<random>` does not do what it looks like it does. Measured on 2026-12-29:
`curl -sS -D headers.txt "https://elbotsh-instinct.github.io/family-quiz-bank/sw.js?cb=$RANDOM$RANDOM"` returned
`x-cache: HIT` with `age: 98`, and the same for `version.json` with `age: 231`, under `cache-control: max-age=600`. The
edge does not key its cache on the query string, so a random buster buys nothing there and a read can be answered from
an object cached ten minutes earlier.

That is not a theory: on the v624 publish an outside check read `sw.js` inside that window, got the pre-publish bytes,
and concluded the publish had left `BANKV` at `'v623'`. The committed blob had moved to `'v624'` in `6d0291c` and the
cache name with it; only the edge was behind. A digest on its own cannot tell a landing from a stale edge, so a readback
is three facts:

1. the served digest equals the digest of the blob in the tree at the commit being landed (`git show <sha>:<path>`);
2. `last-modified` on the response is at or after that commit's push;
3. `age` is reported, so a HIT of a ten-minute-old object is visible rather than implied.

`python3 served.py <commit-sha>` does all three for `version.json`, `sw.js`, `index.html` and `bank.json`, retries on a
bounded budget (default 6 attempts, 120 s apart - the edge window is 600 s), and when the three cannot be satisfied it
prints `READBACK FAILED` and exits non-zero. It never falls back to the bytes it happened to see: a landing we cannot
verify is a landing we do not claim. When the served bytes equal the parent commit's blob it says so, because "the edge
is one deploy behind" and "the file is wrong" are different problems.

### Verify the pack a few minutes after the dispatch, and retry once

A release asset is not downloadable the instant the upload step finishes. On v624 the asset URL answered 404 with 9 bytes seconds after the dispatch and the same URL returned the real 11,091,304 bytes three minutes later, so a check run immediately after a dispatch can read a healthy pack as a broken one. Verify no earlier than a few minutes after the dispatch, and retry the fetch once before calling it a 404. A phone that checks inside that window is not harmed - a failed check is retried at once rather than throttled - but a person verifying is.

None of that reaches the Android app. It reads `content.json`, compares that version with the bank version it is playing, and downloads the pack it names, verifying the byte count and sha256 before it swaps a bank in. A newer bank reaches phones only when `content.json` names a pack at or above it, which is what `pack_content.py` produces. Publishing a bank without moving `content.json` leaves every phone on the older bank, silently, because the app's own content check then answers "up to date".

### Rolling back a pack

A manifest whose version is not above the bank the phone is playing is ignored by design: `content_checker.dart` answers `ContentUpToDate` for `latest <= current`, and the only caller of `install()` sits in the `ContentAvailable` branch. So pointing `content.json` back at an older pack does nothing for a phone that already installed the newer one. That is deliberate: a silent downgrade would be a way to put old questions, or old bugs, back on a phone without anyone deciding it.

What actually rolls back, using the real case: v542 is live and turns out bad, and the last good bank was v539.

1. **Phones below the last good version.** Point `content.json` back at `content-v539.zip` with its own bytes and sha256. A phone still on its bundled v529 sees v539 above v529 and installs the good bank. A phone already on v539 sees an equal version and installs nothing, which is right. A phone that took v542 is untouched, because `v539 <= v542` reads as up to date.
2. **Phones that already installed v542: roll forward to v543.** Pointing `content.json` at v539 does nothing for them, because `v539 <= v542` reads as up to date. Build a v543 pack whose `bank.json` inside carries `"version": "v543"` and whose questions are the v539 content, because `install()` refuses a pack whose bank says a different version from the manifest. So the rollback bank is the old questions under a new version stamp, not the old file byte for byte, and the pack is published as `content.json` like any other.
3. **The website runs the other way.** The page's bank sync stores whatever `bank.json` it fetches as long as the shape is valid, with no version comparison, so reverting `bank.json` on main takes effect on the next page load. If the service-worker path should carry the revert too, change `BANKV` in `sw.js`, because that is what makes the browser notice.

None of this replaces the hash chain: whatever pack you publish, extract its `bank.json` and compare the sha256 with the file you meant to ship.

## Known bank defects, named

Two rows the validator reports as warnings, kept here so they are named work rather than background noise. Neither is fixed yet.

- **c11-0222** (أكمل المثل / صعب): the answer is already in the question's own stem. Same defect class as the picture stems the cover test was built for, and it needs the same treatment: the stem has to be rewritten so it does not contain or paraphrase the answer.
- **c19-0037** (لغة عربية / وسط): two choices differ only in spelling, `الكتاب` against `كتاب`, which makes the question unanswerable by anyone who does not already know which spelling the writer meant.

The rest of the warnings are the standing bulk set: categories that ship without hints, where the hint lifeline shows a placeholder. That is a content decision, not a defect.

## Rules for private questions

Private question sets stay on the device (browser storage). They must never be added to this repo or to any file that is published.

## Status

The code is being cleaned in small phases (split into files, formatting, dead CSS removal, fewer `!important`). Every phase must keep the screens pixel-identical and pass the tests before it ships.

## Do not reformat these lines
The game reads its own source text, so these lines must stay exactly as written (no spaces around `=`):
`const VER='..';`, `const APP_BUILD=..;`, `const SRCB='';`, `const PRE=null;`, `const SAMPLE=[`, `const TYS=`.
Running a code formatter over them breaks the update check or the final-file export. build.py and the tests catch it.

## Names that stay global on purpose (cleanup phase 2)
`src/js/00-ns.js` creates one shared object, `FQ`. Anything a cleanup batch can move goes there (`FQ.perf.*`, `FQ.hScene`, `FQ.mkQ`, `FQ.normQ`, `FQ.DCFG`, `FQ.CF`). Two kinds of name are left on the global scope on purpose, and a later cleanup should not "fix" them:
- Names the generated html reaches from an inline `onclick`/`onchange` string (170 of 422 top-level names when phase 2 ran). An inline handler cannot see inside an IIFE, so moving one means rewriting the generated html or adding `window.` assignments. Not worth the risk for tidiness. `js_inventory.py` (run as t511) prints every top-level name and fails the build on a duplicate.
- Names the app reads as its own source text: `VER`, `APP_BUILD`, `SRCB`, `PRE`, `SAMPLE`, `TYS` (see "Do not reformat these lines"). The same trap catches comments: writing that exact declaration text in a comment earlier in the file makes `indexOf` find the comment first. That happened once during phase 2 (the export threw), and t66 caught it.

## Ordering seams that are easy to break
These are held by file order and by exact text alone. Nothing in the code says so, which is why they are written here.
- **The light appearance beats the themes by loading last.** The settings row "الوضع الفاتح" (`CFG.light`, marked experimental) sets `html[data-light]`; its variable overrides live in `40-flow.css` and `41-board-question.css`, which load after `20-screens-details.css` and `30-themes-scene.css` and match the theme blocks at equal specificity. Move either file earlier in the manifest and the theme wins.
- **Two switches are both called light and are not the same one.** `data-light` is the light appearance above. `data-perf="light"` is performance mode (no blur, no heavy shadows, rules in `70-perf.css`). Do not merge them or read one for the other.
- **`render` is wrapped twice, and 18 must stay outermost.** `15-home.js` reassigns `render`, then `18-flow.js` reassigns it again around that. Reversing them drops the flow wrapper.
- **The browser tests wait for the app, not for a clock.** `tests/cdp.js` polls until the app's own state exists before a test evaluates anything. It used to sleep 800 ms, and a cold browser profile could take longer, which made a test fail with "X is not defined" and look like a broken build.
- **`.ans` in `24-mini-games.css` beats the bare `.ans` in `11-base.css` and the shared rules in `20-screens-details.css`** because it loads after them. Harmless today, since only a mini game emits that class; it will bite the day the main question screen starts using `.ans`.
- **Two spacing styles on purpose.** `const VER='9.43';` and `const APP_BUILD=943;` have no spaces, because the update check and `sw.js` find them with a regex on that exact text. `const APP_NAME = 'مسابقة العيلة';` has spaces, because `build.py` reads it with its own regex and it is the one place the name is written. Both are read as raw text, not as code, so a formatter run over either one breaks something with no error message.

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
`./check.sh` builds, checks JS syntax and marker lines, then runs the play tests (t63 full game, t66 final export, t74 mini games). Test scripts are copied in tests/ (t66 uses tests/fixtures/export_bank.json, and prefers final_bank.json when you point FQ_FINAL_BANK at it; that file stays out of the repo on purpose).

## The zip is inspected, not just the tree
`bash release.sh NAME` builds `/downloads/NAME.zip` from `dist/` and then runs `python3 zipcheck.py` on the zip itself. It fails if anything private got packed (a key file, a private bank, bytecode), if the page's version disagrees with `version.json` inside the zip, if the bank embedded in the page disagrees with the loose `bank.json` in the zip (that is how a stale v100 sat next to a fresh page in the 9.49 zip), or if a css file is in the zip but missing from `src/css/order.json`. `check.sh` runs the same check when `FQ_ZIP` is set, and prints a NOT RUN line when it is not, so CI says out loud that it has no zip instead of skipping quietly.

## Shot gate (screens x themes x viewports)
`bash tests/gate-shots.sh [build/index.html] [outdir]` shoots the whole set with one command: 20 screens (16 normal plus 4 modals: the lifeline confirm, the hint confirm, score adjust, keyboard shortcuts) x 7 themes x 4 viewports (390x844, 360x640, 820x1180, 1920x1080) = 560 shots. It needs google-chrome, node 22 and python3 with Pillow, so it stays out of check.sh and runs at release time.
Compare with `python3 tests/pdiff.py BASELINE RUN`: it prints the differing files and how many differ by more than 2/255 in any channel.
A baseline lives in the repo as text, not as images: `python3 tests/shots-sums.py make OUTDIR tests/shots-baseline.sha256` writes the hashes, and `python3 tests/shots-sums.py check tests/shots-baseline.sha256 OUTDIR` proves a regenerated set matches.
Between changes, shoot the subset instead of the whole set: one theme across all screens and all four viewports, plus a board and an active question across all seven themes at two viewports, about 120 shots.
The 16 normal screens wipe any open dialog before the shot so they stay comparable with older sets; the 4 modal screens keep it on purpose.

## CSS ownership rule (seam 3, build 9.50)
A new css file declares its owner in its first comment, `/* @owner fq-xx */`, and every selector in it must contain a class starting with `fq-xx-`, with no class from anywhere else. So a new file can only restyle its own subtree, and two new files cannot fight over the same class. Old files are grandfathered: `python3 css_scope.py` counts the selectors in the whole tree that carry no `fq-` class, the number lives in `tests/css-scope-baseline.txt`, and the gate fails when it goes up. It only goes down.
The first file under the rule is `src/css/63-wheel.css` (owner `fq-wh`): the punishment wheel's classes are now `fq-wh-box`, `fq-wh-ptr`, `fq-wh-res`, `fq-wh-ta`, `fq-wh-who` and `fq-wh-svg`, and the wheel renders pixel-identical to before at phone and tablet width in all three states.
The phone rule that wraps the four result buttons stayed out of that file because it targets the result screen, not the wheel, so it cannot carry the prefix. It lives in `src/css/61-result-foot-phone.css`, in the load position `61-wheel.css` used to hold.

## Inline handler ratchet (t520)
`grep -rnoE '\bon[a-z]+="[^"]*"' src/js` lists every inline handler with its file. `check.sh` diffs that list against
`tests/handler-baseline.txt` and fails on any handler that is not in the file, so a *swap* fails even when the count
is unchanged: changing one handler's text is a new handler and has to be a decision. Removing a handler means
deleting its line from the baseline. The file is the authority, not a remembered number. It counts text, so a
comment that contains `onclick="` will also trip it.

## Design tokens and the hex ratchet (cleanup stage 1, build 9.10)
src/css/00-tokens.css holds the colour, spacing, radius, shadow and type-size tokens (`--fq-*`). They are not used yet.
`python3 hexcheck.py` (run by check.sh) fails when a css file gets a hex colour it did not have before. As hex values
are replaced by tokens, run `python3 hexcheck.py --update` to lower tests/hex-baseline.json. Visual check for every
cleanup stage: `allshots.sh` (tests/shots.js) takes all screens x 7 themes x phone/tablet/TV, `pdiff.py` compares two sets.
