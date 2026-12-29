// ===== 5.4 HOME SCREEN (warm living room), history, settings, pages
const HK = 'fqehist';
let HIST = [];
try {
  HIST = JSON.parse(localStorage.getItem(HK) || '[]');
} catch (e) { diag('15-home.js:6', e); }
const hSave = () => {
  try {
    localStorage.setItem(HK, JSON.stringify(HIST.slice(0, 50)));
  } catch (e) { diag('15-home.js:10', e); }
};
let HP = 'main';
const hLive = () =>
  !!(S.used && S.score && S.view !== 'over' && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT());
const HLOGO =
  '<svg class="hlogo" viewBox="0 0 160 160" aria-hidden="true"><rect width="160" height="160" rx="42" style="fill:var(--gold)"/><circle cx="44" cy="38" r="12" style="fill:var(--t0)"/><circle cx="116" cy="38" r="12" style="fill:var(--t1)"/><g transform="translate(160,14) scale(-1,1)" fill="none" style="stroke:var(--bg)" stroke-width="16" stroke-linecap="round"><path d="M58 76C58 58 69 49 82 49C95 49 105 58 105 70C105 85 82 87 82 104"/></g><circle cx="78" cy="128" r="8" style="fill:var(--bg)"/></svg>';
const HIC = {
  new: 'M8 5v14l11-7z',
  hist: 'M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  how: 'M9 9a3 3 0 1 1 4 2.8c-1 .5-1 1.2-1 2.2M12 18h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  set: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
  about: 'M12 11v6M12 7h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  news: 'M12 3l2.5 5.5 6 .7-4.4 4 1.2 6L12 16.5 6.7 19.2l1.2-6-4.4-4 6-.7z',
  quick: 'M13 3L5 14h6l-1 7 8-11h-6z',
  cont: 'M5 12h14M13 6l6 6-6 6',
  // the studio: a light cone over a floor line, for the Millionaire tile
  studio: 'M12 3l6 14H6zM4 20h16M9.5 12h5',
};
const hIc = (k) =>
  `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${HIC[k]}"/></svg>`;
const hShort = (n) => {
  n = String(n || '').replace(TEAM_PREFIX_RE, '');
  return n.length > 9 ? n.slice(0, 8) + '…' : n;
};
function hHome() {
  // 1114: THE ACTIONS ARE ALWAYS IN THE TEMPLATE, and a failed bank HIDES them rather than leaving them out. They used
  // to be omitted while stuck, and the row that inserts the card also removed them from the DOM - so when a retry landed
  // and the bank was good again, the card went and the new-game button never came back: a home screen with no way to
  // start a game, on every size. Measured on this tree: `stuck:false, snap:true` with zero `.hbig` in the page. A hidden
  // button can be shown again; a removed one cannot.
  const sh = bankDown() ? ' style="display:none"' : '';
  // 1114: AND THE WINDOW BEFORE THE CARD. A bank that is on its way - busy, or waiting out a retry - used to leave the
  // home screen with nothing to say: measured on a cold profile, rows=[] for the whole 3.2 s window, so suppressing the
  // card would have traded a false alarm for a home screen that looks normal and does nothing. The existing status row
  // says «بيتحدّث...» and is already refreshed by bankStatusRender, so it is what fills that window.
  const l = hLive();
  const T = [
    ['hist', STR('home.menu.previous_games'), 'hist'],
    ['how', STR('home.menu.how_to_play'), 'how'],
    ['set', STR('home.menu.settings'), 'set'],
    ['about', STR('home.menu.about_game'), 'about'],
    ['news', STR('home.menu.whats_new'), 'news'],
    ['quick', STR('home.menu.quick_games'), 'quick'],
  ].concat(FQ.modes.has('ml') ? [['ml', FQ.modeName('ml'), 'studio']] : []);
  return `<div class="hmenu"><div class="hbrand">${HLOGO}<div><h1>${APP_NAME}</h1><p>${STR('home.tagline')}</p></div></div>
 ${typeof APK !== 'undefined' && APK.st === 'new' ? `<button type="button" class="hbig sec" onclick="hGo('set')">${hIc('quick')}<span>${STR('home.button.app_update_ready')} <small>${E(APK.info.versionName)}</small></span></button>` : ''}
 ${bankDown() && typeof bankFailCard === 'function' ? bankFailCard('fqbankfail') : ((typeof BB !== 'undefined' && BB && !BB.snap && (BB.busy || BB.retrying) && typeof bankStatusHTML === 'function') ? bankStatusHTML('fsynch') : '')}
 ${l ? `<button type="button" class="hbig hero"${sh} onclick="hGo('cont')">${hIc('cont')}<span>${STR('home.button.continue_game')} <small>${E(hShort(S.names[0]))} <b>${S.score[0]}</b> - <b>${S.score[1]}</b> ${E(hShort(S.names[1]))}</small></span></button><button type="button" class="hbig sec"${sh} onclick="hGo('new')">${hIc('new')}<span>${STR('home.button.new_game')}</span></button>` : `<button type="button" class="hbig"${sh} onclick="hGo('new')">${hIc('new')}<span>${STR('home.button.new_game')}</span></button>`}
 ${hLastCard()}<div class="hgrid">${T.map((x) => `<button type="button" class="htile" onclick="hGo('${x[0]}')">${hIc(x[2])}<span>${x[1]}</span></button>`).join('')}</div></div>`;
}
function hLastCard() {
  const g = HIST[0];
  if (!g)
    return `<div class="hlast"><b>${STR('home.last_game.tip_title')}</b><p>${STR('home.last_game.tip')}</p></div>`;
  return `<div class="hlast"><b>${STR('home.last_game.title')}</b><div class="hlr"><span class="c0">${E(g.n[0])} <em>${g.s[0]}</em></span><span class="hv">${STR('home.last_game.vs')}</span><span class="c1">${E(g.n[1])} <em>${g.s[1]}</em></span></div><p>${g.w < 0 ? STR('home.last_game.draw') : STR('home.last_game.won', {team: E(g.n[g.w])})}</p></div>`;
}
function hDate(t) {
  try {
    return (
      new Date(t).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) +
      ' · ' +
      new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })
    );
  } catch (e) {
    return '';
  }
}
function hHist() {
  if (!HIST.length)
    return `<p class="hnote">${STR('home.history.empty_note')}</p>`;
  const tot = {};
  HIST.forEach((g) =>
    g.pl.forEach((p) => {
      const k = p.n;
      tot[k] = tot[k] || { p: 0, ok: 0, g: 0 };
      tot[k].p += p.p;
      tot[k].ok += p.ok;
      tot[k].g++;
    }),
  );
  const best = Object.entries(tot).sort((a, b) => b[1].p - a[1].p)[0];
  const w = [0, 0];
  HIST.forEach((g) => {
    if (g.w >= 0) w[g.w]++;
  });
  return (
    `<div class="hstats"><div><b>${HIST.length}</b><span>${STR('home.stats.games_played')}</span></div><div><b>${best ? E(best[0]) : '-'}</b><span>${STR('home.stats.top_player', {points: best ? best[1].p : 0})}</span></div><div><b>${w[0]} / ${w[1]}</b><span>${STR('home.stats.wins')}</span></div></div>` +
    HIST.map(
      (g) =>
        `<details class="hgame"><summary><span class="hd">${hDate(g.t)}</span><span class="hr"><b class="c0">${E(g.n[0])} ${g.s[0]}</b> : <b class="c1">${g.s[1]} ${E(g.n[1])}</b></span><span class="hw">${g.w < 0 ? STR('home.last_game.draw') : STR('home.last_game.won', {team: E(g.n[g.w])})}</span></summary><div class="hpl">${[
          0, 1,
        ]
          .map(
            (t) =>
              `<div><h4 class="c${t}">${E(g.n[t])}</h4>${g.pl
                .filter((p) => p.t === t)
                .map(
                  (p) =>
                    `<div class="hrow"><span>${E(p.n)}</span><span>${p.ok}/${p.tot}</span><b>${p.p}</b></div>`,
                )
                .join('')}</div>`,
          )
          .join('')}</div></details>`,
    ).join('') +
    `<div class="hbtns"><button type="button" onclick="hClear()">${STR('home.history.clear_button')}</button></div>`
  );
}
function hClear() {
  ask(STR('home.history.clear_question'), STR('home.history.clear_yes'), () => {
    const bak = JSON.stringify(HIST);
    HIST = [];
    hSave();
    hShow(HP === 'set' ? 'set' : 'hist');
    utoast(STR('home.history.cleared_toast'), () => {
      HIST = JSON.parse(bak);
      hSave();
      if (document.getElementById('home')) hShow(HP);
    });
  });
}
function hHow() {
  return `<div class="hdoc"><h3>${STR('home.how.title')}</h3><ul><li>${STR('home.how.rule.teams')}</li><li>${STR('home.how.rule.pick')}</li><li>${STR('home.how.rule.timer')}</li><li>${STR('home.how.rule.wrong')}</li></ul><h3>${STR('home.how.tools_title')}</h3><ul><li><b>${STR('home.how.tool.choices_label')}</b> ${STR('home.how.tool.choices')}</li><li><b>${STR('home.how.tool.hint_label')}</b> ${STR('home.how.tool.hint')}</li><li><b>${STR('home.how.tool.swap_label')}</b> ${STR('home.how.tool.swap')}</li></ul><h3>${STR('home.how.quick_title')}</h3><ul><li>${STR('home.how.quick.duel')}</li><li>${STR('home.how.quick.bonus')}</li></ul><h3>${STR('home.how.tips_title')}</h3><ul><li>${STR('home.how.tip.tablet')}</li><li>${STR('home.how.tip.undo')}</li></ul></div>`;
}
function hRows(d) {
  setRows(NR() + d);
  hShow('set');
}
function hTog(k) {
  if (k === 'light') {
    CFG.light = !CFG.light;
    saveCfg();
    applyTheme();
  } else if (k === 'mute') {
    CFG.mute = !CFG.mute;
    saveCfg();
    if (!CFG.mute) beep(880, 0.15, 'triangle');
  } else if (k === 'mrw') {
    CFG.mrw = CFG.mrw === false;
    saveCfg();
  } else if (k === 'chal') {
    S.chal = !S.chal;
    save();
  }
  hShow('set');
}
function hSeen() {
  ask(STR('home.seen.clear_question'), STR('home.seen.clear_yes'), () => {
    const bak = JSON.stringify(SEEN);
    SEEN = {};
    try {
      localStorage.removeItem(SEENK);
    } catch (e) { diag('15-home.js:175', e); }
    utoast(STR('home.seen.cleared_toast'), () => {
      SEEN = JSON.parse(bak);
      try {
        localStorage.setItem(SEENK, bak);
      } catch (e) { diag('15-home.js:180', e); }
    });
  });
}
function hAbout() {
  return `<div class="hdoc c"><div class="habout">${HLOGO}</div><h3>${APP_NAME}</h3><p id="verLine" role="button" tabindex="0" onclick="diagTap()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();diagTap()}">${STR('home.about.version_line', {version: VER})}</p><p>${STR('home.about.intro')}</p><p><button type="button" class="hcredb" onclick="hShow('credits')">${STR('home.about.credits_button')}</button></p><p>${STR('home.about.one_line')}</p></div>`;
}
// CRED_PHOTOS (the photo credits) lives in 15a-home-content.js.
function hCredits() {
  const L = CRED_PHOTOS.map(
    (r, i) =>
      `<li><span>${STR('home.credits.photo', {n: i + 1})}</span> <bdi dir="ltr">${E(r[0])}</bdi> · <bdi dir="ltr">${E(r[1])}</bdi><a href="${E(r[2])}" target="_blank" rel="noopener noreferrer" dir="ltr">Wikimedia Commons</a></li>`
  ).join('');
  return `<div class="hdoc"><h3>${STR('settings.about.credits')}</h3><p>${STR('home.credits.intro')}</p><ul class="hcred">${L}</ul><h3>${STR('home.credits.drawn_title')}</h3><p>${STR('home.credits.drawn_intro')}</p><h3>${STR('home.credits.licenses')}</h3><p dir="ltr" style="text-align:left">${E([...new Set(CRED_PHOTOS.map((r) => r[1]).concat(["CC BY 4.0"]))].sort().join(", "))} (creativecommons.org)</p></div>`;
}
function hNews() {
  const N = HOME_NEWS;
  return `<div class="hdoc">${N.map((n) => `<div class="hnews"><b>${n[0]}</b><p>${n[1]}</p></div>`).join('')}</div>`;
}
const HT = {
  hist: [STR('home.page.history'), hHist],
  how: [STR('home.page.how_to_play'), hHow],
  set: [STR('home.page.settings'), hSet],
  about: [STR('home.page.about'), hAbout],
  credits: [STR('home.page.credits'), hCredits],
  news: [STR('home.page.whats_new'), hNews],
};
function hShow(p) {
  HP = p;
  const h = document.getElementById('home');
  if (!h) return;
  const m = h.querySelector('.hside');
  if (!m) return;
  h.classList.toggle('sub', p !== 'main');
  h.classList.toggle('setx', p === 'set');
  const keep = p === 'set' && m.querySelector('.sxbody') ? m.querySelector('.sxbody').scrollTop : 0;
  const keepN = p === 'set' && m.querySelector('.sxnav') ? m.scrollTop : 0;
  if (p === 'set') {
    m.innerHTML = sxPage();
    const b = m.querySelector('.sxbody');
    if (b) b.scrollTop = keep;
    m.scrollTop = keepN;
    return;
  }
  m.innerHTML =
    p === 'main'
      ? hHome()
      : `<div class="hpage"><div class="hphead"><button type="button" class="hback" onclick="hShow('main')">${STR('home.button.back')}</button><h2>${HT[p][0]}</h2></div><div class="hpbody">${HT[p][1]()}</div></div>`;
  m.scrollTop = 0;
}
// 1098: the new-game body lives on its own so the kept tap can start the SAME game the button starts, without going
// through the confirm dialog. hGo('new') asks first when a game is live; a tap the player already made while the bank
// was on its way is not a question to ask again - it is the answer.
function hNewGame() {
  delete S.used;
  delete S.score;
  delete S.cur;
  S.log = [];
  S.fmt = 'board';
  S.view = 'setup';
  W.step = 'mode';
  W.anim = true;
  save();
  render();
}
// 1099: A KEPT TAP IS A PROMISE TO A PLAYER WHO HAS NOT MOVED. The tap is kept with the place the player was standing
// when they made it - the flow counter, the view, and whether home was still up - and the landing path compares against
// that before it deals. Without this a tap kept at home could be honoured while the player was already three screens
// deeper, and the deal's own hNewGame() reset the step under them (measured: step 'topics' at 816ms, tap kept, bank
// landed 4702ms, hNewGame reset the step to 'mode' at 4703ms). The flag carries the position, not just the intent.
function keepDeal(a) {
  let nav = 0,
    view = null;
  try {
    nav = typeof W !== 'undefined' && W ? W.nav || 0 : 0;
    view = typeof S !== 'undefined' && S ? S.view : null;
  } catch (e) { diag('15-home.js:keep-deal', e); }
  window.__fqWaitDeal = { a: a, nav: nav, view: view };
}
function hGo(a) {
  // 1098: one kept tap, never a queue. Any other action the player takes while the bank is on its way drops the kept
  // tap, so a tap that was followed by a change of mind cannot deal a board later out of nowhere.
  if (a !== 'new' && window.__fqWaitDeal) window.__fqWaitDeal = null;
  if (a === 'new') {
    // 1098: THE BOARD MAY NOT LOOK READY WHEN THE BANK IS NOT HERE YET. The bank is a file now, so there is a moment at
    // boot when the app is up and the questions are still on their way. A player who taps through that moment gets the
    // honest loading line and the tap is kept: the deal starts by itself when the file lands, instead of opening an
    // empty board. Only when there is no bank AND nothing in flight does the tap ask for one.
    // 1098: BB is declared in a later script than this one, so a tap that lands in the first moments of the page finds
    // it undefined and used to fall straight through to a board with no bank behind it. No bank means no bank, whether
    // the object is missing or empty.
    if (typeof BB === 'undefined' || !BB || !BB.snap) {
      // 1114: A FAILED LOAD IS NOT A LOAD IN FLIGHT. Everything below this used to keep the player on home with a
      // "loading" toast and a kept tap - right for a bank that is on its way, and a dead end for one that was refused:
      // home never closed, the setup flow was drawn behind it, and the retry card the player needed sat in a step they
      // could not reach. Measured on 1113 at 390x844 and 1280x800: the card was present, visible, and underneath home.
      // 1114: A RETRY IN FLIGHT IS STILL A BANK ON ITS WAY. 1105 decided the card must say what happened on the FIRST
      // failure rather than after the retries (a window with no bank and no failure let a game start on an empty board),
      // so stuck is true while a retry is pending as well - and the tap then has to read the retry, not the failure:
      // keeping it is what the player gets on a slow link, and the arrival resumes it. Measured on t500 with the stuck
      // branch first: the tap walked into the flow instead of waiting, and the kept-tap promise broke.
      if (typeof BB !== 'undefined' && BB && (BB.busy || BB.retrying)) {
        // 1114: AND THE TAP STILL ASKS. A scheduled boot retry carries the same budget as the first attempt, so on a link
        // that is merely slow it can time out again and again while the player waits - measured on t500 (a 2 s bank
        // behind a 1.2 s budget): the boot gave up three times, the tap kept its deal, and nothing ever arrived. The sync
        // has the longer second budget, so the tap asks for the bank itself, exactly as it does when nothing is in
        // flight. The arrival still resumes the kept tap once, whichever request lands it.
        toast(STR('sync.status.loading'));
        try { bankSync(false); } catch (e) { diag('15-home.js:retrying-tap', e); }
        keepDeal(a);
        return;
      }
      if (typeof BB !== 'undefined' && BB && bankDown()) {
        // 1114: the failure is already in front of them on home; the tap must still take them somewhere with a retry,
        // and never into nothing. It lands on the topics step, where the same card renders.
        toast(STR('sync.toast.failed'));
        closeHome();
        hNewGame();
        try { W.step = 'topics'; render(); } catch (e) { diag('15-home.js:stuck-tap', e); }
        return;
      }
      toast(STR('sync.status.loading'));
      try { bankSync(false); } catch (e) { diag('15-home.js:no-bank', e); }
      keepDeal(a);
      return;
    }
    closeHome();
    const go = () => hNewGame();
    if (hLive())
      ask(STR('home.confirm.new_game_question'), STR('home.confirm.new_game_yes'), go);
    else go();
  } else if (a === 'cont') {
    closeHome();
    // The continue button is the quiz's, never the studio's: the mode resumes through its own tile.
    S.fmt = 'board';
    resume();
  } else if (a === 'quick') {
    closeHome();
    miniOpen();
  } else if (a === 'ml') {
    // The studio mode is a mode, not a home sub-screen: the shell paints whatever S.fmt points at, so the
    // door sets the mode and starts it. Its own start() shows the picker, or the waiting paper when the bank
    // has never arrived on this device.
    const m = FQ.modes.get('ml');
    if (!m) return;
    closeHome();
    S.fmt = 'ml';
    m.start();
    save();
    render();
  } else {
    if (a === 'set') SXC = null;
    hShow(a);
  }
}
function closeHome() {
  const h = document.getElementById('home');
  if (h) h.remove();
  // 1116: AND THE SCREEN LEFT BEHIND TAKES OVER THE FAILURE. While home is open the flow leaves its own card out (see
  // 18-flow.js), so closing home with no acceptable bank must re-render the flow, or the player lands on a screen with no
  // card and no retry - the class of defect this lane has already shipped once.
  try {
    if (typeof bankDown === 'function' && bankDown() && typeof render === 'function' && typeof S !== 'undefined' && S && S.view === 'setup') render();
  } catch (e) { diag('15-home.js:closeHome', e); }
}
function openHome() {
  if (DISPLAY || PRE !== null || document.getElementById('home')) return;
  try {
    closeModal();
  } catch (e) { diag('15-home.js:284', e); }
  const h = document.createElement('div');
  h.id = 'home';
  h.className = 'home';
  h.innerHTML = `<div class="hside"></div><div class="hsc">${FQ.hScene()}</div>`;
  document.body.appendChild(h);
  if (typeof roomApply === 'function') roomApply(h);
  hShow('main');
  // 1116: AND THE FLOW BEHIND IT GIVES UP ITS FAILURE CARD. While home is open home owns the one failure surface (see
  // 18-flow.js), but the flow may have drawn its own card a moment earlier - measured: with home opened over the topics
  // step the DOM carried two [data-fq-retry], one of them reachable by anything that queries instead of pointing. A
  // re-render is what makes the rule hold whichever order the two screens arrive in.
  try {
    if (typeof bankDown === 'function' && bankDown() && typeof render === 'function' && typeof S !== 'undefined' && S && S.view === 'setup') render();
  } catch (e) { diag('15-home.js:openHome', e); }
}
(() => {
  const o = render;
  render = function () {
    o.apply(this, arguments);
    FQ.modes.tick();
  };
})();
// History must match the final result: undo from the result screen removes the entry (it is written again when the game ends again),
// and a tie-break win updates it.
function histSync() {
  try {
    if (!S.hsv) return;
    if (S.view !== 'over') {
      HIST.shift();
      hSave();
      S.hsv = 0;
      save();
    } else if (HIST[0]) {
      HIST[0].s = S.score.slice();
      HIST[0].w = S.score[0] === S.score[1] ? -1 : S.score[0] > S.score[1] ? 0 : 1;
      hSave();
    }
  } catch (e) { diag('15-home.js:321', e); }
}
(() => {
  const u = undo,
    t = tieWin;
  undo = function () {
    const r = u.apply(this, arguments);
    histSync();
    return r;
  };
  tieWin = function () {
    const r = t.apply(this, arguments);
    histSync();
    return r;
  };
})();
(() => {
  const o = start;
  start = function () {
    S.hsv = 0;
    closeHome();
    return o.apply(this, arguments);
  };
})();
(() => {
  const o = exportFinal;
  exportFinal = function () {
    if (!document.getElementById('exr')) {
      const d = document.createElement('div');
      d.id = 'exr';
      document.body.appendChild(d);
    }
    return o.apply(this, arguments);
  };
})();
