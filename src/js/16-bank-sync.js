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
  try {
    const x = localStorage.getItem('fqebank');
    if (x) {
      const k = JSON.parse(x);
      if (bankOk(k)) {
        j = k;
        src = bankMeta().src === 'manual' ? 'manual' : 'cache';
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
})();
// The bank fetch has its own budget, longer than the update check: nothing on screen waits for it, so a
// slow link should end in a fresh bank rather than in no fresh bank. 30 s, then one retry with 60 s,
// because a 457 KB file on mobile data really does take 33 s and the first try cannot know that.
const BANK_TIMEOUT = 30000;
const BANK_RETRY = 60000;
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
      if (!bankOk(j)) throw 0;
      BB.snap = j;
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
    })
    .catch(() => {
      BB.fail = true;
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
function bankStatusHTML(id) {
  let cls = 'off',
    txt;
  const v = BB.snap && BB.snap.version ? ` (${E(BB.snap.version)})` : '';
  if (BB.busy) {
    cls = 'wait';
    txt = STR('sync.status.loading');
  } else if (!BB.snap) {
    txt = STR('sync.status.empty');
  } else if (BB.src === 'online') {
    cls = 'ok';
    txt = bankWhen();
  } else if (BB.src === 'manual') {
    txt = STR('sync.src.manual');
  } else if (BB.src === 'cache') {
    txt = STR('sync.src.cache');
  } else {
    txt = STR('sync.src.embedded');
  }
  return `<div class="fsync" id="${id}"><i class="sdot ${cls}"></i><span>${txt}</span><button type="button" class="fref" ${BB.busy ? 'disabled' : ''} onclick="bankSync(true)">${STR('sync.button.refresh')}</button></div>`;
}
function bankStatusRender(full) {
  ['fsync', 'fsync2'].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.outerHTML = bankStatusHTML(id);
  });
  if (full && S.view === 'setup' && W.step === 'topics' && !document.getElementById('home')) {
    try {
      render();
    } catch (e) { diag('16-bank-sync.js:135', e); }
  }
}
setTimeout(() => bankSync(false), 300);
