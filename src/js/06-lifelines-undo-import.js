// LIFELINES UNDO IMPORT
// Lifelines, change question, undo, import and export of saved games

const VER='10.06';
const noHintCat = (c) => !!c && (c.cat === WHO || !!c.ty);
// The item the team is looking at right now: the swapped-in alternate question when one was used.
const curItem = () => {
  const c = S.cur;
  if (!c) return null;
  const q0 = ((S.bank[c.team] || [])[c.cat] || [])[c.d];
  return c.alt && q0 && q0.alt ? q0.alt : q0 || null;
};
// A question with no hint text cannot sell one: the lifeline says so and spends nothing. 607 of the live
// bank's items carry no hint (every typed category, "who am I", and most of the rest), so this is the
// common case, not an edge case.
const hasHint = () => {
  const q = curItem();
  return !!q && !!String(q.hint || '').trim();
};
// 1024: a question with no options cannot sell the choices lifeline either, and this one was a live hole rather than a
// hypothetical: the tile was gated only on the lifeline count and on halved, so a row whose options list is empty let a
// player pay half the points and reveal nothing. The hint tile has been gated on its own text since 9.90; this is the
// same gate on the options, and it reads the question the player is actually looking at (curItem honours the alternate).
const hasChoices = () => {
  const q = curItem();
  return !!q && Array.isArray(q.ch) && q.ch.length > 0;
};
// 10.3 (1068): AND A ROW WHOSE OPTIONS ARE ALREADY ON THE CARD CANNOT SELL THEM. Two options or fewer are drawn with the
// question (19-board-and-turns.js, freeCh) because they are the question, not a prize - so the choices lifeline has
// nothing to sell there and its tile is not drawn. This is the code-level half of that rule: the tile is gone, and the
// purchase refuses too, so a saved game or a route added later cannot take half a card for nothing.
const chSellable = () => {
  const q = curItem();
  return !!q && Array.isArray(q.ch) && q.ch.length > 2;
};
const NOHINT_MSG = STR('life.no_hint');
function openSplash() {
  if (DISPLAY || document.getElementById('osp')) return;
  const o = document.createElement('div');
  o.id = 'osp';
  o.className = 'osp';
  o.innerHTML =
    '<div class="oc"><svg class="olg" viewBox="0 0 120 120" width="120" height="120"><defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1fb28a"/><stop offset="1" stop-color="#0b6b52"/></linearGradient><linearGradient id="og2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#e0a21b"/></linearGradient></defs><rect x="6" y="6" width="108" height="108" rx="30" fill="url(#og)" stroke="#ffe08a" stroke-width="3"/><path d="M92 22l3.5 8.500 8.500 3.500-8.500 3.500L92 46l-3.500-8.500L80 34l8.500-3.500z" fill="#fff6cf" opacity=".95"/><text x="56" y="92" text-anchor="middle" font-size="84" font-weight="900" fill="url(#og2)" font-family="CairoQ,Cairo,sans-serif">' + STR('life.skip_mark') + '</text></svg><div class="on">'+APP_NAME+'</div><div class="ov">' + STR('settings.status.version_label') +
    VER +
    '</div><div class="oh">' + STR('life.tap_to_skip') + '</div></div>';
  const kill = () => {
    o.classList.add('out');
    setTimeout(() => o.remove(), 350);
  };
  o.addEventListener('pointerdown', kill);
  document.body.appendChild(o);
  setTimeout(kill, 2000);
}
function askLf(k) {
  if (!inQ() || S.cur.chal) return;
  const c = S.cur,
    t = c.team;
  if (c.cat === WHO) return;
  const b = pts();
  let a, ttl, msg;
  if (k === 0) {
    if (!(S.lf[t].ch > 0 && !c.halved) || !chSellable()) return;
    // 10.0: THE TWO LIFELINES ARE PRICED ON THE SAME STARTING VALUE, IN EITHER ORDER. This used to be
    // half(base) - 5, so a player who took the hint first and then bought the choices went from +10 to 0:
    // the flat 5 came off an already-halved base. Pricing the choices on the base the hint has already
    // reduced keeps the order from eating the gain (10 with a hint is 2, not 0), and the floor of 1 means
    // buying both can never leave a right answer worth nothing.
    // 10.0 (1033): THE PREVIEW IS THE SAME EXPRESSION AS THE PAYOUT. cardValue lives in 05-turn-flow.js and pts() reads
    // it, so what this dialog promises and what the card is worth after the purchase cannot drift apart again - on a
    // 10-point card with a hint the old pair said 2 here and paid 0 there.
    a = cardValue(c, { halved: true });
    ttl = STR('life.use_choices_title');
    msg = STR('life.use_choices_msg');
  } else {
    if (!(S.lf[t].hint > 0 && !c.hint) || noHintCat(c)) return;
    if (!hasHint()) {
      toast(NOHINT_MSG);
      return;
    }
    a = cardValue(c, { hint: true });
    ttl = STR('life.use_hint_title');
    msg = STR('life.use_hint_msg');
  }
  modal(
    `<h3>${ttl}</h3><div style="text-align:right;line-height:1.9;font-size:clamp(16px,2.4vw,22px)">${msg}</div><div class="cfm"><span class="c1">${b}</span><span class="ca">←</span><span class="c2">${a}</span><small>${STR('life.point_word')}</small></div><div class="btns"><button class="ok" onclick="closeModal();${k === 0 ? 'useCh()' : 'useHint()'}">${STR('life.confirm_use')}</button><button class="sm" style="min-height:48px;padding:8px 24px;font-size:18px" onclick="closeModal()">${STR('settings.button.cancel')}</button></div>`,
  );
}
function useCh() {
  if (!inQ() || S.cur.chal) return;
  const c = S.cur,
    t = c.team;
  if (S.lf[t].ch > 0 && !c.halved && c.cat !== WHO && chSellable()) {
    snap();
    S.lf[t].ch--;
    c.halved = true;
    lfTime();
    save();
    render();
    toast(STR('life.toast.choices'));
    // 10.0 (1052): THE CHOICES GROW THE CARD UNDER AN OPEN HINT. The hint's reveal scrolls the card so the panel ends
    // above the pinned answer row, and buying the choices afterwards re-renders the card taller, which moves the panel
    // down by the height the choices row adds and leaves the clamp behind. Measured on the served 1051 at 320x568,
    // pressed through the UI: hint only, content 432, panel 338-406 against an answer top of 416 - whole; after the
    // choices, content 477, panel 383-426 against an answer top of 418 - 8 px under. On a taller row, 37 px and then
    // 81 px under, the panel entirely hidden. So the same fit runs here, from the same function the hint path calls,
    // because a second scroll formula in a second place is how this comes back the next time a control grows the card.
    if (typeof revealHint === 'function') revealHint();
    // 1130: and the strip that was just inserted is scrolled into view above the answer button, from the same
    // function the hint path calls, so a second scroll formula does not appear in a second place
    if (typeof revealChoices === 'function') revealChoices();
  }
}
function useHint() {
  if (!inQ() || S.cur.chal) return;
  const c = S.cur,
    t = c.team;
  if (S.lf[t].hint > 0 && !c.hint && !noHintCat(c)) {
    if (!hasHint()) {
      toast(NOHINT_MSG);
      return;
    }
    snap();
    S.lf[t].hint--;
    c.hint = true;
    // 9.95 build 1006: A HINT BOUGHT AFTER THE ANSWER IS UP MUST SHOW. Revealing the answer shuts the hint panel (hintShut) so
    // the two never fight for the same room, and nothing opened it again when the hint was bought afterwards: the lifeline
    // went 1 to 0, hint true, panel shut, nothing on screen (measured on 998 at 320x568 and 360x640). The same one-at-a-time
    // rule as hintToggle applies: the player's last action wins. The answer sheet closes, the panel opens, and the reveal
    // button brings the answer back.
    if (c.ans) {
      c.ans = false;
      delete c.rev;
    }
    delete c.hintShut;
    lfTime();
    save();
    render();
    toast(STR('life.toast.hint'));
    if (typeof revealHint === 'function') revealHint();
  }
}
const hasAlt = () => {
  const c = S.cur;
  return !!(c && !c.alt && S.bank[c.team][c.cat][c.d].alt);
};
const canChange = () => {
  const c = S.cur;
  if (!c || S.lf[c.team].chg < 1) return false;
  if (hasAlt()) return true;
  for (let d = 0; d < NR(); d++) if (d !== c.d && !S.used[c.team][c.cat][d]) return true;
  return false;
};
function change() {
  if (!inQ() || S.cur.chal || !canChange()) return;
  if (hasAlt()) {
    snap();
    const c = S.cur;
    S.lf[c.team].chg--;
    c.alt = true;
    c.halved = false;
    c.hint = false;
    c.stage = 0;
    c.ans = false;
    c.left = TIME;
    lfTime();
    save();
    render();
    toast(STR('life.toast.changed'));
    return;
  }
  S.cur.left = curLeft();
  tStop();
  S.changing = true;
  S.view = 'board';
  enter = false;
  save();
  render();
}
function cancelChange() {
  if (!S.changing) return;
  S.changing = false;
  S.view = 'q';
  tmr.left = S.cur.left ?? TIME;
  tResume();
  save();
  render();
}
function toggleAns() {
  // 9.85: a tap on «اظهر الإجابة» while the 3-2-1 is still counting was discarded without a word: inQ() is false
  // while the splash runs, so the press did nothing and the player had no way to know the answer was never going to
  // appear. The owner hit this on the second team's question and had to press غلط to get past it. The tap is
  // remembered and runs the moment the count clears, which is what the player asked for by pressing it.
  if (typeof SPL !== 'undefined' && SPL > 0) {
    window.__fqAnsQueued = 1;
    const runQueued = () => {
      if (typeof SPL !== 'undefined' && SPL > 0) {
        setTimeout(runQueued, 120);
        return;
      }
      if (window.__fqAnsQueued) {
        window.__fqAnsQueued = 0;
        toggleAns();
      }
    };
    setTimeout(runQueued, 120);
    return;
  }
  if (!inQ() || S.cur.chal) return;
  if (S.cur.ans) {
    S.cur.ans = false;
    save();
    render();
    return;
  }
  if (window.__beat) return;
  window.__beat = 1;
  // 10.3 (1068): the reveal's count is a cover too, so it takes the clock with it. The answer is set at the end of the
  // count, so beatRelease there finds ans already true and leaves the clock stopped - see beatHold in 05-turn-flow.js.
  if (typeof beatHold === 'function') beatHold();
  const d = document.createElement('div');
  d.className = 'beat';
  document.body.appendChild(d);
  let n = 3;
  const step = () => {
    if (n > 0) {
      d.innerHTML = '<b>' + n + '</b>';
      beep(420 + (3 - n) * 120, 0.12, 'sine', 0.7);
      n--;
      setTimeout(step, 420);
    } else {
      d.remove();
      window.__beat = 0;
      // 10.0 (1036): this is the SECOND count - the reveal's - and it clears the same lock as the 3-2-1. A card drawn
      // while it runs is drawn with a disabled action row, so the row is enabled here too; without this line the row
      // stayed dead after the reveal and nothing on screen could fix it.
      if (typeof lockCard === 'function') lockCard();
      if (inQ()) {
        S.cur.ans = true;
        S.cur.rev = 1;
        // 9.95: THE HINT'S JOB ENDS WHEN THE ANSWER IS ON THE SHEET. Nothing closed the panel when the answer was
        // revealed, so a player who had bought the hint kept it open over the answer - and at 320x568 with the answer
        // revealed the card has no room for it at all (28 px between the question and the sheet, 4 px below it), so
        // the panel had to cover something. The panel renders on c.hint && !c.hintShut, so setting the existing shut
        // flag is the whole change: the hint closes when the answer appears, and the chip still reopens it for a
        // player who wants to read it again (that is what hintShut is for).
        S.cur.hintShut = 1;
        save();
        render();
        // 1121: THE REVEALED ANSWER IS A ROW OF THE CARD NOW, NOT A FIXED SHEET OVER IT, so on a card that scrolls the
        // answer can land below the fold and a player who just tapped «اظهر الإجابة» would see nothing happen. The
        // reveal brings it into view the way the hint's reveal does; the player can scroll back up to the question.
        if (typeof ansReveal === 'function') ansReveal();
        beep(880, 0.18, 'triangle', 0.8);
        setTimeout(() => beep(1175, 0.3, 'triangle', 0.8), 150);
        burst(24);
      }
      if (typeof beatRelease === 'function') beatRelease();
    }
  };
  step();
}
function tieWin(t) {
  if (S.view !== 'over' || S.score[0] !== S.score[1]) return;
  if (!scoreAdd(t, 1, 'tiebreak')) return;
  S.tiebreak = t;
  save();
  render();
}
function undo() {
  if (S.view === 'setup' || SPL) return;
  const x = S.hist.pop();
  if (!x) {
    toast(STR('life.toast.nothing_to_undo'));
    return;
  }
  const o = JSON.parse(x);
  S.score = o.score;
  S.used = o.used;
  S.lf = o.lf;
  S.turn = o.turn;
  S.view = o.view;
  S.cur = o.cur;
  S.changing = o.changing;
  S.log = o.log;
  S.tiebreak = o.tb;
  tStop();
  if (S.view === 'q') {
    tmr.left = o.left;
  }
  enter = false;
  save();
  render();
  toast(STR('life.toast.undone'));
}
function adj(t, n) {
  if (!scoreAdd(t, n, 'adjust')) return;
  save();
  render();
  adjUI();
}
function toHome() {
  const g = () => {
    tStop();
    S.view = 'setup';
    save();
    render();
  };
  if (S.view === 'setup') return;
  ask(STR('life.confirm.back'), STR('life.button.back'), g);
}
function newAll() {
  ask(STR('life.confirm.wipe'), STR('settings.confirm.wipe_yes'), () => {
    S = fresh();
    tStop();
    save();
    render();
  });
}
function sample() {
  S.bank = normBank(SAMPLE.map((t) => t.map((c) => c.map(FQ.mkQ))));
  save();
  render();
}
function fs() {
  const d = document.documentElement;
  try {
    document.fullscreenElement
      ? document.exitFullscreen()
      : d.requestFullscreen && d.requestFullscreen();
  } catch (e) { diag('06-lifelines-undo-import.js:224', e); }
}
function exp() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ names: S.names, pl: S.pl, bank: S.bank })], {
      type: 'application/json',
    }),
  );
  a.download = 'quiz-questions.json';
  a.click();
}
// A bank the app can actually play: at least one row carrying question text. `normBank` indexes its input positionally
// as b[team][cat][row], so a file whose rows are in another shape - the online bank.json's {name,easy,medium,hard}
// rows are the ones a host is most likely to hand it, wrapped in the {names,pl,bank} envelope this importer asks for -
// normalises to a full grid of empty rows without complaint. Measured on the served page before this check: the card
// it dealt had no question on it, nothing was said, and a reload did not bring the questions back, because the
// imported bank is what gets saved. The refusal therefore has to land before anything is written, not after.
const impHasText = (b) =>
  !!b && b.some((team) => (team || []).some((col) => (col || []).some((q) => String((q && q.q) || '').trim())));
function imp(f) {
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result);
      if (!j || !j.bank || !Array.isArray(j.bank) || j.bank.length !== 2) throw 0;
      const nb = normBank(j.bank);
      if (!impHasText(nb)) throw 0;
      S.names = [0, 1].map((i) => String((j.names || [])[i] || S.names[i]));
      S.pl = [0, 1].map((t) => {
        const a = ((j.pl || [])[t] || []).slice(0, 12).map(String);
        return a.length ? a : S.pl[t];
      });
      S.bank = nb;
      save();
      render();
      toast(STR('life.toast.imported'));
    } catch (e) {
      toast(STR('life.toast.not_questions'));
    }
  };
  r.readAsText(f);
}
function setF(t, c, d, k, v, i) {
  const q = S.bank[t][c][d];
  if (k === 'ch' || k === 'it') {
    q[k] = v
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    if (k === 'it' && !q.ch.length) q.ch = tych(q);
  } else if (k === 'ty') {
    q.ty = tyOf(v);
    if (!q.ch.length) q.ch = tych(q);
  } else if (k === 'clue') q.clues[i] = v;
  else q[k] = v;
  save();
}
