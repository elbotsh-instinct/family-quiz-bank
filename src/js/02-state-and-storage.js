// STATE AND STORAGE
// Saved game state, settings, small text helpers
// The game's name lives here only. Page title and manifest get it from this line at build time (build.py).
const APP_NAME = STR('app.name');

const SK = 'fqe' + (PRE && PRE.v ? PRE.v : '');
const fresh = () => ({
  view: 'setup',
  fmt: 'board',
  names: PRE && PRE.names ? PRE.names.slice(0, 2).map(String) : [STR('state.team_default', {n: 1}), STR('state.team_default', {n: 2})],
  pl:
    PRE && PRE.pl
      ? PRE.pl.slice(0, 2).map((a) => a.map(String))
      : [
          [STR('state.player_default', {n: 1}), STR('state.player_default', {n: 2}), STR('state.player_default', {n: 3})],
          [STR('state.player_default', {n: 1}), STR('state.player_default', {n: 2}), STR('state.player_default', {n: 3})],
        ],
  chal: PRE ? PRE.chal !== false : true,
  cfg: normCfg(PRE && PRE.cfg),
  bank: normBank(PRE ? PRE.bank : null),
  tab: 0,
  hist: [],
  log: [],
});
function loadState() {
  let x = null;
  try {
    x = JSON.parse(localStorage.getItem(SK) || 'null');
  } catch (e) { diag('02-state-and-storage.js:28', e); }
  try {
    if (!x || !Array.isArray(x.names) || !Array.isArray(x.pl) || !x.bank) return fresh();
    const f = fresh();
    x.names = [0, 1].map((i) => String(x.names[i] ?? f.names[i]));
    x.pl = [0, 1].map((t) => {
      let a = Array.isArray(x.pl[t]) ? x.pl[t].slice(0, 12).map(String) : [];
      return a.length ? a : f.pl[t];
    });
    x.bank = PRE ? normBank(PRE.bank) : normBank(x.bank);
    x.cfg = normCfg(PRE ? PRE.cfg : x.cfg);
    if (typeof x.chal !== 'boolean') x.chal = PRE ? PRE.chal !== false : true;
    // a save written before the modes shell has no fmt: the only mode there was is the question board
    if (typeof x.fmt !== 'string' || !x.fmt) x.fmt = 'board';
    x.hist = Array.isArray(x.hist) ? x.hist : [];
    x.log = Array.isArray(x.log) ? x.log : [];
    x.tab = x.tab === 1 ? 1 : 0;
    // Categories were added at the end of the list: pad older saved boards so they keep working.
    if (Array.isArray(x.used))
      x.used.forEach((a) => {
        if (Array.isArray(a) && a.length >= 14)
          while (a.length < CATS.length) a.push(Array(NRMAX).fill(false));
      });
    if (x.view !== 'setup') {
      const ok =
        Array.isArray(x.score) &&
        Array.isArray(x.used) &&
        x.used.length === 2 &&
        x.used.every((a) => a.length === CATS.length && a.every((r) => r.length === NRMAX)) &&
        Array.isArray(x.lf) &&
        x.lf.length === 2 &&
        (x.turn === 0 || x.turn === 1);
      if (!ok) {
        x.view = 'setup';
        delete x.used;
        delete x.score;
        x.cur = null;
      } else if (
        x.view === 'q' &&
        (!x.cur || x.cur.team === undefined || x.cur.cat === undefined)
      ) {
        x.view = 'board';
        x.cur = null;
        x.changing = false;
      } else if (x.view !== 'q' && x.view !== 'board' && x.view !== 'over') {
        x.view = 'board';
      }
    }
    delete x.modes; // rule 10: an open mode is never restored
    // 9.51: a question with no hint text cannot sell one. An older saved game may already have bought an
    // empty hint, which charged 5 points for a placeholder. Drop that purchase once, on load, so the
    // points come back and the team is not left paying for nothing. The item can be the swapped-in
    // alternate question, so it is resolved the same way qView resolves it.
    if (x.cur && x.cur.hint) {
      const q0 = ((x.bank[x.cur.team] || [])[x.cur.cat] || [])[x.cur.d];
      const qq = x.cur.alt && q0 && q0.alt ? q0.alt : q0;
      if (!qq || !String(qq.hint || '').trim()) x.cur.hint = false;
    }
    return x;
  } catch (e) {
    return fresh();
  }
}
let S = loadState();
let CFG = { mute: false, vol: 0.6, ts: 1 };
try {
  Object.assign(CFG, JSON.parse(localStorage.getItem('fqecfg') || '{}'));
} catch (e) { diag('02-state-and-storage.js:83', e); }
let TIME = [30, 45, 60, 90].includes(CFG.tl) ? CFG.tl : 60;
const rmOn = () => {
  if (typeof CFG.rm === 'boolean') return CFG.rm;
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    return false;
  }
};
const applyRm = () => document.documentElement.setAttribute('data-rm', rmOn() ? '1' : '0');
applyRm();
if (CFG.thv !== 3) {
  CFG.thv = 3;
  CFG.theme = 'warm';
}
if (PRE && PRE.names && CFG.nmv !== PRE.v) {
  CFG.nmv = PRE.v;
  try {
    S.names = PRE.names.slice(0, 2).map(String);
    localStorage.setItem('fqecfg', JSON.stringify(CFG));
    localStorage.setItem(SK, JSON.stringify(S));
  } catch (e) { diag('02-state-and-storage.js:105', e); }
}
const saveCfg = () => {
  try {
    localStorage.setItem('fqecfg', JSON.stringify(CFG));
  } catch (e) { diag('02-state-and-storage.js:110', e); }
};
let CFGTH = 1;
let storageOk = true;
const save = () => {
  if (DISPLAY || window.__noSave) return; // __noSave: a restore is reloading the page, do not overwrite it
  try {
    localStorage.setItem(SK, JSON.stringify(S));
    storageOk = true;
  } catch (e) {
    storageOk = false;
  }
};
// Small drawn icons (never depend on the phone's emoji font). ico('name') gives an inline SVG sized 1em.
const ICO = {
  pause: 'M8 5v14M16 5v14',
  full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  kbd: 'M4 6h16a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10',
  home: 'M4 11l8-7 8 7M6 10v10h12V10',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  party: 'M4 20l5-13 8 8zM14 4v3M19 9h2M18 4l-1 2M16 10l3-3',
  replay: 'M4 12a8 8 0 0114-5.3M20 4v4h-4M20 12a8 8 0 01-14 5.3M4 20v-4h4',
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-3 2-4 3-6 .5 1.5 1.500 2 2 3 1-2 0-5 0-7z',
  scale: 'M12 4v16M6 20h12M5 8h14M5 8l-3 7a3 3 0 006 0zM19 8l-3 7a3 3 0 006 0z',
  warn: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  swap: 'M7 7h13l-4-4M17 17H4l4 4',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4M12 15v2',
  vol: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11',
  palette: 'M12 3a9 9 0 100 18c1.500 0 2-1 1.500-2s0-2 1.500-2H17a4 4 0 004-4c0-5-4-10-9-10zM7.500 11h.01M10 7.500h.01M14.500 7.500h.01',
  sliders: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  db: 'M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 6v6c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12v6c0 1.700 3.600 3 8 3s8-1.300 8-3v-6',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.500h.01',
  chev: 'M15 5l-7 7 7 7',
  tick: 'M5 12.500l5 5 9-10',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
};
const ico = (k) =>
  `<svg class="ico" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICO[k]}"/></svg>`;
const E = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const nm = (t) => {
  let a = (S.names[t] || '').trim() || STR('state.team_default', {n: t + 1});
  const o = (S.names[1 - t] || '').trim() || STR('state.team_default', {n: 2 - t});
  return a === o ? a + ' (' + (t + 1) + ')' : a;
};
const bn = (t) => '<bdi>' + E(nm(t)) + '</bdi>';
// 9.62: one helper for a sentence that says "team X" (turn line, playing line, time up line). The default name already
// starts with the team word, so the old strings printed the word twice. The word is added only when the name does not
// start with it (with or without the article), here and nowhere else. Both words live in the strings table.
const teamRef = (t) => {
  const n = nm(t);
  const has = new RegExp('^\\s*(' + STR('state.team_the') + ')?' + STR('state.team_word').trim() + '(\\s|$)').test(n);
  return '<bdi>' + (has ? '' : STR('state.team_word')) + E(n) + '</bdi>';
};
const pn = (t, i) => (S.pl[t][i] || '').trim() || STR('state.player_default', {n: i + 1});

// 9.28: the picture cache state lives here so the room scene can ask for pictures
// before 23-pictures.js has run (that used to throw "Cannot access 'PIC' before initialization").
const PIC = { idx: null, urls: {}, busy: {}, tried: false, at: 0, cache: 'fq-img', nat: {} }; // 1105: nat = id -> {w,h}, the picture's own size
