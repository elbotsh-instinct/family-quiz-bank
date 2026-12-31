// ===== 5.7 APP UPDATE: hosted web app, service worker, in-game update
const APP_BUILD=1124;
const APP_REPO_URL = 'https://elbotsh-instinct.github.io/family-quiz-bank/';
const CHK_TIMEOUT = 25000; // ms; a real slow round trip measured 7.96s, so 9s was too tight
// 9.96: THE BANK IS A VERSION TOO. A content publish moves the bank and leaves APP_BUILD alone, so the build-only
// comparison below could not see it: the worker announced UPDATE_READY with the same build, the page dropped the
// message, and a bank-only publish sat unnoticed until somebody reloaded by hand. That is the complaint the whole
// update path exists for - a content publish that needs a cold start to land. myBank() is the bank this page embeds
// (the bbemb script the build writes); a newer bank from the worker is an update exactly like a newer build.
// 1097: THE VERSION IS READ, NOT PARSED. This used to JSON.parse the whole embedded bank - about a megabyte at v623 - to
// get one short string out of it, and it ran in the boot path every time the page opened. The version is the first key of
// the blob, so a pattern on the first few hundred characters answers the same question for nothing. Same shape as
// sxBankEmbedded(), which already reads the version this way for the settings pane. Nothing else about the comparison
// changes: it is still the bank THIS PAGE embeds that is compared with the worker's.
function myBank() {
  try {
    const el = document.getElementById('bbemb');
    if (!el) return null;
    const m = /"version"\s*:\s*"([^"]*)"/.exec(String(el.textContent).slice(0, 400));
    return m ? m[1] : null;
  } catch (e) {
    return null;
  }
}
function bankNo(v) {
  return +String(v == null ? '' : v).replace(/[^0-9]/g, '') || 0;
}
function bankNewer(a, b) {
  return !!a && !!b && bankNo(a) > bankNo(b);
}
// 10.0 (1054): HOW LONG A WORKER MAY STAY BEHIND THE SERVED BUILD BEFORE THE PAGE RECOVERS BY ITSELF. A browser that
// stops re-checking its worker script never installs a new one, and then a normal reload keeps serving the old page from
// the old cache - measured on 22 Dec, a page sat on 1050 while the site served 1052, and only unregistering the worker
// and deleting the caches by hand moved it. Eight seconds is longer than any healthy worker swap here (a local swap
// measured 4 s) and short enough that a player never notices more than a pause.
const STALE_WAIT = 8000;
// 10.0 (1055): THE CHECK POLICY. A failure backs off instead of hammering a link that is already struggling: 1, 2, 5 and
// then 15 minutes, and every success puts it back to the front. The interval check skips a cycle while a backoff is live.
const AU_BACKOFF = [60000, 120000, 300000, 900000];
const AU = {
  st: 'idle',
  wbuild: null,
  staleT: 0,
  staleAt: 0,
  latest: null,
  at: 0,
  web: /^https?:/.test(location.protocol),
  sw: false,
  msg: '',
};
function appBase() {
  return AU.web ? location.href.replace(/[#?].*$/, '').replace(/[^\/]*$/, '') : APP_REPO_URL;
}
try {
  AU.at = +localStorage.getItem('fqeupdchk') || 0;
} catch (e) { diag('17-app-update.js:17', e); }
function appStatusHTML() {
  let cls = 'off',
    txt,
    btn = '';
  const v = STR('settings.status.version_label') + E(VER);
  if (AU.st === 'busy') {
    cls = 'wait';
    txt = STR('update.checking');
  } else if (AU.st === 'applying') {
    cls = 'wait';
    txt = STR('update.applying');
  } else if (AU.st === 'new') {
    cls = 'wait';
    txt = STR('update.new_version', {version: E(AU.latest.version), current: E(VER)});
    btn = '<button type="button" class="fref fgo" onclick="appApply()">' + STR('update.apply_now') + '</button>';
  } else if (AU.st === 'ok') {
    cls = 'ok';
    txt = v + STR('update.latest_suffix');
  } else if (AU.st === 'stale') {
    cls = 'wait';
    txt = v + STR('update.stale_suffix');
  } else if (AU.st === 'failed') {
    cls = 'off';
    // A failure the player can see, in the same row as everything else, and only after it has happened twice: a flaky
    // mobile link should not nag, but a second failure in a row is information, not noise. And the row says which kind of
    // failure it was: a worker holding an old copy is not the player's network.
    const own = AU.why === 'worker' || AU.why === 'bytes' || AU.why === 'bank';
    txt = v + (own ? STR('update.stale_suffix') : AU.why === 'slow' ? STR('update.slow_suffix') : STR('update.offline_suffix'));
  } else if (AU.st === 'slow') {
    txt = v + STR('update.slow_suffix');
  } else if (AU.st === 'offline') {
    txt = v + STR('update.offline_suffix');
  } else {
    txt = v;
  }
  if (!AU.web)
    btn =
      '<button type="button" class="fref" onclick="window.open(APP_REPO_URL,\'_blank\')">' + STR('update.open_web') + '</button>';
  else if (AU.st !== 'new')
    btn =
      '<button type="button" class="fref" ' +
      (AU.st === 'busy' || AU.st === 'applying' ? 'disabled' : '') +
      ' onclick="appCheck(true)">' + STR('update.check_button') + '</button>';
  const last = AU.at ? new Date(AU.at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '—';
  const info = `<small class="fbld" dir="rtl">${STR('update.build_line', {build: APP_BUILD, at: last, sw: swState()})}</small>`;
  return `<div class="fsync" id="fupd"><i class="sdot ${cls}"></i><span>${txt}${info}</span>${btn}</div>`;
}
var mustWait = 0;
function mustBanner() {
  if (document.getElementById('fqmust')) return;
  // 10.0 (1059): THE BANNER WAITS FOR AN IDLE SCREEN, the way the update bar does. A required update is the one notice
  // that may not wait forever, but it may still not land over a live question: the playtester measured it painting at
  // y 12-79 with a card on screen at 320x568. It is unreachable today (minVersion is 0), which is exactly why it is worth
  // gating before somebody publishes a minVersion and finds out mid-round.
  if (typeof updIdle === 'function' && !updIdle()) {
    if (mustWait) return;
    let n = 0;
    mustWait = setInterval(() => {
      if (++n > 240 || (typeof updIdle === 'function' && updIdle())) {
        clearInterval(mustWait);
        mustWait = 0;
        if (typeof updIdle === 'function' && updIdle()) mustBanner();
      }
    }, 1000);
    return;
  }
  const d = document.createElement('div');
  d.id = 'fqmust';
  d.className = 'fqmust';
  d.setAttribute('role', 'status');
  d.innerHTML = '<span>' + STR('update.important') + '</span><button type="button" class="fgo">' + STR('update.update_now') + '</button><button type="button" aria-label="' + STR('update.hide') + '">×</button>';
  const b = d.querySelectorAll('button');
  b[0].onclick = () => appApply();
  b[1].onclick = () => d.remove();
  document.body.appendChild(d);
}
function appRender() {
  if (typeof updBar === 'function') updBar();
  const e = document.getElementById('fupd');
  const old = document.getElementById('fapk');
  if (old) old.remove();
  if (e) e.outerHTML = appStatusHTML() + apkHTML();
}
function appCheck(manual) {
  if (!AU.web) {
    AU.st = 'idle';
    appRender();
    return Promise.resolve();
  }
  if (AU.st === 'busy' || AU.st === 'applying') return Promise.resolve();
  AU.st = 'busy';
  appRender();
  // A slow link is not an offline app. The cap has to survive Egyptian mobile data (a real round trip
  // measured 7.96s), so it is 25s and a timeout gets one more try before we say anything at all.
  const attempt = (n) =>
    chkFetch().catch((e) => {
      if (n === 0 && e && e.slow) return attempt(1);
      throw e;
    });
  return attempt(0)
    .then((j) => {
      chkStamp();
      AU.tries = 0;
      AU.nextAt = 0;
      if (j && +j.build > APP_BUILD) {
        const first = !AU.latest || +AU.latest.build !== +j.build;
        AU.st = 'new';
        AU.latest = j;
        if (first) AU.rt = 0;
        AU.must = +j.minVersion > APP_BUILD;
        let tried = '';
        try {
          tried = localStorage.getItem('fqeupdtry') || '';
        } catch (e) { diag('17-app-update.js:105', e); }
        const loop = tried.split(':')[0] === String(j.build) && Date.now() - +tried.split(':')[1] < 600000;
        if (!manual && !loop && first)
          try {
            toast(AU.must ? STR('update.toast.important') : STR('update.toast.new'));
          } catch (e) { diag('17-app-update.js:110', e); }
        if (AU.must) mustBanner();
        // 9.53: a player on the setup screen with no game in progress gets the update by itself.
        // Anywhere else the bar appears and the game is never interrupted.
        if (!AU.must && !AU.ready && updIdle()) appApply();
        else updBar();
        swKick(first);
        swRetry();
        clearTimeout(AU.staleT);
        AU.staleT = setTimeout(() => checkStale(+j.build), STALE_WAIT);
      } else if (j && bankNewer(j.content, myBank())) {
        // ONE DOCUMENT, TWO ANSWERS: the same fetch that says the build is current says the bank is newer. Before this,
        // a content publish was invisible here and arrived only through the worker's message.
        const first2 = !AU.latest || String(AU.latest.bank) !== String(j.content);
        AU.st = 'new';
        AU.latest = { version: String(j.content), build: +j.build || APP_BUILD, bank: j.content, file: 'index.html', bankOnly: true };
        if (first2) {
          AU.rt = 0;
          try { toast(STR('update.toast.new')); } catch (e) {}
        }
        // 10.0 (1055): A BANK PUBLISH IS ANNOUNCED, NOT APPLIED. The build path may apply itself on a setup screen that
        // nothing is happening on; a bank publish changes the questions under the player, so it waits in the bar until
        // somebody presses it. t601 asserts exactly that, and it is the safer of the two.
        updBar();
        // ...but the announcement still has to reach the worker, or the next navigation serves the old bank out of a cache
        // nobody asked to refresh. One fetch of bank.json is what makes the worker's own bankRefresh run; the page throws
        // the body away and applies nothing.
        try { fetch(appBase() + 'bank.json?t=' + Date.now(), { cache: 'no-store' }).catch(() => {}); } catch (e) {}
      } else AU.st = 'ok';
      appRender();
    })
    .catch((e) => {
      // the attempt finished, so the time is known even when the answer is not
      chkStamp();
      AU.tries = (AU.tries || 0) + 1;
      AU.nextAt = Date.now() + (AU_BACKOFF[Math.min(AU.tries, AU_BACKOFF.length) - 1] || 900000);
      // the first failure stays quiet ('slow'/'offline' in the row); the second in a row is shown as a failure, because
      // two in a row is a pattern rather than a moment of bad signal
      AU.st = AU.tries >= 2 ? 'failed' : e && e.slow ? 'slow' : 'offline';
      appRender();
    });
}
// One request with the cap. slow=true means the cap fired, which is a slow link, not a dead one.
function chkFetch() {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tm = ctl ? setTimeout(() => ctl.abort(), CHK_TIMEOUT) : 0;
  return fetch(appBase() + 'version.json?t=' + Date.now(), {
    cache: 'no-store',
    signal: ctl ? ctl.signal : undefined,
  })
    .then((r) => {
      if (!r.ok) throw 0;
      return r.json();
    })
    .then((j) => {
      clearTimeout(tm);
      return j;
    })
    .catch((e) => {
      clearTimeout(tm);
      const err = e || {};
      if (ctl && ctl.signal && ctl.signal.aborted) err.slow = true;
      throw err;
    });
}
function chkStamp() {
  AU.at = Date.now();
  try {
    localStorage.setItem('fqeupdchk', AU.at);
  } catch (e) { diag('17-app-update.js:94', e); }
}
// 9.53: the update bar. It takes its own height at the top of the page (body.fq-updbar-on), so the board,
// the score and the question are never underneath it. It has no dismiss button on purpose: the bar is the
// only place that says a new build exists, and the tap is what starts the swap.
let updBarWait = 0;
const updIdle = () => {
  try {
    return !S || !S.view || S.view === 'home' || FQ.modes.idle();
  } catch (e) {
    return false;
  }
};
function updBar() {
  const ready =
    AU.web &&
    !!AU.latest &&
    (+AU.latest.build > APP_BUILD || bankNewer(AU.latest.bank, myBank())) &&
    (AU.st === 'new' || AU.st === 'applying' || AU.st === 'done' || AU.st === 'offline' ||
      AU.st === 'failed' || AU.st === 'stale');
  // 9.94: THE BAR DOES NOT LAND IN THE MIDDLE OF A ROUND. It used to appear whenever the check came back, and the
  // moment it appears is the moment a version is published, which is to say while the family is playing: the
  // playtester's frame is a player mid-question with the hint open and a failed-update bar across the top. A message
  // about a new build can wait for a screen where nothing is being played. While a round is on, the bar stays queued
  // and a light timer asks again; the moment the app is idle (home, setup, the end of a round) it paints.
  if (ready && !updIdle()) {
    if (!updBarWait) {
      let n = 0;
      updBarWait = setInterval(() => {
        if (++n > 240 || !updIdle()) {
          if (n > 240) {
            clearInterval(updBarWait);
            updBarWait = 0;
          }
          return;
        }
        clearInterval(updBarWait);
        updBarWait = 0;
        updBar();
      }, 1000);
    }
    const old = document.getElementById('fqupdb');
    if (old) old.remove();
    try {
      document.body.classList.remove('fq-updbar-on');
    } catch (x) {}
    return;
  }
  const show = ready;
  let e = document.getElementById('fqupdb');
  if (!show) {
    if (e) e.remove();
    try {
      document.body.classList.remove('fq-updbar-on');
    } catch (x) {}
    return;
  }
  if (!e) {
    e = document.createElement('div');
    e.id = 'fqupdb';
    e.className = 'fq-updbar';
    e.setAttribute('role', 'status');
    document.body.appendChild(e);
  }
  const v = E((AU.latest && AU.latest.version) || '');
  let h = '';
  if (AU.st === 'new') h = '<b>' + STR('update.bar.new', {version: v}) + '</b><button type="button" class="fq-updbar-b">' + STR('update.bar.update') + '</button>';
  else if (AU.st === 'applying') h = '<b>' + STR('update.bar.downloading', {version: v}) + '</b><span class="fq-updbar-p">' + (AU.pct || 0) + '%</span>';
  else if (AU.st === 'done') h = '<b>' + STR('update.bar.done', {version: v}) + '</b><span class="fq-updbar-p">100%</span>';
  else h = '<b>' + STR('update.bar.failed') + '</b><button type="button" class="fq-updbar-b">' + STR('update.try_again') + '</button>';
  try {
    e.setAttribute('data-bank', (AU.latest && AU.latest.bank) || '');
  } catch (x) {}
  if (e.innerHTML !== h) e.innerHTML = h;
  const btn = e.querySelector('.fq-updbar-b');
  if (btn && btn.onclick !== appApply) btn.onclick = () => appApply();
  try {
    const hh = e.offsetHeight;
    if (hh) document.documentElement.style.setProperty('--fqupdb-h', hh + 'px');
    document.body.classList.add('fq-updbar-on');
  } catch (x) {}
}
// Download the announced build with real progress, prove the file is whole and carries that build, then let
// the worker do the swap: it downloads and verifies the same file again, installs it under its own build
// cache, and only then takes over. Nothing that did not verify can ever be activated.
async function appApply() {
  if (AU.st !== 'new' && AU.st !== 'offline') return;
  AU.st = 'applying';
  AU.pct = 0;
  appRender();
  updBar();
  try {
    if (AU.latest && AU.latest.bankOnly) {
      // A CONTENT PUBLISH IS NOT A PAGE SWAP. The page it is running is current; what moved is the bank, and the page
      // embeds its own copy, so the honest apply is: fetch the new bank once, check it is whole, then reload into it.
      const rb = await fetch(appBase() + 'bank.json?t=' + Date.now(), { cache: 'no-store' });
      if (!rb.ok) throw 0;
      const jb = await rb.json();
      if (!jb || !jb.cats || !jb.cats.length) throw 0;
      // 10.0 (1055): THE BANK HAS TO BE THE ONE THAT WAS ANNOUNCED. A worker holding an old cache answers this fetch with
      // the bank it already has, so a check that only asked "is it whole" would reload into the same old content and call
      // it done - the content-side shape of the same defect. A bank that did not move is a stale worker, not a success.
      if (bankNo(jb.version) < bankNo(AU.latest.bank)) {
        AU.st = 'failed';
        AU.why = 'bank';
        AU.pct = 0;
        appRender();
        updBar();
        recoverStale(0);
        return;
      }
      AU.pct = 100;
      updBar();
      AU.st = 'done';
      appRender();
      setTimeout(() => { location.reload(); }, 900);
      return;
    }
    const u = appBase() + (AU.latest.file || 'index.html');
    const r = await fetch(u + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw 0;
    const total = +r.headers.get('content-length') || 0;
    let t = '';
    if (r.body && r.body.getReader && total) {
      const rd = r.body.getReader(),
        dec = new TextDecoder();
      let got = 0;
      for (;;) {
        const st = await rd.read();
        if (st.done) break;
        got += st.value.length;
        t += dec.decode(st.value, { stream: true });
        const p = Math.min(99, Math.floor((got * 100) / total));
        if (p !== AU.pct) {
          AU.pct = p;
          updBar();
        }
      }
      t += dec.decode();
    } else {
      t = await r.text();
    }
    const bm = /const APP_BUILD=(\d+)/.exec(t);
    if (t.length < 200000 || !bm || t.lastIndexOf('</html>') < t.length - 40) throw 0;
    // 10.0 (1055): APPLYING THAT DELIVERS THE OLD PAGE IS A FAILURE, NOT A SLOW SUCCESS. The download goes through the
    // worker, so a worker holding the old build answers with the old build; before this, those bytes failed the build
    // check and the row said 'offline' - the wrong name for it, and no recovery. It is the stale worker, and it recovers.
    if (+bm[1] !== +AU.latest.build) {
      AU.st = 'failed';
      AU.why = 'bytes';
      AU.pct = 0;
      appRender();
      updBar();
      checkStale(+AU.latest.build);
      return;
    }
    AU.pct = 100;
    updBar();
    if (AU.reg) {
      const took = new Promise((res) => {
        const tm = setTimeout(() => res(false), 12000);
        try {
          navigator.serviceWorker.addEventListener(
            'controllerchange',
            () => {
              clearTimeout(tm);
              res(true);
            },
            { once: true },
          );
        } catch (e) {
          clearTimeout(tm);
          res(false);
        }
      });
      try {
        await AU.reg.update();
      } catch (e) {}
      const swapped = await took;
      // 10.0 (1055): APPLYING IS NOT PROGRESS BY ITSELF. A page that fetched the new build and then waited for a worker
      // that never arrived used to sit here and reload into the same old build - which is exactly how a browser stayed on
      // an old release while the site served a new one. Twelve seconds with no controller change is a failure with a
      // name, and it hands straight over to the stale-worker recovery.
      if (!swapped) {
        AU.st = 'failed';
        AU.why = 'worker';
        AU.pct = 0;
        appRender();
        updBar();
        checkStale(+AU.latest.build);
        return;
      }
    }
    AU.st = 'done';
    try {
      localStorage.setItem('fqeupdtry', AU.latest.build + ':' + Date.now());
    } catch (e) { diag('17-app-update.js:applytry', e); }
    appRender();
    updBar();
    setTimeout(() => {
      location.reload();
    }, 1400);
  } catch (e) {
    AU.st = 'offline';
    AU.pct = 0;
    appRender();
    updBar();
    try {
      toast(STR('update.toast.failed'));
    } catch (x) {}
  }
}
// The service worker is the main updater (its bytes change every build). The page only nudges it and shows a notice.
// Kick = ask the browser to look for a new sw.js. At most once a minute. Retry steps while a newer build is announced
// but not delivered yet: 15 s, 45 s, 120 s, 300 s, then only on return to the page or when the network comes back.
const SW_RETRY = [15, 45, 120, 300];
// The worker's own build, asked directly. Resolves null when there is no controller or no answer in time - a worker that
// does not answer is treated as unknown rather than as current, because guessing "current" is how the page lied before.
function swBuild(ms) {
  return new Promise((res) => {
    try {
      const c = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!c) return res(null);
      const tm = setTimeout(() => res(null), ms || 2500);
      const on = (e) => {
        const d = e.data || {};
        if (d.type !== 'BUILD') return;
        clearTimeout(tm);
        navigator.serviceWorker.removeEventListener('message', on);
        AU.wbuild = +d.build;
        res(+d.build);
      };
      navigator.serviceWorker.addEventListener('message', on);
      c.postMessage({ type: 'BUILD?' });
    } catch (e) { res(null); }
  });
}
// 10.0 (1054): THE RECOVERY, AND IT ONLY EVER RUNS WHEN NOBODY IS PLAYING. Unregister, drop this app's caches, reload
// once. A reload mid-question would be worse than an old build, so a round in progress defers it; and a stamp in
// localStorage stops it becoming a reload loop if the cause is something else entirely.
function recoverStale(target) {
  try {
    if (!updIdle()) { setTimeout(() => recoverStale(target), 10000); return; }
    let last = 0;
    try { last = +localStorage.getItem('fqstalerec') || 0; } catch (e) {}
    if (Date.now() - last < 600000) return;
    try { localStorage.setItem('fqstalerec', String(Date.now())); } catch (e) {}
    AU.st = 'stale';
    appRender();
    const purge = () => caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf('fq-app-') === 0 || k === 'fq-prev').map((k) => caches.delete(k)))).catch(() => {});
    const reg = navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration() : Promise.resolve(AU.reg);
    Promise.resolve(reg)
      .then((r) => (r ? r.unregister() : null))
      .then(purge)
      .then(() => { location.reload(); })
      .catch(() => { try { location.reload(); } catch (e) {} });
  } catch (e) { diag('17-app-update.js:stale', e); }
}
// Is the worker behind the build the site serves? Asked once per check, after the kick has had its moment.
function checkStale(target) {
  if (!AU.web || !target) return;
  if (+APP_BUILD >= +target) return;                    // the page is already there
  // 'applying' is NOT a reason to skip: a page stuck mid-apply is the most common shape of this defect - it fetched the
  // new page, waited for a worker that never arrives, and sat there. Only a recovery already under way is a reason.
  if (AU.st === 'stale') return;
  swBuild(2500).then((wb) => {
    if (wb !== null && wb >= +target) return;           // the worker is current; the swap is just in flight
    if (+APP_BUILD >= +target) return;
    recoverStale(target);
  });
}
function swKick(force) {
  if (!AU.reg || !AU.web) return;
  if (!force && Date.now() - (AU.kickAt || 0) < 60000) return;
  AU.kickAt = Date.now();
  try {
    AU.reg.update().catch(() => {});
  } catch (e) { diag('17-app-update.js:167', e); }
}
function swRetry() {
  if (AU.ready || AU.st !== 'new') return;
  const d = SW_RETRY[AU.rt || 0];
  if (d === undefined) return;
  AU.rt = (AU.rt || 0) + 1;
  setTimeout(() => {
    if (AU.ready || AU.st !== 'new') return;
    swKick(true);
    appCheck(false);
    swRetry();
  }, d * 1000);
}
function swState() {
  if (!('serviceWorker' in navigator) || !AU.web) return STR('update.sw.unsupported');
  return navigator.serviceWorker.controller ? STR('update.sw.on') : STR('update.sw.starting');
}
if (AU.web && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.type !== 'UPDATE_READY') return;
    AU.wbuild = +d.build || AU.wbuild;
    const buildUp = +d.build > APP_BUILD;
    const bankUp = bankNewer(d.bank, myBank());
    if (!buildUp && !bankUp) return;
    AU.ready = true;
    AU.latest =
      buildUp && AU.latest && +AU.latest.build >= +d.build
        ? AU.latest
        : {
            version: bankUp && !buildUp ? String(d.bank) : STR('update.build_prefix') + d.build,
            build: +d.build,
            bank: d.bank || null,
            file: 'index.html',
          };
    AU.st = 'new';
    try {
      toast(STR('update.toast.new_installed'));
    } catch (x) {}
    appRender();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      swKick(true);
      appCheck(false);
    }
  });
  window.addEventListener('online', () => {
    swKick(true);
    appCheck(false);
  });
}
if (AU.web && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        AU.sw = true;
        AU.reg = reg;
      })
      .catch(() => {});
    try {
      navigator.storage && navigator.storage.persist && navigator.storage.persist();
    } catch (e) { diag('17-app-update.js:213', e); }
  });
}
// 9.53: every load, every return to the page, and every 15 minutes while the page is visible.
setTimeout(() => {
  if (AU.web && navigator.onLine !== false) appCheck(false);
}, 2500);
setInterval(() => {
  try {
    // a live backoff means the last attempt failed: skip this cycle rather than hammer a link that is already struggling
    if (AU.nextAt && Date.now() < AU.nextAt) return;
    if (document.visibilityState === 'visible' && navigator.onLine !== false) appCheck(false);
  } catch (e) { diag('17-app-update.js:interval', e); }
}, 900000);

// ===== APK UPDATE: only when the game runs inside the Android app (window.FQApp is added by the app)
// The app shell cannot update itself, so a newer app file is downloaded from the site and
// handed to Android's installer. Android asks once to tap Install. Same signing key is required.
const APK = { st: 'idle', info: null, p: 0, msg: '' };
const hasApk = () => typeof window.FQApp !== 'undefined' && !!window.FQApp;
function apkHTML() {
  if (!hasApk()) return '';
  let cls = 'off',
    txt = '',
    btn = '';
  let cur = '';
  try {
    cur = FQApp.versionName();
  } catch (e) { diag('17-app-update.js:233', e); }
  if (APK.st === 'new') {
    cls = 'wait';
    txt =
      STR('update.apk.available', {version: E(APK.info.versionName), current: E(cur)});
    btn = '<button type="button" class="fref fgo" onclick="apkInstall()">' + STR('update.apk.install') + '</button>';
  } else if (APK.st === 'dl') {
    cls = 'wait';
    txt = STR('update.apk.downloading', {pct: APK.p});
  } else if (APK.st === 'ready') {
    cls = 'wait';
    txt = STR('update.apk.ready');
    btn = '<button type="button" class="fref fgo" onclick="apkInstall()">' + STR('update.apk.open_install') + '</button>';
  } else if (APK.st === 'perm') {
    cls = 'wait';
    txt = STR('update.apk.permission');
    btn = '<button type="button" class="fref fgo" onclick="apkInstall()">' + STR('update.try_again') + '</button>';
  } else if (APK.st === 'err') {
    txt = STR('update.apk.failed', {msg: E(APK.msg)});
    btn = '<button type="button" class="fref" onclick="apkCheck(true)">' + STR('update.check_button') + '</button>';
  } else if (APK.st === 'ok') {
    cls = 'ok';
    txt = STR('update.apk.ok', {version: E(cur)});
  } else {
    txt = STR('update.apk.current', {version: E(cur)});
    btn = '<button type="button" class="fref" onclick="apkCheck(true)">' + STR('update.check_button') + '</button>';
  }
  return `<div class="fsync" id="fapk"><i class="sdot ${cls}"></i><span>${txt}</span>${btn}</div>`;
}
function apkRender() {
  const e = document.getElementById('fapk');
  if (e) e.outerHTML = apkHTML();
}
function apkCheck(manual) {
  if (!hasApk() || APK.st === 'dl') return Promise.resolve();
  return fetch(appBase() + 'apk.json?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => {
      if (!r.ok) throw 0;
      return r.json();
    })
    .then((j) => {
      if (j && +j.versionCode > +FQApp.versionCode() && j.file && j.sha256) {
        APK.st = 'new';
        APK.info = j;
        if (!manual)
          try {
            toast(STR('update.toast.apk'));
          } catch (e) { diag('17-app-update.js:284', e); }
      } else APK.st = 'ok';
      apkRender();
    })
    .catch(() => {
      if (manual) {
        APK.st = 'err';
        APK.msg = STR('update.offline');
      }
      apkRender();
    });
}
function apkInstall() {
  if (!hasApk() || !APK.info || APK.st === 'dl') return;
  if (APK.st === 'ready') {
    try {
      if (FQApp.reopen()) return;
    } catch (e) { diag('17-app-update.js:301', e); }
  }
  APK.st = 'dl';
  APK.p = 0;
  apkRender();
  try {
    FQApp.install(appBase() + APK.info.file, String(APK.info.sha256), +APK.info.size || 0);
  } catch (e) {
    APK.st = 'err';
    APK.msg = STR('update.apk.unsupported');
    apkRender();
  }
}
// called by the app: {t:'progress',p:0-100} | {t:'ready'} | {t:'perm'} | {t:'error',m:'...'}
window.fqApkEvent = function (e) {
  if (!e) return;
  if (e.t === 'progress') APK.p = e.p | 0;
  else if (e.t === 'ready') APK.st = 'ready';
  else if (e.t === 'perm') APK.st = 'perm';
  else if (e.t === 'error') {
    APK.st = 'err';
    APK.msg = String(e.m || STR('mini.answer.wrong'));
  }
  apkRender();
};
setTimeout(() => {
  if (hasApk() && navigator.onLine !== false) apkCheck(false);
}, 4000);
