// THE EXTRAS REGISTRY. A mode is an optional extra that runs on top of the base game. It is off unless
// switched on, it never changes a default, and it owns its own screen, state, actions and cleanup.
// The centre keeps the game: turn order, scoring (through the one writer below), the question lifecycle,
// the core timers, save and restore, the modal primitives, and the view switch.
// Ten rules, agreed before anything was built on this:
//  1. off unless switched on, and a mode never changes a default.
//  2. a mode owns its container and markup, its state under one key, its actions under its own prefix, its
//     settings entry and default, its open and close, and its own cleanup on close.
//  3. the centre keeps turn order, scoring, the question lifecycle, the core timers, save and restore, the
//     modal and toast primitives, and the single view switch.
//  4. a mode may read S and CFG, call the shared helpers, render its own container, register its actions,
//     and ask to be opened or closed.
//  5. a mode may not write S.score, S.log or turn state, may not call the whole-app render, may not add a
//     global name, may not write CFG outside its own key, and may not reach into another mode's markup.
//     Scoring goes through FQ.extras.award, which is the same writer the centre uses.
//  6. duplicate names throw at registration, and a mode that throws while opening is closed and logged
//     rather than left half-open.
//  7. scoring has one writer: FQ.extras.award(team, points, reason).
//  8. undo: a mode declares changes: "none" (it changes nothing), "undoable" (its effect is one undo step)
//     or "not-undoable" (it must give an undoNote, which the screen shows while it is open).
//  9. a mode declares kind: "presentation" modes stack, "flow" modes are exclusive. Opening a flow mode
//     closes the open one first.
// 10. open state is never saved or restored: a restore closes every flow mode and discards its state.
(() => {
  const FQ = window.FQ || (window.FQ = {});
  const defs = new Map();
  const openNow = new Set();
  const KINDS = ['flow', 'presentation'];
  const CHANGES = ['none', 'undoable', 'not-undoable'];

  function define(name, def) {
    if (typeof name !== 'string' || !name.trim())
      throw new Error('FQ.extras: a mode name must be a non-empty string');
    if (defs.has(name)) throw new Error('FQ.extras: duplicate mode "' + name + '"');
    def = def || {};
    if (!KINDS.includes(def.kind))
      throw new Error('FQ.extras(' + name + '): kind must be "flow" or "presentation"');
    if (typeof def.open !== 'function' || typeof def.close !== 'function')
      throw new Error('FQ.extras(' + name + '): open and close must both be functions');
    const changes = def.changes || 'none';
    if (!CHANGES.includes(changes))
      throw new Error('FQ.extras(' + name + '): changes must be none, undoable or not-undoable');
    if (changes === 'not-undoable' && !(typeof def.undoNote === 'string' && def.undoNote.trim()))
      throw new Error('FQ.extras(' + name + '): a not-undoable mode must give an undoNote');
    defs.set(name, Object.assign({}, def, { changes }));
    return name;
  }
  const isOpen = (name) => openNow.has(name);
  const list = () => [...openNow].sort();
  const kindOf = (name) => (defs.get(name) || {}).kind || null;
  const changesOf = (name) => (defs.get(name) || {}).changes || null;
  const undoNoteOf = (name) => (defs.get(name) || {}).undoNote || '';
  const defined = () => [...defs.keys()].sort();

  function close(name) {
    const m = defs.get(name);
    if (!m || !openNow.has(name)) return false;
    openNow.delete(name);
    try {
      m.close();
    } catch (e) {
      try {
        diag('00c-extras.js: close ' + name, e);
      } catch (e2) {}
    }
    return true;
  }
  function closeAll(kind) {
    list().forEach((n) => {
      if (!kind || kindOf(n) === kind) close(n);
    });
  }
  function open(name, arg) {
    const m = defs.get(name);
    if (!m) {
      try {
        diag('00c-extras.js: no mode named ' + name);
      } catch (e) {}
      return false;
    }
    if (openNow.has(name)) return true;
    if (m.kind === 'flow') closeAll('flow');
    openNow.add(name);
    try {
      m.open(arg);
    } catch (e) {
      openNow.delete(name);
      try {
        m.close();
      } catch (e2) {}
      try {
        diag('00c-extras.js: open ' + name, e);
      } catch (e3) {}
      return false;
    }
    return true;
  }
  // rule 10: nothing about an open mode survives a reload or a restore
  function reset() {
    closeAll('flow');
    if (typeof S !== 'undefined' && S && S.modes) delete S.modes;
  }
  // rule 7: the one writer. scoreAdd lives in 05-turn-flow.js next to snap().
  function award(team, points, why) {
    return scoreAdd(team, points, why);
  }

  FQ.extras = { define, open, close, closeAll, reset, award, isOpen, list, defined, kindOf, changesOf, undoNoteOf };
})();
