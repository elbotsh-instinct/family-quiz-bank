# The modes door: the design, and what it has to prove

Groundwork only. Nothing in this document is built yet, and no version number moved for it.

## The gap, with evidence

`src/js/00d-modes.js` is a registry: `define`, `list`, `get`, `has`, `state`, `finish`, plus the wrapper the rest of
the app calls (`keys`, `publicState`, `bonus`, `tick`, `idle`, `render`, `afterRender`, `busy`). The engine uses it:
nine call sites outside `00d-modes.js` (toolbar `09:52`, `09:57`; mini-game bonus `13:214`; home tick `15:253`; the
update idle check `17:160`; the board mode's own define `18b:4` and its three render calls `19:271`, `19:283`,
`19:296`).

What no one calls is `list()`. There is no screen that shows a player which modes exist:

- the setup `mode` step is the two-card question-source picker (the bank, or questions typed in), not a mode picker;
- the home grid in `15-home.js` is a hardcoded list of pages, not `FQ.modes.list()`.

The architect proved the consequence in a throwaway clone: a second registered mode builds clean, passes t530 (the
action registry) and is unreachable. It exists, it cannot be played.

## The door

One screen, rendered from the registry, not from a hand-written list:

- `FQ.modes.list()` returns `{ id, name, desc, teams, needs, available }` per mode. `available` is false when the
  mode needs something the current bank or setup does not have, and the card says why in one line.
- The card is a real button with a `data-action`, so it goes through the action registry (t530) and not an inline
  handler (t520).
- Choosing a card calls one function, `modeChoose(id)`. Nothing else may set `S.fmt`.

The two-card question-source step stays where it is. The door is a step before it, not a replacement: source and
mode are different questions and the setup screen already has a place for the source.

## The lifecycle as one path

Today the lifecycle is spread: the board mode defines itself in `18b`, the flow screen starts a game in `18-flow`,
the history row is written somewhere in the end-of-game path. The door forces one path:

1. **choose**: `modeChoose(id)` sets `S.fmt = id`, clears per-mode scratch state, and renders the door's next step.
2. **start**: `modeStart()` moves `S.view` to the play screen and opens a history row (mode id, team names, start
   time) without writing a score yet.
3. **resume**: on a reload mid-game, `S.fmt` plus the saved state is enough; the door shows the running mode as
   "continue" instead of "start", and does not offer a second mode while one is running.
4. **end**: `FQ.modes.finish(id, result)` writes the history row exactly once, clears `S.fmt`, and returns to the
   door. Two calls in a row must not write two rows.
5. **history row**: one shape for every mode: `{ mode, at, teams, score }`. The home screen's last-game card and the
   games list read that shape, so a new mode needs no new rendering.

## The reachability test, which has to exist before any new mode

From a cold load, with no assignment to `S.fmt` anywhere in the test:

1. open the door from the UI, by clicking what a player clicks;
2. assert the door lists exactly the registered modes (`FQ.modes.keys()`), not a hardcoded set;
3. click a mode card, assert `S.fmt` is that mode and the play screen renders that mode's `render()`;
4. end the game, assert one history row exists with that mode id and that `S.fmt` is cleared;
5. reload mid-game and assert the door offers "continue" for the same mode.

It bites the moment a registered mode has no card: step 2 fails. It must be shown to fail on a tree with a second
mode registered and no card, and to pass on the tree that has the door.

## Order of work

1. `list()` returns the card shape, and the card renders behind a switch, default off. Nothing changes for a player.
2. `modeChoose` / `modeStart` / `finish` as one path, with the board mode as the only caller.
3. The reachability test above, wired into `check.sh`, shown to fail on a tree with a second registered mode.
4. Only then a second mode, and it must need no change to the door or the history row.

## What must not change

- The final 4.5 rules, scoring and saved data. The door is editor-side only.
- The board mode's behaviour: same questions, same order, same scoring. The door decides *which* mode, never how a
  mode plays.
- The two-card question-source step, and the home grid's pages.

## Risks to settle before writing code

- **Old saves**: existing saves carry `S.fmt` as `'board'` or empty. `modeChoose` must accept an unknown value and
  fall back to the board rather than throwing, and a save with no mode must open the door with the board preselected.
- **The toolbar** calls `FQ.modes.keys()`; it must not break when a mode is registered but unavailable.
- **One running mode**: two modes must never both hold `S.fmt`, and the door must not offer a start while one runs.
- **The history row shape** is read by the home screen. Changing it means changing that card in the same commit.
