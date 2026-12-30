// ===== 5.6 ONLINE BANK: online -> saved copy -> built-in
const BANK_URL =
  'https://raw.githubusercontent.com/elbotsh-instinct/family-quiz-bank/main/bank.json';
// A question is usable if it can be asked and answered: an answer, and either a question or clues
// (the "who am I" category asks with clues and has no q). Anything else is a broken question, and a bank
// made of broken questions is a bank that plays empty cells, so it is refused and the embedded one plays.
const bankQ = (q) => {
  if (!q || typeof q !== 'object') return false;
  if (!String(q.a == null ? '' : q.a).trim()) return false;
  if (String(q.q == null ? '' : q.q).trim()) return true;
  return Array.isArray(q.clues) && q.clues.some((x) => String(x == null ? '' : x).trim());
};
const bankOk = (j) =>
  !!(
    j &&
    Array.isArray(j.cats) &&
    j.cats.length &&
    j.cats.some((c) => ['easy', 'medium', 'hard'].some((t) => (c[t] || []).length && (c[t] || []).every(bankQ)))
  );
// 1113: THE PAGE REFUSES A BANK THAT IS NOT ITS OWN. The worker now refuses to cache one, but a bank can still reach the
// page by a path the worker does not control - the boot file fetch when the worker has nothing cached, a refresh, or the
// copy this device saved earlier - and bankOk() only asks whether a bank has playable questions. The page declares its
// own bank version in bbemb (the build writes it there, into sw.js's BANKV and into version.json's content, and pageguard
// keeps the three equal), so a bank that names a different version is not the bank this page is built for. It is refused,
// which lands in the same visible failure the app already has for "the bank did not arrive": the retry card, not a board
// quietly dealt from an older bank.
function pageBankV() {
  try {
    const el = document.getElementById('bbemb');
    if (!el) return null;
    const m = /"version"\s*:\s*"([^"]*)"/.exec(String(el.textContent).slice(0, 400));
    return m ? m[1] : null;
  } catch (e) { return null; }
}
function bankIsMine(j) {
  const pv = pageBankV();
  if (!pv) return true; // no marker in the page: nothing to compare against, so behave as before
  return !!(j && j.version === pv);
}
// 1114: THE WAY BACK FROM AN IMPORT, in one place for both fetch doors (the boot file fetch and the refresh). A bank the
// player chose stays in play while the site serves a different one; the moment the site serves the version the file
// declares - which is what happens when that content publishes - the site's own bank takes over. That is the "normal
// update" half of Main's ruling; the refresh on the status line is the explicit half, and it works because an explicit
// press replaces the import with whatever the site serves, which is the mine-bank path just above.
function bankKeepImport(j) {
  return !!(BB.src === 'manual' && BB.snap && String(BB.snap.version || '') !== String((j && j.version) || ''));
}
function bankMeta() {
  try {
    return JSON.parse(localStorage.getItem('fqebankmeta') || '{}');
  } catch (e) {
    return {};
  }
}
(function () {
  let j = null,
    src = '';
  // 1114: these are set BEFORE the saved copy is read, because reading it is what fills BB.stale when the device holds a
  // bank of the wrong version. Initialised after the read, they wiped the one fact the failure copy needs - measured: the
  // card said "no questions on this device" to a device holding 5,754 of them.
  BB.stale = '';
  BB.stuck = false;
  // 1114: a retry that has been scheduled but has not started yet. The card is up (1105), and the tap must still be the
  // slow-link tap - kept, waiting on home - until the retries are spent.
  BB.retrying = false;
  try {
    const x = localStorage.getItem('fqebank');
    if (x) {
      const k = JSON.parse(x);
      // 1114: A FILE THE PLAYER CHOSE IS TRUSTED, ACROSS RELOADS TOO. The two fetch doors compare versions because the
      // version is how a stale edge cache is caught overriding this page's bank; a person who picked a file is not a
      // stale cache. The saved copy is accepted when it came from an import, whatever version it declares, and the
      // declared version is the one the status line shows, because BB.snap is the file itself. Before this, an imported
      // bank was played until the next reload and then refused as the wrong version - the door opened once and closed
      // behind the player.
      const meta = bankMeta();
      const imported = meta.src === 'manual';
      if (bankOk(k) && (imported || bankIsMine(k))) {
        j = k;
        src = imported ? 'manual' : 'cache';
      } else if (bankOk(k)) {
        // 1114: THE DEVICE HOLDS A BANK, JUST NOT THIS PAGE'S. That is the "out of date" case, and it is a different
        // sentence from "there are no questions on this device" - a family with 5,734 questions must not be told they
        // have none. A fetched bank that is refused does NOT set this: the device does not hold it.
        BB.stale = (k && k.version) || '';
      }
    }
  } catch (e) { diag('16-bank-sync.js:30', e); }
  if (!j) {
    try {
      const el = document.getElementById('bbemb');
      if (el) {
        const k = JSON.parse(el.textContent);
        if (bankOk(k)) {
          j = k;
          src = 'builtin';
        }
      }
    } catch (e) { diag('16-bank-sync.js:41', e); }
  }
  BB.snap = j;
  BB.src = src;
  BB.at = bankMeta().at || 0;
  BB.busy = false;
  BB.fail = false;
  // 1114: AND A REFUSED BANK IS NOT A STUCK PLAYER. BB.fail means "an attempt failed", which is also true when a good bank
  // is playing and some other copy of it was refused - the auditor's case: same-origin v626 in play, raw serving v625,
  // refused, game working. BB.stuck is the one flag the screen may read: no acceptable bank is in play. Every user-facing
  // surface (the toast, the home card, the close-home decision, the card's second copy) reads this, never BB.fail.
})();
// 1098: THE BANK ARRIVES AS A FILE. The page used to carry the whole bank inline, which made the page grow with every
// bank version and made a slow link pay for the whole bank before anything could paint. The bank is now bank.json, the
// same file the content pack packs and the phone downloads, fetched once at boot from this origin and served offline by
// the service worker, which already caches it (sw.js keeps bank.json in the app cache and answers it from there).
// Order is unchanged: the saved copy on this device first, then the file, and a device that has never seen either shows
// the honest empty state rather than a board that cannot deal.
const BANK_FILE = 'bank.json';
// 1099/1104: A LATE ARRIVAL MAY CARRY A WAITING PLAYER INTO THE FLOW. IT MAY NOT MOVE ONE WHO HAS ALREADY MOVED, AND IT
// DOES NOT DEAL A BOARD BY ITSELF. A bank can land by two roads - the boot file fetch, or a refresh through bankSync - and
// both have to honour a tap the player made while there was nothing to deal. t500 found the second road: the boot attempt
// timed out, the retry landed the bank, and the kept tap sat on the flag with home still up, waiting forever. The flag
// carries the place it was made (keepDeal, 15-home.js), so this runs only when the player is still standing there: same
// flow counter, same view, home still up.
// WHAT IT ACTUALLY DOES, corrected in 1104: it closes home and calls hNewGame(), which opens the SETUP FLOW - the same
// place the new-game button goes. It does not start a board and does not deal a question. A player who taps new game with
// no bank and then waits lands on the topics step with the topics loaded, and still chooses what to play. The earlier
// wording here said a late bank "advances a waiting player" and that a tap was "still a promise", which reads as a board
// starting on its own at an entry point where nothing of the sort happens.
function resumeKeptDeal() {
  try {
    const w = window.__fqWaitDeal;
    window.__fqWaitDeal = null;
    if (!w) return;
    const p = typeof w === 'object' ? w : { a: w, nav: 0, view: null };
    const nav = typeof W !== 'undefined' && W ? W.nav || 0 : 0;
    const view = typeof S !== 'undefined' && S ? S.view : null;
    const home = !!document.getElementById('home');
    const moved = nav !== p.nav || (p.view !== null && view !== p.view) || !home;
    if (moved) {
      diag('16-bank-sync.js:arrival-after-move', { nav: nav, was: p.nav, view: view, home: home });
      return;
    }
    // the kept tap has to land where the immediate tap lands, and the immediate tap closes home first
    // (15-home.js: closeHome() then hNewGame()). Measured on 1098: without this the deal ran behind a home screen that
    // was still on top, so the player who tapped and waited saw home and nothing else.
    if (typeof closeHome === 'function') closeHome();
    if (typeof hNewGame === 'function') hNewGame();
    else if (typeof hGo === 'function') hGo(p.a || 'new');
  } catch (e) { diag('16-bank-sync.js:boot-resume', e); }
}
function bankBootFile() {
  // 1114: AN IMPORT IS THE PLAYER'S CHOICE, AND THE REQUEST STILL GOES OUT. Skipping the fetch when a bank is already in
  // play is what kept an imported bank from ever being replaced by the site's - the one-way door Main ruled against. The
  // fetch runs anyway and may take the device back only when the site now serves the bank the file declared (the keep in
  // the success path below); until then the import stands.
  if (BB.snap && BB.snap.cats && BB.snap.cats.length && BB.src !== 'manual') return; // the device already has one, from cache
  BB.busy = true;
  bankStatusRender();
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tm = ctl ? setTimeout(() => ctl.abort(), BANK_TIMEOUT) : 0;
  // The query is only a cache-buster, so it is the clock: APP_BUILD is a const in 17-app-update.js which loads after this
  // file, and BOTH forms of naming it throw here - the bare name and typeof, because typeof on a binding in its temporal
  // dead zone throws just the same. Two builds died on that before the app's own diag named it.
  fetch(BANK_FILE + '?v=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
    .then((r) => {
      // 1114: a server that answers 5xx is as transient as a dropped request; a 4xx is the site saying there is no bank
      // there, which no retry will change. Version and format refusals are conclusions for the same reason.
      // 1119: A SITE WITH NO BANK IS NOT A SITE SERVING THE WRONG BANK. A 404 is its own conclusion: there is nothing to
      // update to and nothing to wait for, so it must not wear the mismatch sentence. 5xx stays transient, any other 4xx
      // is the site answering "no" the way a version refusal does.
      if (!r.ok) throw (r.status >= 500 ? 'transient' : r.status === 404 ? 'missing' : 'refused');
      return r.text();
    })
    .then((t) => {
      const j = JSON.parse(t);
      if (!bankOk(j)) throw 'refused';
      if (!bankIsMine(j)) throw 'refused'; // 1114: refused, but the device does not hold it - see BB.stale above
      // 1114: THE WAY BACK FROM AN IMPORT. A bank the player chose stays in play while the site serves a different one,
      // so a deliberate import is not silently undone on the next load; the moment the site serves the version the file
      // declares - which is what happens when that content publishes - the site's own bank takes over. That is the
      // "normal update" half of the ruling; the refresh on the status line is the explicit half.
      if (bankKeepImport(j)) {
        diag('16-bank-sync.js:import-kept', { imported: BB.snap.version, site: j.version });
        clearTimeout(tm);
        BB.busy = false;
        bankStatusRender(true);
        return;
      }
      BB.snap = j;
      BB.stuck = false;
      BB.retrying = false;
      BB.src = 'file';
      BB.at = Date.now();
      try {
        localStorage.setItem('fqebank', t);
        localStorage.setItem('fqebankmeta', JSON.stringify({ at: BB.at, v: j.version || '', src: 'file' }));
      } catch (e) { diag('16-bank-sync.js:boot-file', e); }
      clearTimeout(tm);
      BB.busy = false;
      bankStatusRender(true);
      try { if (typeof render === 'function') render(); } catch (e) { diag('16-bank-sync.js:boot-render', e); }
      resumeKeptDeal();
    })
    .catch((e) => {
      clearTimeout(tm);
      // 1114: A REFUSAL CONCLUDES, A DROPPED REQUEST RETRIES. Retrying a refusal is pointless - a bank refused for its
      // version, or a server answering 404, answers the same way on the second and third try - so the card can appear at
      // once for those. Only a request that never got an answer is worth retrying, and while it retries the screen shows
      // the loading line rather than a failure: measured on a cold profile, the old rule showed «مفيش أسئلة على الجهاز»
      // for 3.2 s to a phone that then played perfectly.
      const refused = e === 'refused';
      const missing = e === 'missing';
      // 1104: A FIRST VISIT ON A FLAKY LINK GETS THREE TRIES, NOT ONE. The bank used to arrive with the HTML, so a page
      // that painted had questions; now it is a second request, and one dropped request landed the player on the empty
      // card with a disabled next button and no way out but a reload they had to think of. Two more tries with a short
      // backoff cost nothing when the link is fine and often remove the dead end when it is not. The retry control on
      // the card covers the case where all three fail.
      // 1105 FIX FOR 1104's REGRESSION: THE DOOR OPENS ON THE FIRST FAILURE, NOT THE THIRD. 1104 retried twice before it
      // set BB.fail, which left the app with no bank AND no failure for about 2.8 s. The gate caught it: eighteen groups
      // failed on fe68d45 with S.used[S.turn] undefined in pick() and S.lf[0] undefined in topbar(), because a game started
      // in that window builds an empty board. The retry is still worth having - a flaky link often recovers without the
      // player doing anything - but it must not hold the failure state hostage. So the card says what happened at once,
      // and a retry that succeeds clears it through the render in the .then above.
      BB.tries = (BB.tries || 0) + 1;
      BB.busy = false;
      BB.fail = true;
      BB.stuck = !BB.snap;
      BB.why = refused
        ? 'refused'
        : missing
          ? 'missing'
          : BB.why === 'refused' || BB.why === 'missing'
            ? BB.why
            : 'unreachable';
      BB.retrying = !refused && BB.tries < 3;
      bankStatusRender(true);
      if (BB.retrying) {
        setTimeout(() => { try { bankBootFile(); } catch (e) { diag('16-bank-sync.js:boot-retry', e); } }, BB.tries === 1 ? 800 : 2000);
      }
    });
}
// The bank fetch has its own budget, longer than the update check: nothing on screen waits for it, so a
// slow link should end in a fresh bank rather than in no fresh bank. 30 s, then one retry with 60 s,
// because a 457 KB file on mobile data really does take 33 s and the first try cannot know that.
const BANK_TIMEOUT = 30000;
const BANK_RETRY = 60000;
// 1098: the boot fetch starts here, after the budgets it uses exist. Called any earlier it threw on BANK_TIMEOUT's
// temporal dead zone, left BB.busy true and never asked for the file - a stuck loading line, which is the failure this
// whole design exists to avoid.
try { bankBootFile(); } catch (e) { diag('16-bank-sync.js:boot', e); }
function bankFetch(cap) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tm = ctl ? setTimeout(() => ctl.abort(), cap) : 0;
  // 9.53: a unique URL per build, so an edge cache can never pin an old bank on a player.
  return fetch(BANK_URL + '?v=' + APP_BUILD, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
    .then((r) => {
      if (!r.ok) throw 0;
      return r.text();
    })
    .then((t) => {
      clearTimeout(tm);
      return t;
    })
    .catch((e) => {
      clearTimeout(tm);
      const err = e || {};
      if (ctl && ctl.signal && ctl.signal.aborted) err.slow = true;
      throw err;
    });
}
function bankSync(manual) {
  if (BB.busy) return;
  BB.busy = true;
  BB.fail = false;
  bankStatusRender();
  let p;
  try {
    p = bankFetch(BANK_TIMEOUT).catch((e) => (e && e.slow ? bankFetch(BANK_RETRY) : Promise.reject(e)));
  } catch (e) {
    p = Promise.reject(e);
  }
  p.then((t) => {
      const j = JSON.parse(t);
      if (!bankOk(j)) throw 'refused';
      if (!bankIsMine(j)) throw 'refused'; // 1114: refused, but the device does not hold it - see BB.stale above
      // 1114: THE SECOND FETCH DOOR KEEPS AN IMPORT TOO - UNLESS THE PLAYER PRESSED THE REFRESH. There are two doors: the
      // boot file fetch and this refresh, and the refresh fires 300 ms after load by itself. Measured before this: a v999
      // import was played, and one reload later the device was on the site's v627 - the import survived the file fetch and
      // was wiped by the timer. A press is different: it is the explicit way back to the site's bank, so it always takes
      // what the site serves.
      if (!manual && bankKeepImport(j)) {
        diag('16-bank-sync.js:import-kept-sync', { imported: BB.snap.version, site: j.version });
        return;
      }
      BB.snap = j;
      BB.stuck = false;
      BB.retrying = false;
      BB.why = '';
      BB.src = 'online';
      BB.at = Date.now();
      try {
        localStorage.setItem('fqebank', t);
        localStorage.setItem(
          'fqebankmeta',
          JSON.stringify({ at: BB.at, v: j.version || '', src: 'online' }),
        );
      } catch (e) { diag('16-bank-sync.js:79', e); }
      if (manual) toast(STR('sync.toast.updated'));
      // 1099: a bank that lands through a refresh is still an arrival, and a tap made while the file was on its way is
      // still a promise. Same guard, same landing.
      resumeKeptDeal();
    })
    .catch((e) => {
      BB.fail = true;
      BB.stuck = !BB.snap;
      // 1116: THE MOST INFORMATIVE DOOR WINS. A refusal is a conclusion and an unreachable bank is a guess, so a guess
      // never overwrites a conclusion. Main's playtester measured the failure: it served the real v627 bank with its
      // version set to v999, the app correctly refused and kept the card up, and the card said «مش عارف أوصل للأسئلة»
      // because this catch wrote 'unreachable' after the boot door had already concluded 'refused'. The last door to fail
      // decided the sentence, and the sentence is the only thing telling a family whether to wait or to stop waiting.
      // 1119: TWO CONCLUSIONS AND ONE GUESS. 'refused' and 'missing' are things the site told us; 'unreachable' is what
      // we say when it told us nothing. A guess never overwrites a conclusion, and a conclusion replaces another
      // conclusion because it is the later, more specific answer from a door that actually got one.
      const concluded = e === 'refused' || e === 'missing';
      if (concluded || (BB.why !== 'refused' && BB.why !== 'missing')) BB.why = concluded ? e : 'unreachable';
      BB.retrying = false;
      if (manual) toast(STR('sync.toast.offline'));
    })
    .then(() => {
      BB.busy = false;
      bankStatusRender(true);
    });
}
function bankWhen() {
  try {
    const d = new Date(BB.at),
      n = new Date(),
      t = d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }),
      day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(),
      diff = Math.round((day(n) - day(d)) / 864e5);
    if (diff <= 0) return STR('sync.when.today') + t;
    if (diff === 1) return STR('sync.when.yesterday') + t;
    return STR('sync.when.date') + d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  } catch (e) {
    return STR('sync.when.now');
  }
}
function bankStatusHTML(id, quiet) {
  let cls = 'off',
    txt;
  // 1114: THE LOADING ROW IS A LINE, NOT A CONTROL. While a bank is on its way the refresh button is disabled, and it
  // still set the row's height to the button's 44 px: measured on home at 915x412 the row pushed the first card to
  // 367..415 in a panel that ends at 412, three pixels of card cut off, and at 320x568 the long idle text wrapped around
  // it into a 77 px row. With the button out of the way the row is the line itself and fits both.
  if (quiet === undefined) quiet = !BB.snap && (BB.busy || BB.retrying);
  const v = BB.snap && BB.snap.version ? ` (${E(BB.snap.version)})` : '';
  if (BB.busy || BB.retrying) {
    cls = 'wait';
    txt = STR('sync.status.loading');
  } else if (!BB.snap) {
    // 1114: "no questions loaded" is true for a device that has none and false for one holding the wrong version
    // 1120: AND THE LINE READS THE SAME VERDICT THE CARD READS. This branch handled stale and unreachable and then fell
    // through to «مفيش أسئلة محمّلة» for everything else, so a refused bank drew the card «الأسئلة محتاجة تحديث» over a
    // line saying nothing was loaded, and a site with no bank drew «مفيش أسئلة على الموقع دلوقتي» over the same wrong
    // line. Measured in both states. Each verdict now has its own sentence, chosen by the same rule bankFailCopy() uses,
    // so the two surfaces cannot disagree in any combination - and when one of them changes, this test is what says so.
    txt = !bankDown()
      ? STR('sync.status.empty')
      : BB.stale
        ? STR('sync.status.stale')
        : BB.why === 'refused'
          ? STR('sync.status.refused')
          : BB.why === 'missing'
            ? STR('sync.status.missing')
            : BB.why === 'unreachable'
              ? STR('sync.status.unreachable')
              : STR('sync.status.empty');
  } else if (BB.src === 'online' || BB.src === 'file') {
    // 1114: 'file' is the bank fetched from the site's own bank.json - the ordinary load since 1098 - and it used to fall
    // through to the embedded label, so a normal first load told the player their questions came from inside the game with
    // no internet. Measured on a clean load: the row read «الأسئلة المدمجة في اللعبة (من غير نت)» while playing v627 from
    // the site. The embedded copy is gone from the page; nothing reaches that label any more.
    cls = 'ok';
    txt = bankWhen();
  } else if (BB.src === 'manual') {
    // 1114: A BANK FROM A FILE SAYS SO, AND SAYS WHICH. The version a file declares is the one fact a family needs when
    // someone sends them a bank: without it the line reads "a file you chose" and leaves them unable to tell whether the
    // file they loaded is the one they meant. Measured on the imported state: the line read «ملف اخترتوه بإيدكم» with no
    // version anywhere on it, while BB.snap.version held v999.
    txt = STR('sync.src.manual') + v + STR('sync.src.manual_warn');
  } else if (BB.src === 'cache') {
    txt = STR('sync.src.cache') + v;
  } else {
    txt = STR('sync.src.embedded');
  }
  return `<div class="fsync" id="${id}"><i class="sdot ${cls}"></i><span>${txt}</span>${quiet ? '' : `<button type="button" class="fref" ${BB.busy ? 'disabled' : ''} onclick="bankSync(true)">${STR('sync.button.refresh')}</button>`}</div>`;
}
// 1114: ONE FAILURE SURFACE, IN ONE PLACE. The card used to exist only inside the topics step, and the auditor's
// measurement of the real worst case found the consequence: with no acceptable bank the topics step never renders, so
// [data-fq-retry] was not in the DOM at all and a real tap on new game changed nothing on screen. The home screen renders
// this instead, and the flow renders the same card when the player is deeper in.
// 1120: WHICH SENTENCE THE FAILURE OWNS, IN ONE PLACE. The card and the status line both read this, so they cannot drift
// into disagreeing about the same failure - the defect that made a refused bank show «الأسئلة محتاجة تحديث» above
// «مفيش أسئلة محمّلة». The order is the ruling: an old bank on the device is its own fact, then a conclusion the site
// gave us (refused, missing), then a guess that the link is down, then a first visit.
function bankFailKey() {
  if (bankDown() && BB.stale) return 'stale';
  const why = bankDown() ? BB.why : '';
  return why === 'refused' || why === 'missing' || why === 'unreachable' ? why : 'first';
}
function bankFailCopy() {
  const key = bankFailKey();
  const stale = key === 'stale';
  // 1114: THREE STATES, THREE SENTENCES. A refusal on a device holding an old bank, a refusal on a device holding
  // nothing, and - the new one - a bank that could not be reached at all. Telling a family with no connection that their
  // questions are old, or that they have none, is the same lie in a different direction.
  const unreachable = key === 'unreachable';
  // 1116: A REFUSAL IS NOT A FIRST VISIT. The site refusing this build's bank is a different fact from a device that has
  // never had questions, and only one of the two is worth waiting for. Main's ruling: the refused card says the questions
  // need updating; «قديمة» with the version stays for a device that actually holds an older bank.
  const refused = key === 'refused';
  // 1119: the third conclusion - the site has no bank at all. Its own sentence, because the action is different: try
  // again later, not update.
  const missing = key === 'missing';
  const title = STR(
    stale ? 'flow.stale_title'
      : refused ? 'flow.refused_title'
        : missing ? 'flow.missing_title'
          : unreachable ? 'flow.unreachable_title'
            : 'flow.first_time_title',
  );
  const note = stale
    ? STR('flow.stale_note', { have: BB.stale, need: (typeof pageBankV === 'function' && pageBankV()) || '' })
    : refused
      ? STR('flow.refused_note')
      : missing
        ? STR('flow.missing_note')
        : unreachable
          ? STR('flow.unreachable_note')
          : STR('flow.first_time_note');
  return { key, html: `<b>${title}</b><span>${note}</span>` + `<button type="button" class="fpri" data-fq-retry="1">${STR('flow.retry')}</button>` };
}
function bankFailCard(id) {
  const c = bankFailCopy();
  // data-why is how the drawn card says which sentence it is showing, so a later verdict can be compared with it rather
  // than guessed at from the text.
  return `<div class="fcard1"${id ? ` id="${id}"` : ''} data-why="${c.key}">${c.html}</div>`;
}
function bankStatusRender(full) {
  ['fsync', 'fsync2', 'fsynch'].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.outerHTML = bankStatusHTML(id);
  });
  // 1114: THE ROW CAN ARRIVE AFTER HOME WAS DRAWN. The home screen is built once, and the bank fails a second later, so
  // the failure inserts the row rather than waiting for a redraw that never comes - measured: with the row written only
  // into the home template, it never appeared, because the template ran before the first bank attempt had finished.
  try {
    const h = document.getElementById('home');
    if (h) {
      const card = document.getElementById('fqbankfail');
      // 1114: THE LOADING ROW IS FOR THE WINDOW ONLY. It is rendered into the home template while a bank is on its way, and
      // it has to leave when one arrives - otherwise home keeps a row it was not built with and grows taller than the
      // panel: measured on the gated tree, t578 found the first card cut by the panel edge at 320x568 (525..593 against
      // 568) and 915x412 (367..415 against 412) because the row stayed after the bank landed.
      const row = document.getElementById('fsynch');
      if (row && BB.snap) row.remove();
      if (row) row.style.display = bankDown() ? 'none' : '';
      // 1119: THE CARD OWNS THE RETRY, SO THE ROW IS NOT DRAWN WHILE IT IS UP. The row is left over from the loading
      // window (home emits it while a bank is on its way) and it survived the failure: measured at 320x568 with the
      // bank answering 404, the card sat at 342..537 and the row at 537..581 in a 568 px viewport, so the row's
      // refresh button was cut by the bottom edge and there were two retry controls one above the other. Main's ruling:
      // hide the row rather than shrink the card, because the card is the surface that owns the retry. Hidden, not
      // removed - a row that cannot come back is the defect this lane has already shipped once - and the line below
      // decides it from the state on every render, so the row returns the moment the card is not the thing on screen.
      if (bankDown() && !card) {
        // above the buttons, where a finger lands without scrolling - measured at 320x568 the card below the buttons had
        // its centre at y=585 in a 568 px viewport, so elementFromPoint found nothing there at all
        const brand = h.querySelector('.hbrand');
        if (brand) brand.insertAdjacentHTML('afterend', bankFailCard('fqbankfail'));
        // 1114: and the actions that cannot work go, rather than sitting half-drawn under the card at the fold - measured
        // on 320x568, the new-game button started at the very bottom edge and was clipped, which reads as a broken screen
        // rather than a deliberate message.
        // 1114: hidden, not removed. Removing them was irreversible: when the retry landed the card went and the actions
        // never came back (measured: stuck:false, snap:true, zero .hbig, on all six sizes).
        for (const el of h.querySelectorAll('.hbig')) el.style.display = 'none';
      } else if (card && bankDown()) {
        // 1120: THE CARD FOLLOWS THE VERDICT. Nothing re-drew the card when the verdict changed: start unreachable and let
        // the site answer a well-formed bank of the wrong version, and BB.why became 'refused' while the card still said
        // «مش عارف أوصل للأسئلة». The card is redrawn IN PLACE - the same element, new copy, so there is no swap and no
        // flash - and only when the sentence actually changed, which data-why records.
        // AND NEVER THE OTHER DIRECTION: a guess may not overwrite a conclusion. bankFailKey() is the one rule both the
        // card and the status line read, and BB.why already refuses to let 'unreachable' replace 'refused' or 'missing'
        // (see the catch in bankBootFile), so a later dropped request cannot walk the card back to "can't reach it".
        const k = bankFailKey();
        if (card.getAttribute('data-why') !== k) {
          card.innerHTML = bankFailCopy().html;
          card.setAttribute('data-why', k);
        }
      } else if (!bankDown()) {
        if (card) card.remove();
        // 1114: AND THE RECOVERY PUTS THEM BACK. A failed attempt followed by a good one is the ordinary slow-link case,
        // not the failure case, and it must end on a home screen a player can start a game from.
        for (const el of h.querySelectorAll('.hbig')) el.style.display = '';
      }
    }
  } catch (e) { diag('16-bank-sync.js:bankfail', e); }
  if (full && S.view === 'setup' && W.step === 'topics' && !document.getElementById('home')) {
    try {
      render();
    } catch (e) { diag('16-bank-sync.js:135', e); }
  }
}
setTimeout(() => bankSync(false), 300);

// 1105 FIX FOR t520: THE RETRY DOOR IS WIRED BY DELEGATION, NOT BY AN INLINE HANDLER. The gate's baseline treats every new
// inline handler as a new handler, and it was right to stop the build: the button I added in 1104 wired its tap with an
// inline onclick attribute and the baseline had never seen it. A document listener keeps the baseline meaning what it says and
// works for a card that is re-rendered (the empty card is drawn on every status change).
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-fq-retry]') : null;
    if (!b) return;
    e.preventDefault();
    try { bankSync(true); } catch (err) { diag('16-bank-sync.js:retry-tap', err); }
  });
}
