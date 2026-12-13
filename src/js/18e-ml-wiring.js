// THE MILLIONAIRE MODE'S DOOR AND ITS ASSETS. The mode itself ships inside the page (18c); what it needs to
// play does not. The question bank is 1080 questions and the character art is ten atlases of 1152x1536, and a
// family that never opens the mode should pay for none of it. So:
//   - the mode is registered here, at boot, whether or not the bank has arrived: the picker and the studio
//     need no questions, and the mode's own render() already draws its waiting paper when there are none;
//   - the bank is fetched the FIRST time the mode opens, cached in localStorage the way bank.json is cached,
//     so a second open works with no network;
//   - a device with no cache and no network keeps the waiting paper (ml.waiting), never a broken studio,
//     and never a demo bank: the mode has no fallback bank by design;
//   - only two atlases are ever asked for: the host and the seat the player is in. The other eight cards in
//     the picker carry their name and no art until that seat is chosen.
// The bank's shape and the three signatures are the ones in the lane's wiring note; bankFrom() is the strict
// validator, so a bank that is short a category or a choice is refused here rather than played.
(() => {
  const FQ = window.FQ;
  if (!FQ || !FQ.modes || !FQ.millionaire || !FQ.millionaireContent) return;
  const M = FQ.millionaire;
  // NOT ml/bank.json, on purpose: sw.js answers ANY same-origin path ending in /bank.json with the app's own
  // family bank, whatever the folder. Under that name the mode was fed the family bank (v441c, 12 categories of
  // the wrong shape), bankFrom refused it, and the round never started. The name is the fix, and the folder
  // carries the mode's own files so nothing else can be mistaken for them.
  const BANK_URL = './ml/questions.json';
  const CAST_DIR = './ml/cast/';
  const SHEET = './ml/cast/sheet.webp';
  const CACHE = 'fqemlbank';
  const CACHE_META = 'fqemlbankmeta';

  // One row per cast id, copied from the lane's cast table: the atlas file, the beat each cell holds, and
  // where the head starts inside its cell (two fractions, one per atlas row) for the bust crop.
  const CAST = {
    host: { atlas: "host-atlas-c1dcde64.webp", beats: ["neutral", "waiting", "tension", "hype", "hype", "loss"], top: [0.115, 0.167] },
    girl: { atlas: "girl-atlas-80d0bce9.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.219, 0.073] },
    young_man: { atlas: "young_man-atlas-06975356.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.167, 0.052] },
    woman: { atlas: "woman-atlas-2608ce95.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.204, 0.062] },
    man: { atlas: "man-atlas-55b59a69.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.135, 0.052] },
    hijab: { atlas: "hijab-atlas-9ebaccef.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.198, 0.062] },
    glasses: { atlas: "glasses-atlas-ccc29610.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.177, 0.052] },
    player_ivory: { atlas: "player-ivory-atlas-ff853307.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.163, 0.063] },
    player_rust: { atlas: "player-rust-atlas-79582317.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.163, 0.063] },
    player_slate: { atlas: "player-slate-atlas-de35d99f.webp", beats: ["neutral", "waiting", "tension", "win", "hype", "loss"], top: [0.163, 0.063] },
  };

  let bankPromise = null;
  let bankDone = false;
  const painted = new Set();

  const cacheGet = () => {
    try {
      const s = localStorage.getItem(CACHE);
      if (!s) return null;
      const j = JSON.parse(s);
      return j && j.version ? j : null;
    } catch (e) { return null; }
  };
  const cachePut = (j) => {
    try {
      localStorage.setItem(CACHE, JSON.stringify(j));
      localStorage.setItem(CACHE_META, JSON.stringify({ at: Date.now(), version: j.version }));
    } catch (e) { diag('18e-ml-wiring.js: cache', e); }
  };
  const fetchBank = () =>
    fetch(BANK_URL, { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error('ml bank ' + r.status); return r.json(); })
      .then((j) => { cachePut(j); return j; });

  // WORKAROUND, and it is one: setBank refuses "during a round", and the mode counts as playing from the moment
  // its view is on screen, which it already is while the waiting paper shows. There is no round at that point
  // (no question has been dealt), so the view is stepped aside for the swap and put back in the same breath.
  // A real round is never touched: this only runs when the mode has no question. The lane can delete the need
  // for it by letting setBank accept a bank when no question is dealt, and this function should then go.
  function install(raw) {
    const st = FQ.modes.state('ml');
    const quiet = !st || !st.question;
    const v = S.view;
    if (quiet && v === 'ml') S.view = 'board';
    try { M.setBank(FQ.millionaireContent.bankFrom(raw)); }
    finally { if (quiet && v === 'ml') S.view = v; }
  }

  // Resolves true when the bank is in place, false when there is no cache and the fetch failed. Never throws:
  // a refused bank is the waiting paper, not a crash.
  function ensureBank() {
    if (bankDone) return Promise.resolve(true);
    if (!bankPromise) {
      bankPromise = (cacheGet() ? Promise.resolve(cacheGet()) : fetchBank())
        .then((raw) => { install(raw); bankDone = true; return true; })
        .catch((e) => { diag('18e-ml-wiring.js: bank', e); bankPromise = null; return false; });
    }
    return bankPromise;
  }

  // Only the ids asked for are ever painted, and each id is painted once. setCastArt refuses during a round,
  // so the guard is a try: a late arrival must not stop the studio that is already running.
  function ensureCast(ids) {
    const add = {};
    ids.forEach((id) => {
      const row = CAST[id];
      if (!row || painted.has(id)) return;
      add[id] = { atlas: CAST_DIR + row.atlas, beats: row.beats, top: row.top };
      painted.add(id);
    });
    if (!Object.keys(add).length) return;
    // Same WORKAROUND as install(): setCastArt refuses "during a round", and the mode counts as playing from the
    // moment its view is up, which it is while the picker shows. With no question dealt there is no round, so the
    // view steps aside for the call and comes back. The lane can drop the need for both by letting the two
    // setters accept a mode that has not dealt a question yet.
    const st = FQ.modes.state('ml');
    const quiet = !st || !st.question;
    const v = S.view;
    if (quiet && v === 'ml') S.view = 'board';
    try { M.setCastArt(add); } catch (e) { diag('18e-ml-wiring.js: cast', e); }
    finally { if (quiet && v === 'ml') S.view = v; }
  }

  // The picker's faces come from one sheet, not from ten atlases: the CSS in 26-ml-cast-sheet.css reads this
  // variable and crops a 128 px cell per card. It is set on the document once, before the first paint.
  const sheetVar = () => {
    try { document.documentElement.style.setProperty('--fq-ml-sheet', `url("${SHEET}")`); } catch (e) { diag('18e-ml-wiring.js: sheet', e); }
  };

  // The seat's atlas is asked for only once a seat is CHOSEN, not because a default exists. A picker open costs
  // the sheet and the bank and nothing else; the 96 KB atlas arrives with the tap that puts a character in the
  // studio, which is the moment it can be seen.
  const chosenSeat = () => {
    const st = FQ.modes.state('ml');
    return st && st.player && st.player.id ? st.player.id : '';
  };

  const def = Object.assign({}, M.mode, {
    start() {
      sheetVar();
      // Paint what can be painted now: the host is always on stage, the picker needs no questions, and with no
      // bank the mode's own render() shows the waiting paper. The round starts for real when the bank lands.
      ensureCast(['host']);
      M.mode.start();
      if (!M.ready()) {
        ensureBank().then((ok) => {
          if (ok && FQ.modes.cur() && FQ.modes.cur().id === 'ml') { M.mode.start(); render(); }
        });
      }
    },
    afterRender() {
      if (typeof M.mode.afterRender === 'function') M.mode.afterRender();
      ensureCast(['host']);
      const seat = chosenSeat();
      if (seat) ensureCast([seat]);
    },
  });

  // The seat's atlas has to be in place BEFORE the round starts: setCastArt refuses once a question is dealt, and
  // the card's own handler sets the player and deals in the same click. A capture listener on the picker's cards
  // runs first, so the character is painted while the press is still a press.
  const primeSeat = (e) => {
    const card = e.target && e.target.closest ? e.target.closest('.fq-ml-castcard[data-cast]') : null;
    if (card) ensureCast([card.getAttribute('data-cast')]);
  };
  ['pointerdown', 'click', 'keydown'].forEach((k) => document.addEventListener(k, primeSeat, true));

  if (!FQ.modes.has('ml')) FQ.modes.define('ml', def);
})();
