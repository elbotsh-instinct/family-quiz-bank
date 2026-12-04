// ===== 5.6 ONLINE BANK: online -> saved copy -> built-in
const BANK_URL =
  'https://raw.githubusercontent.com/elbotsh-instinct/family-quiz-bank/main/bank.json';
const bankOk = (j) =>
  !!(
    j &&
    Array.isArray(j.cats) &&
    j.cats.length &&
    j.cats.some((c) => ['easy', 'medium', 'hard'].some((t) => (c[t] || []).length))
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
function bankSync(manual) {
  if (BB.busy) return;
  BB.busy = true;
  BB.fail = false;
  bankStatusRender();
  let tm;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  if (ctl) tm = setTimeout(() => ctl.abort(), 9000);
  let p;
  try {
    p = fetch(BANK_URL, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
  } catch (e) {
    p = Promise.reject(e);
  }
  p.then((r) => {
    if (!r.ok) throw 0;
    return r.text();
  })
    .then((t) => {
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
      if (manual) toast('اتحدّثت الأسئلة');
    })
    .catch(() => {
      BB.fail = true;
      if (manual) toast('مفيش إنترنت. شغالين على النسخة المحفوظة');
    })
    .then(() => {
      clearTimeout(tm);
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
    if (diff <= 0) return 'الأسئلة اتحدّثت النهارده ' + t;
    if (diff === 1) return 'الأسئلة اتحدّثت إمبارح ' + t;
    return 'الأسئلة اتحدّثت ' + d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  } catch (e) {
    return 'الأسئلة اتحدّثت';
  }
}
function bankStatusHTML(id) {
  let cls = 'off',
    txt;
  const v = BB.snap && BB.snap.version ? ` (${E(BB.snap.version)})` : '';
  if (BB.busy) {
    cls = 'wait';
    txt = 'بيتحدّث...';
  } else if (!BB.snap) {
    txt = 'مفيش أسئلة محمّلة';
  } else if (BB.src === 'online') {
    cls = 'ok';
    txt = bankWhen();
  } else if (BB.src === 'manual') {
    txt = 'ملف اخترتوه بإيدكم';
  } else if (BB.src === 'cache') {
    txt = 'نسخة محفوظة على الجهاز (من غير نت)';
  } else {
    txt = 'الأسئلة المدمجة في اللعبة (من غير نت)';
  }
  return `<div class="fsync" id="${id}"><i class="sdot ${cls}"></i><span>${txt}</span><button type="button" class="fref" ${BB.busy ? 'disabled' : ''} onclick="bankSync(true)">تحديث</button></div>`;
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
