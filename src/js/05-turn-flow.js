// TURN FLOW
// Scoring, picking a question, awarding points, challenge round

// ---------- game logic
const rem = (t) => {
  let n = 0;
  for (const c of ACT()) for (let d = 0; d < NR(); d++) if (!S.used[t][c][d]) n++;
  return n;
};
const done = (t) => TOT() - rem(t);
// ONE EXPRESSION FOR WHAT A RIGHT ANSWER IS WORTH, and both the price shown and the points paid come through it.
// 10.0 (1033): THE SECOND SOURCE OF TRUTH. The hint's -5 used to be taken off AFTER the choices halved the card, so a
// 10-point card with both lifelines read «صح +0» - and the preview the player was shown before buying the choices said
// 2, because that expression in askLf (06-lifelines-undo-edit.js) subtracted the 5 first and floored at 1. Two
// expressions for one price, disagreeing by the whole value of the card, is the same fault as four build numbers that
// do not agree. There is now one: the 5 comes off the base, then the halving, and neither step can take a right answer
// below 1. Order cannot matter because neither flag is applied by this function, only read.
const cardValue = (c, o) => {
  const hint = o && o.hint !== undefined ? o.hint : !!c.hint;
  const halved = o && o.halved !== undefined ? o.halved : !!c.halved;
  let v = BASE[c.d];
  if (hint) v = Math.max(1, v - 5);
  if (halved) v = Math.max(1, Math.floor(v / 2));
  return v;
};
const pts = () => {
  const c = S.cur;
  if (c.cat === WHO) return WP[c.d][c.stage];
  return cardValue(c, {});
};
const player = (t) => pn(t, done(t) % Math.max(1, S.pl[t].length));
let SPL = 0;
// THE ONE PLACE A SCORE CHANGES. The centre and every mode come through here (see 00c-extras.js rule 7),
// so a mode cannot invent its own scoring path. why is kept for diagnostics, not for the player.
const AWARDS = [];
function scoreAdd(t, n, why) {
  t = +t;
  n = Math.round(+n);
  if ((t !== 0 && t !== 1) || !isFinite(n) || n === 0) {
    // 10.0 (1033): THE MESSAGE NAMES THE VALUE AND THE FLAGS. A zero award is refused on purpose - it is the guard that
    // turned a pricing mistake into a visible contradiction instead of a silent nothing on the board - and the floor of
    // 1 in cardValue makes a card value of 0 unreachable, so this should never fire again. When it did, the line said
    // only "refused {t, n}" and the reader had to infer the card, so it now carries the difficulty, the flags and the
    // base the value came from.
    try {
      const c = typeof S !== 'undefined' && S ? S.cur : null;
      diag('05-turn-flow.js: scoreAdd refused', {
        t: t,
        n: n,
        card: c ? { d: c.d, cat: c.cat, hint: !!c.hint, halved: !!c.halved } : null,
        base: c && typeof BASE !== 'undefined' && BASE[c.d] !== undefined ? BASE[c.d] : null,
        why: String(why || ''),
      });
    } catch (e) {}
    return false;
  }
  snap();
  S.score[t] = Math.max(0, S.score[t] + n);
  AWARDS.push({ t: t, n: n, why: String(why || ''), at: Date.now() });
  if (AWARDS.length > 20) AWARDS.shift();
  // 9.85: the score number pulses when it grows. The class is added on the frame after the render the caller does,
  // and removed when the animation ends, so the number's box at rest is exactly what it was. Transform and opacity
  // only; with prefers-reduced-motion set the stylesheet does not apply the animation at all.
  try {
    requestAnimationFrame(() => {
      const el = document.getElementById('sc' + t);
      if (!el) return;
      el.classList.remove('scpop');
      void el.offsetWidth;
      el.classList.add('scpop');
      setTimeout(() => el.classList.remove('scpop'), 260);
    });
  } catch (e) {}
  return true;
}
const inQ = () => S.view === 'q' && S.cur && !S.changing && !SPL;
// The splash and the 3-2-1 count are the only stretch where the question is on screen but not yet playable. The
// overlay stops the mouse by itself; this lock stops the keyboard shortcuts and any other path into judging, so an
// answer pressed early is never recorded. t563 pins it. Tests that skip the count set __skipCount and never see it.
const countLocked = () => SPL > 0 || !!window.__beat; // SPL is the splash, __beat the count; the elements linger after they finish, so the state, not the DOM
// 10.3 (1068): A COUNT IS A COVER, AND A COVER MUST NOT COST THE CLOCK. The 3-2-1 at game start is a scrim tied to no
// question, and the reveal runs a second count of the same kind. A question open under either of them kept its timer
// running: measured on the served 1067 at 320x568, a cell tapped during the «3» dealt the first question through the
// scrim, the ring read 60 when it opened and 58 when the scrim cleared, and countLocked refused both verdict buttons
// for the whole of it - two seconds of sixty spent on a question that was covered and unanswerable. So a beat stops the
// clock when it starts and gives it back when it ends, and pick() refuses a cell tap while __beat is set. beatRelease
// deliberately does not restart a clock for a question whose answer is already up: the answer ends that question's
// scoring, and a clock restarted there is a clock nobody is racing.
function beatHold() {
  if (inQ()) tStop();
}
function beatRelease() {
  // Resumed, not restarted: tResume keeps tmr.left, so a question held under a cover gets back the seconds it had, not a
  // fresh sixty. At game start the left is already TIME, so the two paths agree there.
  if (inQ() && S.cur && !S.cur.ans && !tmr.run) tResume();
}
// 10.0 (1036): THE CARD'S OWN BUTTONS SAY WHEN THEY CANNOT BE PRESSED. The splash and the 3-2-1 count are the only
// stretch where a card is on screen but not yet playable, and the lock above silently ate every press inside it:
// measured on 1034 at 320x568, the award button was topmost, opacity 1, pointer-events auto and NOT disabled from about
// 0.47 s, the click was received and the press animation played, and nothing happened until about 2.87 s. The overlay
// was supposed to stop the mouse by itself, and it does not once it has faded while the lock is still up. A control
// that looks live and ignores a press reads as a broken game, so the action row is drawn disabled while the card is
// locked and enabled again the moment the lock clears - the state is on the control instead of hidden behind it.
// 10.0 (1036): ONE AUTHORITY, AND A NET UNDER IT. The authority is countLocked() - the disabled state is a pure read
// of it, at render and in lockCard(), so there is one thing to be right about rather than a second flag that can drift.
// Every place that clears the lock calls lockCard(): the splash's callback, the end of the 3-2-1 count, and the reveal
// count in 06. The net is for the day one of those is dropped - an exception in a callback, a new path added later: a
// locked row arms a one-shot that enables it after 6 s regardless, because the longest honest lock is the splash
// (1.02 s) plus the count (3.0 s). A stuck-but-enabled row costs a swallowed press, which is the old bug; a row stuck
// disabled costs the round, which is worse than the bug this fixes.
let LOCKT = 0;
const lockCard = () => {
  try {
    const on = countLocked();
    document.querySelectorAll('.btns.act button').forEach((b) => {
      b.disabled = on;
    });
    clearTimeout(LOCKT);
    LOCKT = 0;
    if (on)
      LOCKT = setTimeout(() => {
        LOCKT = 0;
        document.querySelectorAll('.btns.act button').forEach((b) => {
          b.disabled = false;
        });
      }, 6000);
  } catch (e) {}
};
const snap = () => {
  S.hist.push(
    JSON.stringify({
      score: S.score,
      used: S.used,
      lf: S.lf,
      turn: S.turn,
      view: S.view,
      cur: S.cur,
      changing: S.changing,
      log: S.log,
      left: curLeft(),
      tb: S.tiebreak,
    }),
  );
  if (S.hist.length > 40) S.hist.shift();
};
function doStart() {
  if (typeof picWarmBoard === 'function') picWarmBoard();
  S.score = [0, 0];
  S.used = [0, 1].map(() => CATS.map(() => Array(NRMAX).fill(false)));
  S.lf = [0, 1].map(() => ({ ch: 2, chg: 1, hint: 1 }));
  S.turn = 0;
  S.cur = null;
  S.changing = false;
  S.log = [];
  S.hist = [];
  S.w3 = 0;
  S.tiebreak = null;
  S.view = 'board';
  shown = [0, 0];
  enter = true;
  tStop();
  save();
  render();
  splash();
}
function start() {
  const miss = [];
  for (let t = 0; t < 2; t++)
    for (const c of ACT())
      for (let d = 0; d < NR(); d++) {
        const q = S.bank[t][c][d];
        if ((!q.q.trim() && !(c === WHO && q.clues.some((x) => x.trim()))) || !q.a.trim())
          miss.push(`${nm(t)} / ${CATS[c]} / ${dnl(d)}`);
      }
  const inprog =
    S.used && S.view === 'setup' && S.score && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT();
  const go = () => doStart();
  if (inprog)
    ask(STR('home.confirm.new_game_question'), STR('home.confirm.new_game_yes'), () =>
      miss.length
        ? ask(
            STR('turn.missing_prefix') +
              miss.length +
              STR('turn.missing_example') +
              miss.slice(0, 3).join('\u060C ') +
              STR('turn.still_start'),
            STR('turn.start_anyway'),
            go,
          )
        : go(),
    );
  else if (miss.length)
    ask(
      STR('turn.missing_many') + miss.length + STR('turn.example_open') + miss.slice(0, 3).join('\u060C ') + STR('turn.still_start'),
      STR('turn.start_anyway'),
      go,
    );
  else go();
}
function resume() {
  S.view = S.cur && !S.changing ? 'q' : 'board';
  if (rem(0) + rem(1) === 0) S.view = 'over';
  if (S.view === 'q') {
    tmr.left = S.cur.left ?? TIME;
    tStop();
  }
  enter = true;
  save();
  render();
}
// 10.3 (1068): A CELL TAP UNDER THE COUNT IS IGNORED, NOT TAKEN. The beat's scrim does not stop the finger -
// elementFromPoint at a tile's centre returns the tile itself while the «3» is up - so a tap inside the count dealt the
// first question underneath the cover, with the verdicts refused by countLocked and the ring already running. This is the
// tile's own entry point rather than a guard inside pick(): the thing being refused is the FINGER, and pick() is also the
// route a test harness and a resume take to deal a card with no finger involved. The count is 1.7 s and the board is the
// only thing on the screen a tap could have meant, so the tap is dropped rather than queued: the player is one tap away
// from the same tile the moment the count clears, and a question dealt by a remembered tap would open under a hand that
// had moved on.
function tileTap(c, d) {
  if (window.__beat) return;
  pick(c, d);
}
// 1127: THE PLAYTESTER CAN NAME A ROW. ?id=<question id> makes the card show that row, so a fix written for one row is
// measured on that row instead of on a proxy the tester had to force by shrinking the window. The row is written into
// the slot being dealt, which is the one place every later read of the question goes through (render, reveal, hint,
// undo), so nothing else has to know about it. It is absent-safe by construction: no parameter, or an id that is not in
// this bank, and pick() does exactly what it did before - there is no branch that can half-apply.
const FQ_NAMED = (function () {
  try {
    const v = (new URLSearchParams(location.search).get('id') || '').trim();
    return v || '';
  } catch (e) { return ''; }
})();
function fqNamedRow(id) {
  if (!id) return null;
  try {
    // S.bank is b[team][cat][row] - a flat row list per category, not a {easy,medium,hard} object. The tiered shape is
    // handled too, because the raw bank file is that shape and a caller may hand one in.
    for (const t of S.bank || []) {
      for (const cat of t || []) {
        if (!cat) continue;
        const lists = Array.isArray(cat) ? [cat] : ['easy', 'medium', 'hard'].map((l) => cat[l] || []);
        for (const list of lists) {
          for (const it of list) {
            if (it && it.id === id) return it;
          }
        }
      }
    }
  } catch (e) {}
  // 1128: THEN THE SERVED FILE, WHICH IS WHERE ALMOST THE WHOLE BANK LIVES. S.bank is the board's dealt sample - two
  // teams of 21 categories of 7 slots, and only the slots a game actually deals carry an id - so a lookup against it
  // alone returns null for nearly every row of the bank. The playtester measured exactly that: ?id=c17-0542 parsed, set
  // FQ_NAMED, found nothing, and the hook was absent-safe by construction, so the card showed an unrelated row and said
  // nothing. BB.snap is the file the app loaded, which is where the row is.
  try {
    const cats = (typeof BB !== 'undefined' && BB && BB.snap && BB.snap.cats) || null;
    if (cats) {
      for (const c of cats) {
        for (const lvl of ['easy', 'medium', 'hard']) {
          for (const it of c[lvl] || []) {
            if (it && it.id === id) return it;
          }
        }
      }
    }
  } catch (e) {}
  // AND SAY SO WHEN IT IS NOT THERE. A hook that silently deals something else is worse than no hook: the next
  // instrument measures a row it never asked for and reports a fix that was never on screen.
  try {
    console.warn('[fq] ?id=' + id + ' is not a row in this bank - the deal is unchanged');
  } catch (e) {}
  return null;
}
function pick(c, d) {
  // 1110s: THE GUARD IS THE FUNCTION'S OWN, NOT ITS CALLERS'. `S.used[S.turn][c][d]` threw "Cannot read properties of
  // undefined" when pick() was called while no game was started - S.used exists only after doStart(), and a restored
  // game is validated by loadState(). The real tap path could never reach it (tileTap only exists on the board, and the
  // view check returns before the array is read), but a test drive or a future caller could, and a function that
  // depends on caller ordering is a trap. The same early return, one condition earlier.
  if (!S || !S.used || !S.used[S.turn] || S.view !== 'board' || S.used[S.turn][c][d]) return;
  if (S.changing) {
    const o = S.cur;
    if (c !== o.cat || (c === o.cat && d === o.d)) return;
    S.lf[o.team].chg--;
    S.changing = false;
  }
  if (FQ_NAMED) {
    const named = fqNamedRow(FQ_NAMED);
    if (named) {
      const norm = typeof FQ !== 'undefined' && FQ.normQ ? FQ.normQ(named) : Object.assign({}, named);
      S.bank[S.turn][c][d] = Object.assign({}, norm, { alt: null });
    }
  }
  S.cur = {
    team: S.turn,
    cat: c,
    d,
    stage: 0,
    halved: false,
    hint: false,
    ans: false,
    who: player(S.turn),
    left: TIME,
  };
  beep(640, 0.06, 'triangle', 0.5);
  S.view = 'q';
  save();
  const sp =
    !window.__skipCount && !DISPLAY && !rmOn();
  if (sp) {
    tStop();
    tmr.left = TIME;
    render();
    const cu = S.cur;
    SPL = 1;
    lockCard();
    catSplash(c, d, () => {
      SPL = 0;
      // 10.3 (1068): the clock is started here only when nothing is covering the card. If a count is up, the question
      // waits with a full sixty and beatRelease starts it when the cover clears.
      if (S.view === 'q' && S.cur === cu) {
        if (!countLocked()) tStart();
        render();
      }
      lockCard();
    });
  } else {
    if (!countLocked()) tStart();
    render();
  }
}
function catSplash(c, d, cb) {
  try {
    const o = document.createElement('div');
    o.className = 'csp';
    o.style.setProperty('--h', hueOf(c));
    o.innerHTML =
      '<div class="ci">' +
      iconOf(c) +
      '</div><div class="cn">' +
      CATS[c] +
      '</div><div class="cd">' +
      dnl(d) +
      ' · ' +
      ptl(BASE[d]) +
      '</div>';
    document.body.appendChild(o);
    setTimeout(() => {
      o.classList.add('out');
      setTimeout(() => {
        o.remove();
        cb();
      }, 220);
    }, 800);
  } catch (e) {
    SPL = 0;
    cb();
  }
}
function finish(ok, p, x) {
  const c = S.cur;
  try {
    const q0 = S.bank[c.team][c.cat][c.d],
      qq = c.alt && q0.alt ? q0.alt : q0;
    window.__lastA = qq.a || '';
    seenMark(c.cat, qq, ok);
  } catch (e) { diag('05-turn-flow.js:178', e); }
  S.log.push({
    t: c.team,
    p: c.who,
    c: c.cat,
    d: c.d,
    ok: !!ok,
    pts: p || 0,
    x: x || null,
    s: Math.max(0, TIME - (tmr.left == null ? TIME : tmr.left)),
  });
  S.used[c.team][c.cat][c.d] = true;
  const o = 1 - c.team;
  S.turn = rem(o) > 0 ? o : c.team;
  S.cur = null;
  S.changing = false;
  tStop();
  {
    const m = Math.min(rem(0), rem(1));
    if (m === 3 && !S.w3) {
      S.w3 = 1;
      setTimeout(() => toast(STR('turn.last_three')), 1300);
    }
  }
  if (rem(0) + rem(1) === 0) S.view = 'over';
  else S.view = 'board';
  if (S.view === 'board') enter = false;
  save();
  render();
}
function award() {
  // 9.85: the pressed button pulses. The flag is read in postRender(), because award() and wrong() draw the
  // screen again and the button the player pressed is replaced by the new one.
  try { window.__fqPulse = 'ok'; } catch (e) {}

  if (countLocked() || !inQ() || S.cur.chal) return;
  const t = S.cur.team,
    p = pts();
  // 10.0 (1033): A PRESS ON THIS BUTTON ALWAYS MOVES THE CARD ON. scoreAdd refuses n === 0 on purpose - it is the guard
  // that made a pricing mistake visible instead of silent - but this line used to `return` on that refusal, and the
  // player was left on a card whose answer was already revealed: no score, no advance, no message, and «غلط» was the
  // only way off it (measured on 1032 at 320x568, three presses, +2.0/+2.5/+3.5 s). A correct answer worth nothing is
  // still a correct answer, so it books the question and says what it paid. A value that is not a number at all is the
  // one case that still refuses, and it refuses out loud.
  if (!isFinite(p) || p < 0) {
    try { toast(STR('board.zero_points_note')); } catch (e) {}
    return;
  }
  if (p === 0) { try { toast(STR('board.zero_points_note')); } catch (e) {} }
  scoreAdd(t, p, 'question');
  // the points badge disappears when the next screen renders, so its rectangle is taken now (see 07)
  __flyRect = flyFromQ();
  finish(true, p);
  fx(true, p, undefined, t);
  buzz(40);
}
function wrong() {
  // 9.85: the pressed button pulses. The flag is read in postRender(), because award() and wrong() draw the
  // screen again and the button the player pressed is replaced by the new one.
  try { window.__fqPulse = 'no'; } catch (e) {}

  if (countLocked() || !inQ() || S.cur.chal) return;
  const c = S.cur;
  snap();
  if (c.cat === WHO && c.stage < 2) {
    c.stage++;
    jingle(0);
    tStart();
    save();
    render();
    fx(false, 0, STR('turn.next_clue'));
  } else if (S.chal && !c.ans && pts() > 0) {
    c.cp = Math.max(1, Math.ceil(pts() / 2));
    c.chal = 1;
    tStop();
    c.left = tmr.left;
    jingle(0);
    save();
    render();
    fx(false, 0, STR('mini.answer.wrong'));
  } else {
    finish(false, 0);
    jingle(0);
    fx(false, 0);
  }
}
function startChal() {
  if (!inQ() || S.cur.chal !== 1) return;
  snap();
  S.cur.chal = 2;
  tStart();
  // the optional short steal timer (settings > قواعد اللعب) is applied inside tStart through tTot()
  save();
  render();
}
function skipChal() {
  if (!inQ() || S.cur.chal !== 1) return;
  snap();
  finish(false, 0);
  jingle(0);
  fx(false, 0);
}
function chalRight() {
  if (!inQ() || S.cur.chal !== 2) return;
  const c = S.cur,
    o = 1 - c.team,
    p = c.cp;
  // 10.0 (1040): THE CHALLENGE AWARD GOES THROUGH THE ONE WRITER. This used to be a direct addition into the other
  // team's score, which skipped scoreAdd's floor and its history snapshot - a second writer in a file whose zero floor
  // depends on there being one. (The line is described rather than quoted here on purpose: the t546 guard greps for the
  // direct-write pattern, and a comment that quotes it counts as a write.)
  // p is the card's value and is always positive, so nothing about the number changes; what changes is that the
  // challenger's score now pulses like every other award, and the undo history gets exactly one entry, because snap()
  // moved from this function into scoreAdd rather than being called twice.
  scoreAdd(o, p, 'challenge');
  __flyRect = flyFromQ();
  finish(false, 0, { t: o, pts: p });
  fx(true, p, undefined, o);
  buzz(40);
}
function chalWrong() {
  if (!inQ() || S.cur.chal !== 2) return;
  snap();
  finish(false, 0);
  jingle(0);
  fx(false, 0);
}
