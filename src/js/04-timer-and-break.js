// TIMER AND BREAK
// Question timer and break screen

// ---------- timer
let tmr = { t: null, left: TIME, run: false, end: 0 };
function tStart() {
  tStop();
  tmr.left = tTot();
  tmr.end = Date.now() + tTot() * 1000;
  tmr.run = true;
  tmr.t = setInterval(tick, 250);
  keepLeft();
}
function tStop() {
  clearInterval(tmr.t);
  tmr.run = false;
}
// length of the running countdown: the steal timer (when set) during a challenge, else the question time
const tTot = () => (S.cur && S.cur.chal === 2 && CFG.st > 0 ? CFG.st : TIME);
const curLeft = () => (tmr.run ? Math.max(0, Math.ceil((tmr.end - Date.now()) / 1000)) : tmr.left);
function keepLeft() {
  if (S.cur) {
    S.cur.left = tmr.left;
    // saving every second wrote the whole game (with undo history) each time: save every 5 s, and when the page is hidden
    if (Date.now() - (window.__lastLeftSave || 0) >= 5000) {
      window.__lastLeftSave = Date.now();
      save();
    }
  }
}
window.addEventListener('pagehide', () => {
  try {
    save();
  } catch (e) { diag('04-timer-and-break.js:34', e); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden)
    try {
      save();
    } catch (e) { diag('04-timer-and-break.js:40', e); }
});
function tick() {
  const l = Math.max(0, Math.ceil((tmr.end - Date.now()) / 1000));
  if (l !== tmr.left) {
    tmr.left = l;
    if (l <= 5 && l > 0) beep(1150, 0.11, 'square', 0.55);
    else if (l <= 10 && l > 0) beep(800, 0.06, 'triangle', 0.35);
    if (l === 0) {
      beep(300, 0.9, 'sawtooth');
      buzz(300);
      tStop();
    }
    keepLeft();
    paintTimer();
  }
}
function tResume() {
  if (tmr.left > 0) {
    tmr.end = Date.now() + tmr.left * 1000;
    tmr.run = true;
    clearInterval(tmr.t);
    tmr.t = setInterval(tick, 250);
  }
}
function lfTime() {
  if (S.view !== 'q' || !S.cur) return;
  if (!tmr.run && tmr.left > 0) {
    tmr.left = tTot();
    keepLeft();
  } else tStart();
  paintTimer();
}
function tToggle() {
  if (S.view !== 'q' || SPL) return;
  if (tmr.run) {
    tmr.left = curLeft();
    tStop();
    keepLeft();
  } else tResume();
  paintTimer();
}
let BRK = false;
function breakUI() {
  if (SPL) return;
  if (S.view !== 'q') {
    toast(STR('timer.break_at_question'));
    return;
  }
  BRK = tmr.run;
  if (tmr.run) {
    tmr.left = curLeft();
    tStop();
    keepLeft();
  }
  pauseOv(true);
  paintTimer();
}
function pauseOv(on) {
  let o = document.getElementById('pz');
  if (!on) {
    if (o) o.remove();
    return;
  }
  if (o) return;
  o = document.createElement('div');
  o.id = 'pz';
  o.className = 'pz';
  o.innerHTML =
    '<div><div class="pi">'+ico('pause')+'</div><div class="pt">' + STR('timer.break') + '</div><div class="ph">' + STR('timer.paused_hint') + '</div></div>';
  o.addEventListener('pointerdown', () => {
    pauseOv(false);
    if (BRK && S.view === 'q' && !tmr.run) tResume();
    BRK = false;
    paintTimer();
  });
  document.body.appendChild(o);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && tmr.run) tick();
});
function paintTimer() {
  if (S.view !== 'q') pauseOv(false);
  if (!DISPLAY) pub({ type: 't', left: tmr.left, run: tmr.run });
  document.documentElement.classList.toggle(
    'urgent',
    S.view === 'q' && !!S.cur && tmr.run && tmr.left > 0 && tmr.left <= 10,
  );
  const t = document.getElementById('tm');
  if (!t) return;
  const w = document.getElementById('tw');
  // 10.0 (1037): at zero the face says what the zero means. A «0» there is a reading, and a reading that means "time is
  // up" is the same fault as a live-looking button: the control looks like it has a value when it is done.
  // The word is sized from the ring it sits in, not from the digits' type size: the ring is 46 px inside the question
  // card at 320x568 and up to 150 px on a wide screen, and one font size cannot fit both. The ring's width already
  // drives the digits through --rw; --nf is the factor, 0.4 for digits and 0.22 for the word, measured at both sizes.
  // 10.0 (1040): THE COMMENT NOW SAYS WHAT THE CODE DOES. It said 0.26 while the code shipped 0.22, and 0.26 was tried
  // on 21 Dec: at 0.26 the word renders 11.96 px and its ink box's furthest corner lands 17.9 px from the centre against
  // a 16.2 px inner radius - 1.7 px outside the circle the stroke draws, at 320x568 and 360x640 alike - so the word
  // touches the ring. t603 asserts the face lives inside the ring and it is right to. The correction went to the record,
  // not the pixels. The word is small because the RING is small (46 px at both phone sizes), not because the factor was
  // chosen badly: a larger word needs a larger ring or a different treatment, not a larger factor.
  t.textContent = tmr.left === 0 ? STR('board.time_zero') : String(tmr.left);
  if (tmr.left === 0) t.style.setProperty('--nf', '0.22');
  else t.style.removeProperty('--nf');
  if (w)
    w.className =
      'ring' + (tmr.left === 0 ? ' zero' : tmr.left <= 10 ? ' low' : tmr.left <= 20 ? ' mid' : '');
  const br = document.getElementById('bar');
  if (br) br.style.strokeDashoffset = String(339.3 * (1 - Math.min(1, Math.max(0, tmr.left / tTot()))));
  const z = document.getElementById('tz');
  if (z) z.style.display = tmr.left === 0 ? 'block' : 'none';
  const b = document.getElementById('tg');
  if (b) {
    b.innerHTML = tmr.run ? IPAU : IPLY;
    b.setAttribute('aria-label', tmr.run ? STR('timer.pause') : STR('timer.resume'));
    b.title = tmr.run ? STR('timer.pause') : STR('timer.resume');
  }
}
