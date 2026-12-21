// DISPLAY SYNC AND TOOLBAR
// Wake lock, second-screen sync, toolbar

let __wl = null;
async function wake() {
  if (CFG.wk === false) return;
  try {
    if ('wakeLock' in navigator && !__wl) {
      __wl = await navigator.wakeLock.request('screen');
      __wl.addEventListener('release', () => {
        __wl = null;
      });
    }
  } catch (e) {
    __wl = null;
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') wake();
});
['pointerdown', 'keydown'].forEach((ev) =>
  document.addEventListener(ev, () => wake(), { passive: true }),
);

let DW = null,
  __mid = 0;
const __seen = new Set();
const CH = 'BroadcastChannel' in window ? new BroadcastChannel('fq-display') : null;
function pub(m) {
  if (DISPLAY) return;
  m.id = Date.now() + '.' + ++__mid + Math.random();
  try {
    if (DW && !DW.closed) DW.postMessage(m, '*');
  } catch (e) { diag('09-display-sync-and-toolbar.js:34', e); }
  try {
    CH && CH.postMessage(m);
  } catch (e) { diag('09-display-sync-and-toolbar.js:37', e); }
}
function pubState() {
  try {
    const st = (q) =>
      q
        ? Object.assign({}, q, { a: '', ex: '', alt: q.alt ? Object.assign({}, q.alt, { a: '', ex: '' }) : q.alt })
        : q;
    const bank = S.bank.map((t) => t.map((c) => c.map(st)));
    // Once the organizer shows the answer, the TV gets that one question's answer (and note) back.
    if (S.view === 'q' && S.cur && S.cur.ans && !S.cur.chal && S.bank[S.cur.team] && S.bank[S.cur.team][S.cur.cat])
      bank[S.cur.team][S.cur.cat][S.cur.d] = S.bank[S.cur.team][S.cur.cat][S.cur.d];
    // Only the keys the shell and the current mode declare go to the TV. A new key in S is never sent by default,
    // and mode state (S.g) and the session (S.ses, reserved) only through the mode's publicState.
    const out = {};
    FQ.modes.keys().forEach((k) => {
      if (S[k] !== undefined) out[k] = S[k];
    });
    out.bank = bank;
    out.hist = [];
    const ps = FQ.modes.publicState();
    if (ps) out.g = ps;
    pub({ type: 'state', S: out, theme: CFG.theme });
  } catch (e) { diag('09-display-sync-and-toolbar.js:50', e); }
}
function openDisplay() {
  try {
    DW = window.open(location.href.split('#')[0] + '#display', 'fq_display');
    setTimeout(() => {
      pubState();
      pub({ type: 't', left: tmr.left, run: tmr.run });
    }, 1200);
  } catch (e) { diag('09-display-sync-and-toolbar.js:59', e); }
}
function showRev(a) {
  if (!a) return;
  const d = document.createElement('div');
  d.className = 'revb';
  d.textContent = STR('display.answer_prefix') + a;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 5500);
}
function onMsg(m) {
  try {
    if (!m || typeof m !== 'object' || !m.type) return;
    if (!DISPLAY) {
      if (m.type === 'ready') {
        pubState();
        pub({ type: 't', left: tmr.left, run: tmr.run });
      }
      return;
    }
    if (m.id) {
      if (__seen.has(m.id)) return;
      __seen.add(m.id);
      if (__seen.size > 400) __seen.clear();
    }
    if (m.type === 'state') {
      S = m.S;
      if (m.theme) {
        CFG.theme = m.theme;
        applyTheme();
      }
      render();
    } else if (m.type === 't') {
      tmr.left = m.left;
      tmr.run = m.run;
      paintTimer();
    } else if (m.type === 'fx') {
      fx(m.ok, m.p, m.msg, m.tm);
      if (m.ok !== undefined && !m.msg) showRev(m.ans);
    }
  } catch (e) { diag('09-display-sync-and-toolbar.js:99', e); }
}
window.addEventListener('message', (e) => onMsg(e.data));
if (CH) CH.onmessage = (e) => onMsg(e.data);
if (DISPLAY) {
  document.addEventListener('DOMContentLoaded', () => {
    const o = window.parent !== window ? window.parent : window.opener;
    try {
      o && o.postMessage({ type: 'ready' }, '*');
    } catch (e) { diag('09-display-sync-and-toolbar.js:108', e); }
    try {
      CH && CH.postMessage({ type: 'ready' });
    } catch (e) { diag('09-display-sync-and-toolbar.js:111', e); }
  });
}
let TBOPEN = false;
function toggleTb(e) {
  if (e) e.stopPropagation();
  TBOPEN = !TBOPEN;
  document.querySelectorAll('.tb').forEach((x) => x.classList.toggle('open', TBOPEN));
}
document.addEventListener('click', (e) => {
  if (TBOPEN && !(e.target.closest && e.target.closest('.tbp'))) {
    TBOPEN = false;
    document.querySelectorAll('.tb').forEach((x) => x.classList.remove('open'));
  }
});
function rulesUI() {
  modal(
    `<h3>${STR('rules.title')}</h3><div style="text-align:right;line-height:1.9;font-size:clamp(15px,2.2vw,20px)">${STR('rules.body').split('\n').join('<br>')}</div><div class="btns"><button class="ok" onclick="closeModal()">${STR('settings.button.ok')}</button></div>`,
  );
}
function toolbar() {
  return `<div class="tb fq-toastbar ${TBOPEN ? 'open' : ''}"><div class="tbm fq-toastbar-row${islandLive() ? ' flash' : ''}"><button onclick="undo()" ${S.hist.length ? '' : 'disabled'}>${ico('undo')} ${STR('toolbar.undo')}</button><button class="tbt fq-toastbar-text" onclick="toggleTb(event)"><span class="idot"></span><span id="ist" role="status" aria-live="polite">${islandLive() || STR('mini.header.menu')}</span></button></div><div class="tbp"><button onclick="adjUI()">${STR('toolbar.score_adjust')}</button><button onclick="miniOpen()">${STR('toolbar.quick_games')}</button><button onclick="closeModal();openHome()">${STR('toolbar.home')}</button><button onclick="soundUI()">${CFG.mute ? SVG.mut : SVG.snd}${CFG.mute ? STR('toolbar.muted') : STR('settings.sound.title')}</button><button onclick="fs()">${ico('full')} ${STR('settings.fullscreen.title')}</button><button onclick="keysUI()">${ico('kbd')} ${STR('toolbar.shortcuts')}</button><button onclick="rulesUI()">${STR('toolbar.rules')}</button><div class="ver">${APP_NAME} · ${STR('settings.status.version_label')}${VER}</div><div class="tsz"><button onclick="tsz(-1)">A−</button><span>${STR('settings.font.title')}</span><button onclick="tsz(1)">A+</button></div><button onclick="breakUI()">${ico('pause')} ${STR('timer.break')}</button><button onclick="cycleTheme()">${STR('toolbar.themes')}</button><button onclick="openDisplay()">${STR('settings.tv.title')}</button><button onclick="toHome()">${ico('home')} ${STR('toolbar.setup')}</button></div></div>${storageOk ? '' : '<div class="err" style="text-align:center">' + STR('toolbar.storage_warning') + '</div>'}`;
}
function streak(t) {
  let n = 0;
  for (let i = S.log.length - 1; i >= 0; i--) {
    const e = S.log[i];
    if (e.t !== t) continue;
    if (e.ok) n++;
    else break;
  }
  return n;
}
function race() {
  const a = S.score[0],
    b = S.score[1],
    p = a + b > 0 ? Math.min(94, Math.max(6, Math.round((a / (a + b)) * 100))) : 50;
  return `<div class="race"><i class="r0" style="width:${p}%"></i><i class="r1"></i><span class="vs2" style="right:${p}%">VS</span></div>`;
}
