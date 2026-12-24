// FEEDBACK AND MODALS
// Toasts, cheer lines, modals, settings dialogs, confetti

// ---------- UI helpers
let shown = [0, 0],
  enter = false,
  cfShown = false;
// 10.0 (1041): THE CONFIRMATION HAS TO SURVIVE A REDRAW, AND LAST LONG ENOUGH TO READ.
// islandMsg() wrote the words into #ist and started an 1800 ms timer that put the menu label back. But the toolbar is
// rebuilt from a template on every render, and that template hardcoded the menu label into #ist - so any redraw
// between the message and the player's eye erased it, and the 1800 ms timer then found a fresh element and reset it
// again. Measured on 1040: the import confirmation sat on the island for 1804 ms with no redraw, and the gate caught
// a redraw wiping it inside 700 ms of the import. The import path is the host's own path - he loads his own typed
// questions before a family night - so a confirmation he can miss is the first defect he would meet.
// The message now lives in state that the template asks for, so a redraw paints the same words back, and the hold is
// 3000 ms: Main's floor is 2.5 s after a successful import, or until the next action that changes the island, and the
// assertion reads at 2.5 s measured from the first sighting rather than from the call, so 3000 leaves it 500 ms of air.
const ISLAND_MS = 3000;
let ISLAND = {m: '', until: 0};
function islandLive() {
  return ISLAND.m && Date.now() < ISLAND.until ? ISLAND.m : '';
}
function islandMsg(m) {
  ISLAND = {m: m, until: Date.now() + ISLAND_MS};
  clearTimeout(window.__ist);
  const t = document.getElementById('ist');
  if (t) {
    t.textContent = m;
    t.parentNode.classList.add('flash');
  }
  window.__ist = setTimeout(() => {
    ISLAND = {m: '', until: 0};
    const u = document.getElementById('ist');
    if (u) {
      u.textContent = STR('mini.header.menu');
      u.parentNode.classList.remove('flash');
    }
  }, ISLAND_MS);
}
function toast(m) {
  // 9.81: one message, one place. The island in the toolbar sits above the card and is the copy a player reads; the
  // big .fx copy under it painted over the team names and the score (30 px of the 38 px name line at 360x640), so it
  // is now the fallback for screens that have no island, not a second copy of every message.
  if (document.getElementById('ist')) {
    islandMsg(m);
    return;
  }
  const d = document.createElement('div');
  d.className = 'fx';
  d.setAttribute('role', 'status');
  d.style.fontSize = 'clamp(26px,5vw,48px)';
  d.style.color = '#fde68a';
  d.style.top = '20%';
  d.textContent = m;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1100);
}
const CHG = [
    STR('cheer.good.1'),
    STR('cheer.good.2'),
    STR('cheer.good.3'),
    STR('cheer.good.4'),
    STR('cheer.good.5'),
    STR('cheer.good.6'),
    STR('cheer.good.7'),
  ],
  CHB = [STR('cheer.big.1'), STR('cheer.big.2'), STR('cheer.big.3')],
  CHW = [STR('cheer.bad.1'), STR('cheer.bad.2'), STR('cheer.bad.3'), STR('cheer.bad.4')];
let __ch = -1;
function cheerLine(ok, p) {
  const a = ok ? (p >= 20 ? CHB.concat(CHG) : CHG) : CHW;
  let i;
  do {
    i = Math.floor(Math.random() * a.length);
  } while (i === __ch && a.length > 1);
  __ch = i;
  return a[i];
}
/* The points animation has exactly one owner: fx, below. Do not "simplify" this by moving it back into a
   wrapper around award(): chalRight() also calls fx and never goes through award, so the challenge win
   would be the one path with no animation. The old two argument flyPts in 08 was shadowed by the three
   argument one in 18 and its call site silently did nothing for weeks; t512 watches the element on both
   paths so that cannot come back unnoticed. The source rectangle is grabbed before the next screen
   renders, because the points badge is gone by then. */
let __flyRect = null;
function flyFromQ() {
  try {
    const e = document.querySelector('.q .pts');
    return e ? e.getBoundingClientRect() : null;
  } catch (e) { diag('07-feedback-and-modals.js:57', e); return null; }
}
function fx(ok, p, msg, tm) {
  const LA = window.__lastA || '';
  if (!DISPLAY) {
    pub({ type: 'fx', ok, p, msg, tm, ans: msg ? '' : window.__lastA || '' });
    window.__lastA = '';
  }
  if (ok && p > 0) setTimeout(() => {
    try {
      const r = __flyRect || flyFromQ();
      __flyRect = null;
      if (r) flyPts('+' + p, r, tm);
    } catch (e) { diag('07-feedback-and-modals.js:61', e); }
  }, 50);
  if (!ok) buzz([60, 40, 60]);
  const d = document.createElement('div');
  d.className = 'fx ' + (ok ? 'good' : 'bad') + (ok && p >= 30 ? ' big' : '');
  d.innerHTML =
    (ok ? (p > 0 ? '+' + p : '0') : msg || STR('mini.answer.wrong')) +
    ((ok && p > 0) || (!ok && !msg) ? '<div class="cheer">' + cheerLine(ok, p) + '</div>' : '');
  document.body.appendChild(d);
  let life = 1200;
  if (!ok && !msg && LA) {
    const r = document.createElement('div');
    r.className = 'ansrev';
    const l = document.createElement('small');
    l.textContent = STR('feedback.correct_answer');
    const v = document.createElement('b');
    v.textContent = LA;
    r.append(l, v);
    d.appendChild(r);
    life = 2800;
    d.classList.add('long');
    for (let i = 0; i < 7; i++)
      setTimeout(() => beep(200 + i * 18, 0.05, 'triangle', 0.45), i * 85);
    setTimeout(() => beep(520, 0.3, 'triangle', 0.7), 700);
  }
  setTimeout(() => d.remove(), life);
  if (ok) {
    jingle(1);
    if (p > 0) burst(p >= 30 ? 90 : 36);
    if (p >= 30) {
      setTimeout(() => burst(60), 300);
      buzz([50, 30, 50, 30, 90]);
    }
  }
}
let MDPREV = null;
function closeModal() {
  const m = document.getElementById('md');
  if (m) m.remove();
  // give the focus back to what opened the dialog (keyboard and TV remote users)
  if (MDPREV && document.contains(MDPREV)) {
    try {
      MDPREV.focus({ preventScroll: true });
    } catch (e) { diag('07-feedback-and-modals.js:103', e); }
  }
  MDPREV = null;
}
function modal(h) {
  closeModal();
  const m = document.createElement('div');
  m.id = 'md';
  m.className = 'md';
  m.innerHTML = '<div class="bx">' + h + '</div>';
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-modal', 'true');
  const hd = m.querySelector('h3');
  if (hd) {
    hd.id = 'mdt';
    m.setAttribute('aria-labelledby', 'mdt');
  }
  m.addEventListener('keydown', (e) => {
    // keep Tab inside the dialog
    if (e.key !== 'Tab') return;
    const f = [...m.querySelectorAll('button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])')];
    if (!f.length) return;
    const a = document.activeElement,
      i = f.indexOf(a);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      f[f.length - 1].focus();
    } else if (!e.shiftKey && (i === -1 || i === f.length - 1)) {
      e.preventDefault();
      f[0].focus();
    }
  });
  m.addEventListener('pointerdown', (e) => {
    if (e.target === m) closeModal();
  });
  const prev = document.activeElement;
  document.body.appendChild(m);
  MDPREV = prev && prev !== document.body ? prev : MDPREV;
  // focus the dialog box itself, not a button: a habitual Enter must never confirm a destructive question
  const bx = m.querySelector('.bx');
  if (bx) {
    bx.setAttribute('tabindex', '-1');
    try {
      bx.focus({ preventScroll: true });
    } catch (e) { diag('07-feedback-and-modals.js:147', e); }
  }
}
function ask(msg, okl, cb) {
  window.__cb = cb;
  modal(
    `<h3>${E(msg)}</h3><div class="btns"><button class="ok" style="font-size:18px;padding:10px 26px" onclick="closeModal();window.__cb()">${E(okl || STR('settings.button.ok'))}</button><button onclick="closeModal()">${STR('settings.button.cancel')}</button></div>`,
  );
}
function adjUI() {
  modal(
    `<h3>${STR('feedback.score_edit_title')}</h3>` +
      [0, 1]
        .map(
          (t) =>
            `<div class="adj"><div class="n tn${t}">${bn(t)}</div><div class="v">${S.score[t]}</div><div class="k">${[-10, -5, -1, 1, 5, 10].map((n) => `<button onclick="adj(${t},${n})">${n > 0 ? '+' + n : n}</button>`).join('')}</div></div>`,
        )
        .join('') +
      `<div class="btns"><button onclick="closeModal()">${STR('settings.button.ok')}</button></div>`,
  );
}
function soundUI() {
  modal(
    `<h3>${STR('settings.sound.title')}</h3><div class="adj"><div class="n">${STR('settings.sound.volume')}</div><input type="range" min="0" max="100" value="${Math.round(CFG.vol * 100)}" oninput="CFG.vol=this.value/100;saveCfg()" onchange="beep(880,.2,'triangle')"><div class="k"><button onclick="toggleMute();soundUI()">${CFG.mute ? STR('sound.unmute') : STR('sound.mute')}</button></div></div><div class="btns"><button onclick="closeModal()">${STR('settings.button.ok')}</button></div>`,
  );
}
function applyTs() {
  document.documentElement.style.setProperty('--ts', CFG.ts || 1);
}
function tsz(k) {
  CFG.ts = Math.min(1.2, Math.max(0.9, Math.round(((CFG.ts || 1) + k * 0.1) * 10) / 10));
  saveCfg();
  applyTs();
}
applyTs();
function toggleMute() {
  CFG.mute = !CFG.mute;
  saveCfg();
  if (!CFG.mute) beep(880, 0.15, 'triangle');
  render();
}
function keysUI() {
  modal(
    `<h3>${STR('feedback.shortcuts_title')}</h3><div class="keys"><kbd>Enter</kbd><span>${STR('mini.answer.correct')}</span><kbd>Backspace / X</kbd><span>${STR('mini.answer.wrong')}</span><kbd>Space</kbd><span>${STR('feedback.key.pause')}</span><kbd>A</kbd><span>${STR('feedback.key.reveal')}</span><kbd>C</kbd><span>${STR('lf.choice')}</span><kbd>H</kbd><span>${STR('lf.hint')}</span><kbd>G</kbd><span>${STR('lf.change_question')}</span><kbd>Z</kbd><span>${STR('feedback.key.undo')}</span><kbd>M</kbd><span>${STR('feedback.key.mute')}</span><kbd>F</kbd><span>${STR('settings.fullscreen.title')}</span><kbd>Esc</kbd><span>${STR('feedback.key.escape')}</span></div><div class="btns"><button onclick="closeModal()">${STR('settings.button.ok')}</button></div>`,
  );
}
document.addEventListener('keydown', (e) => {
  if (DISPLAY) return;
  const tg = e.target && e.target.tagName;
  if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey)
    return;
  if (e.repeat) return; // holding a key must not judge twice
  const k = e.key;
  if (document.getElementById('md')) {
    if (k === 'Escape') closeModal();
    return;
  }
  if (S.view === 'setup') return;
  if (countLocked()) return; // no shortcut judges a question while the splash or the count is up
  const kk = k.length === 1 ? k.toLowerCase() : k;
  const m = {
    Enter: award,
    Backspace: wrong,
    x: wrong,
    '\u0621': 0,
    ' ': tToggle,
    a: toggleAns,
    c: useCh,
    h: useHint,
    g: change,
    z: undo,
    m: toggleMute,
    f: fs,
    Escape: cancelChange,
    '\u0634': toggleAns,
    '\u0624': 0,
  };
  const fn = m[kk];
  if (typeof fn === 'function') {
    e.preventDefault();
    if (e.repeat && kk !== 'z') return;
    fn();
  }
});
function confetti(n) {
  n = n || 60;
  const cs = ['#fbbf24', '#22d3ee', '#fb923c', '#a78bfa', '#34d399', '#f43f5e'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'cf';
    e.style.left = Math.random() * 100 + 'vw';
    e.style.background = cs[i % 6];
    e.style.animationDuration = 2.5 + Math.random() * 3 + 's';
    e.style.animationDelay = Math.random() * 1.5 + 's';
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 7500);
  }
}
function burst(n) {
  const cs = ['#fbbf24', '#22d3ee', '#fb923c', '#a78bfa', '#34d399'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'cf';
    e.style.left = 30 + Math.random() * 40 + 'vw';
    e.style.background = cs[i % 5];
    e.style.animationDuration = 1.2 + Math.random() * 1.4 + 's';
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 3000);
  }
}
function splash() {
  const d = document.createElement('div');
  d.className = 'splash';
  d.innerHTML = `<div class="sp"><div class="spt t0n">${bn(0)}</div><div class="vs">VS</div><div class="spt t1n">${bn(1)}</div></div>`;
  document.body.appendChild(d);
  beep(520, 0.15, 'triangle');
  setTimeout(() => beep(780, 0.3, 'triangle'), 180);
  setTimeout(() => d.remove(), 2300);
  if (!window.__skipCount) setTimeout(startCount, 2300);
}
function startCount() {
  if (window.__beat) return;
  window.__beat = 1;
  // 10.3 (1068): the cover takes the clock with it. See beatHold in 05-turn-flow.js.
  if (typeof beatHold === 'function') beatHold();
  const d = document.createElement('div');
  d.className = 'beat';
  document.body.appendChild(d);
  const seq = ['3', '2', '1', STR('feedback.countdown_go')];
  let i = 0;
  const st = () => {
    if (i >= seq.length) {
      d.remove();
      window.__beat = 0;
      // 10.0 (1036): the count is the other half of the lock, so the action row is enabled here too - the card may
      // have been drawn during the count and its buttons disabled by the lock at that moment.
      if (typeof lockCard === 'function') lockCard();
      // 10.3 (1068): and the question held under the count gets its clock now, at the full sixty.
      if (typeof beatRelease === 'function') beatRelease();
      return;
    }
    d.innerHTML =
      '<b' + (i === 3 ? ' style="font-size:clamp(70px,20vh,180px)"' : '') + '>' + seq[i] + '</b>';
    beep(i === 3 ? 880 : 440 + i * 90, 0.2, 'triangle');
    i++;
    setTimeout(st, i === 4 ? 600 : 800);
  };
  st();
}

// Shared action, registered by the file that owns modals, so any screen can put data-action="modal.close"
// on a button without knowing how the dialog is built.
FQ.act('modal.close', () => closeModal());
