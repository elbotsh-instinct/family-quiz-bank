// THE MODES REGISTRY (the shell). A mode is a whole way to play: the question board today, more later.
// This is not the extras registry (00c-extras.js): an extra is an optional layer on top of the game, a mode
// is the game itself. The shell owns the home cards, the setup steps, the history row, save and restore, and
// the one switch that puts a mode's markup on screen. A mode owns its screens, its state under S.g[id], its
// actions under <id>.verb, its CSS under fq-<pfx>-, and its own cleanup.
// Rules that matter here: a duplicate id throws, a missing required field throws, scoring only through
// award()/bonus() (which is scoreAdd), and a mode never writes S.view outside its own value.
(() => {
  const FQ = window.FQ || (window.FQ = {});
  const reg = new Map();
  const REQ = ['rules', 'icon', 'teams', 'steps', 'start', 'render', 'live', 'resume', 'liveSummary', 'idle'];
  const NEEDS_RESULT = ['result', 'finished'];
  const STEPS = ['source', 'topics', 'teams'];
  const ID = /^[a-z][a-z0-9]{1,11}$/;

  function define(id, def) {
    if (typeof id !== 'string' || !ID.test(id)) throw new Error('FQ.modes: "' + id + '" is not a mode id');
    if (reg.has(id)) throw new Error('FQ.modes: duplicate mode "' + id + '"');
    if (!def || typeof def !== 'object') throw new Error('FQ.modes: mode "' + id + '" needs a definition');
    const d = Object.assign({}, def, { id: id });
    REQ.forEach((k) => {
      if (d[k] === undefined) throw new Error('FQ.modes: mode "' + id + '" is missing ' + k);
    });
    if (!(FQ.names && FQ.names.modes && FQ.names.modes[id] && FQ.names.modes[id].name))
      throw new Error('FQ.modes: mode "' + id + '" has no entry in FQ.names.modes');
    if (d.history !== false) NEEDS_RESULT.forEach((k) => {
      if (d[k] === undefined) throw new Error('FQ.modes: mode "' + id + '" is missing ' + k);
    });
    d.history = d.history !== false;
    d.overlay = d.overlay === true;
    // NORM IS OPTIONAL BY THE OWNER'S DECISION, not because a mode forgot it. A mode declares norm only if it has a
    // normalised reading of its own state to hand over: the board does (18b-mode-board.js), and ml does not, which the
    // owner chose rather than inventing one. So the shell checks the shape of norm when a mode supplies it and says
    // nothing when it does not. A walk of the contract must therefore ask before it calls: t543's norm assertion
    // reaches ml, throws, and is recorded as a SKIP with the error as its reason, not as a pass.
    ['rules', 'start', 'render', 'live', 'resume', 'liveSummary', 'idle'].concat(d.history ? NEEDS_RESULT : []).concat(['norm', 'bonus', 'secret', 'publicState', 'afterRender'].filter((k) => d[k] !== undefined)).forEach((k) => {
      if (typeof d[k] !== 'function') throw new Error('FQ.modes: mode "' + id + '" field ' + k + ' must be a function');
    });
    if (!Array.isArray(d.teams) || !d.teams.length || d.teams.some((t) => t !== 1 && t !== 2))
      throw new Error('FQ.modes: mode "' + id + '" teams must be a non-empty array of 1 and/or 2');
    if (!Array.isArray(d.steps) || d.steps.some((s) => STEPS.indexOf(s) < 0))
      throw new Error('FQ.modes: mode "' + id + '" steps may only be ' + STEPS.join(', '));
    d.order = typeof d.order === 'number' ? d.order : reg.size;
    reg.set(id, d);
    return id;
  }

  const list = () => [...reg.values()].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  const get = (id) => reg.get(String(id)) || null;
  const has = (id) => reg.has(String(id));
  const cur = () => {
    try {
      return get((typeof S !== 'undefined' && S && S.fmt) || 'board') || get('board');
    } catch (e) {
      return get('board');
    }
  };
  function call(name, dflt) {
    const d = cur();
    if (!d || typeof d[name] !== 'function') return dflt;
    try {
      return d[name]();
    } catch (e) {
      try {
        diag('00d-modes.js: ' + name, e);
      } catch (e2) {}
      return dflt;
    }
  }

  const render = () => {
    const d = cur();
    return d ? d.render() : '';
  };
  const afterRender = () => {
    const d = cur();
    if (d && typeof d.afterRender === 'function')
      try {
        d.afterRender();
      } catch (e) {
        diag('00d-modes.js: afterRender', e);
      }
  };
  const idle = () => !!call('idle', true);
  const live = () => !!call('live', false);
  const finished = () => !!call('finished', false);
  const busy = () => {
    const d = cur();
    if (!d) return false;
    return typeof d.busy === 'function' ? !!d.busy() : !idle();
  };
  // The top-level keys of S the TV may receive: the shell's own, plus the ones the current mode declares.
  const SHELL_KEYS = ['view', 'fmt', 'hsv'];
  const keys = () => SHELL_KEYS.concat((cur() && cur().keys) || []);
  const publicState = () => {
    const d = cur();
    if (!d || typeof d.publicState !== 'function') return null;
    try {
      return d.publicState(typeof S !== 'undefined' && S && S.g ? S.g[d.id] : undefined);
    } catch (e) {
      diag('00d-modes.js: publicState', e);
      return null;
    }
  };

  const award = (t, n, why) => scoreAdd(t, n, why);
  const bonus = (t, n, why) => {
    const d = cur();
    return d && typeof d.bonus === 'function' ? d.bonus(t, n, why) : scoreAdd(t, n, why);
  };

  const state = (id) => {
    const k = id || (cur() && cur().id);
    if (!S.g) S.g = {};
    if (!S.g[k]) S.g[k] = {};
    return S.g[k];
  };

  function finish() {
    const d = cur();
    if (!d || !d.history || typeof d.result !== 'function') return null;
    let r = null;
    try {
      r = d.result();
    } catch (e) {
      diag('00d-modes.js: result', e);
    }
    if (!r || typeof r !== 'object') return null;
    const row = Object.assign({}, r, { t: Date.now(), f: d.id });
    try {
      HIST.unshift(row);
      hSave();
    } catch (e) {
      diag('00d-modes.js: history', e);
    }
    return row;
  }
  function tick() {
    try {
      if (finished() && !S.hsv) {
        S.hsv = 1;
        save();
        finish();
      }
    } catch (e) {
      diag('00d-modes.js: tick', e);
    }
  }

  FQ.modes = { define, list, get, has, cur, render, afterRender, idle, live, busy, finished, publicState, award, bonus, state, finish, tick, keys };

  // 9.86: the Millionaire mode registers itself, once, and only if its module is actually there. The module loads in
  // 18c, after this shell, and the early shell still has to render the default board, so the registration is
  // deferred to DOMContentLoaded. With no FQ.millionaire nothing is defined at all: the home screen, the release
  // path and the live game are exactly as they were, which is what the lane asked for until its door, bank and save
  // adapter are ready.
  const regMl = () => {
    try {
      // 9.86: only when the mode's own ready() says its bank is there. The preview slice is not a playable mode yet,
      // and registering it now put it in front of t543's mode contract, whose history-row promises a preview does not
      // keep. Nothing of it is defined until the bank embed lands, so the live game is untouched.
      const m = FQ.millionaire;
      if (m && m.mode && typeof m.ready === 'function' && m.ready() && !has('ml')) define('ml', m.mode);
      // 9.95: THE CROWD'S VOICE, WIRED ONCE AT BOOT. The mode exposes useCrowdClips(base) and setCrowd(null) and
      // deliberately leaves the call site to the app, so the app calls it here, after the mode is registered and only
      // when the mode exists: the base ends in a slash because the provider builds its URLs by appending the clip name.
      // The clips live in ml/crowd/ beside the served bank, fifteen .m4a, and a missing one falls back to the device
      // voice inside the provider rather than failing here, so the guard is about the mode, not about the files.
      if (m && typeof m.useCrowdClips === 'function') m.useCrowdClips('ml/crowd/');
    } catch (e) {
      diag('00d-modes.js: millionaire registration', e);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', regMl);
  else setTimeout(regMl, 0);
})();
