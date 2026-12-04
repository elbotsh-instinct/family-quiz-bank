// STATE AND STORAGE
// Saved game state, settings, small text helpers

const SK = 'fqe' + (PRE && PRE.v ? PRE.v : '');
const fresh = () => ({
  view: 'setup',
  names: PRE && PRE.names ? PRE.names.slice(0, 2).map(String) : ['الفريق 1', 'الفريق 2'],
  pl:
    PRE && PRE.pl
      ? PRE.pl.slice(0, 2).map((a) => a.map(String))
      : [
          ['لاعب 1', 'لاعب 2', 'لاعب 3'],
          ['لاعب 1', 'لاعب 2', 'لاعب 3'],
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
  } catch (e) {}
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
    x.hist = Array.isArray(x.hist) ? x.hist : [];
    x.log = Array.isArray(x.log) ? x.log : [];
    x.tab = x.tab === 1 ? 1 : 0;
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
    return x;
  } catch (e) {
    return fresh();
  }
}
let S = loadState();
let CFG = { mute: false, vol: 0.6, ts: 1 };
try {
  Object.assign(CFG, JSON.parse(localStorage.getItem('fqecfg') || '{}'));
} catch (e) {}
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
  } catch (e) {}
}
const saveCfg = () => {
  try {
    localStorage.setItem('fqecfg', JSON.stringify(CFG));
  } catch (e) {}
};
let CFGTH = 1;
let storageOk = true;
const save = () => {
  if (DISPLAY) return;
  try {
    localStorage.setItem(SK, JSON.stringify(S));
    storageOk = true;
  } catch (e) {
    storageOk = false;
  }
};
const E = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const nm = (t) => {
  let a = (S.names[t] || '').trim() || 'الفريق ' + (t + 1);
  const o = (S.names[1 - t] || '').trim() || 'الفريق ' + (2 - t);
  return a === o ? a + ' (' + (t + 1) + ')' : a;
};
const bn = (t) => '<bdi>' + E(nm(t)) + '</bdi>';
const pn = (t, i) => (S.pl[t][i] || '').trim() || 'لاعب ' + (i + 1);
