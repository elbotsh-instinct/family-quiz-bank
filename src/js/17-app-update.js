// ===== 5.7 APP UPDATE: hosted web app, service worker, in-game update
const APP_BUILD=944;
const APP_REPO_URL = 'https://elbotsh-instinct.github.io/family-quiz-bank/';
const CHK_TIMEOUT = 25000; // ms; a real slow round trip measured 7.96s, so 9s was too tight
const AU = {
  st: 'idle',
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
  const v = 'الإصدار ' + E(VER);
  if (AU.st === 'busy') {
    cls = 'wait';
    txt = 'بيتشيك...';
  } else if (AU.st === 'applying') {
    cls = 'wait';
    txt = 'بيتحمّل الإصدار الجديد...';
  } else if (AU.st === 'new') {
    cls = 'wait';
    txt = 'فيه إصدار جديد (' + E(AU.latest.version) + ') · أنت على ' + E(VER);
    btn = '<button type="button" class="fref fgo" onclick="appApply()">حدّث اللعبة دلوقتي</button>';
  } else if (AU.st === 'ok') {
    cls = 'ok';
    txt = v + ' · آخر إصدار';
  } else if (AU.st === 'slow') {
    txt = v + ' · النت بطيء، ما قدرناش نتأكد من التحديث';
  } else if (AU.st === 'offline') {
    txt = v + ' · مفيش نت دلوقتي';
  } else {
    txt = v;
  }
  if (!AU.web)
    btn =
      '<button type="button" class="fref" onclick="window.open(APP_REPO_URL,\'_blank\')">افتح نسخة الإنترنت</button>';
  else if (AU.st !== 'new')
    btn =
      '<button type="button" class="fref" ' +
      (AU.st === 'busy' || AU.st === 'applying' ? 'disabled' : '') +
      ' onclick="appCheck(true)">شوف فيه تحديث؟</button>';
  const last = AU.at ? new Date(AU.at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '—';
  const info = `<small class="fbld" dir="rtl">البيلد <bdi>${APP_BUILD}</bdi> · آخر فحص ${last} · التحديث التلقائي: ${swState()}</small>`;
  return `<div class="fsync" id="fupd"><i class="sdot ${cls}"></i><span>${txt}${info}</span>${btn}</div>`;
}
function mustBanner() {
  if (document.getElementById('fqmust')) return;
  const d = document.createElement('div');
  d.id = 'fqmust';
  d.className = 'fqmust';
  d.setAttribute('role', 'status');
  d.innerHTML = '<span>فيه تحديث مهم للعبة</span><button type="button" class="fgo">حدّث دلوقتي</button><button type="button" aria-label="إخفاء">×</button>';
  const b = d.querySelectorAll('button');
  b[0].onclick = () => appApply();
  b[1].onclick = () => d.remove();
  document.body.appendChild(d);
}
function appRender() {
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
            toast(AU.must ? 'فيه تحديث مهم للعبة، افتح الإعدادات' : 'فيه إصدار جديد، افتح الإعدادات');
          } catch (e) { diag('17-app-update.js:110', e); }
        if (AU.must) mustBanner();
        swKick(first);
        swRetry();
      } else AU.st = 'ok';
      appRender();
    })
    .catch((e) => {
      // the attempt finished, so the time is known even when the answer is not
      chkStamp();
      AU.st = e && e.slow ? 'slow' : 'offline';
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
async function appApply() {
  if (AU.st !== 'new') return;
  AU.st = 'applying';
  appRender();
  try {
    const u = appBase() + (AU.latest.file || 'index.html');
    const r = await fetch(u + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw 0;
    const t = await r.clone().text();
    const bm = /const APP_BUILD=(\d+)/.exec(t);
    // the file must be whole, end with the closing tag, and carry the build that version.json announced
    if (t.length < 200000 || !bm || +bm[1] !== +AU.latest.build || t.lastIndexOf('</html>') < t.length - 40) throw 0;
    try {
      localStorage.setItem('fqeupdtry', AU.latest.build + ':' + Date.now());
    } catch (e) { diag('17-app-update.js:137', e); }
    if (window.caches) {
      const c = await caches.open('fq-app');
      await c.put(
        appBase() + 'index.html',
        new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      );
    }
    try {
      toast('اتحدّثت اللعبة');
    } catch (e) { diag('17-app-update.js:147', e); }
    setTimeout(() => location.reload(), 600);
  } catch (e) {
    AU.st = 'offline';
    appRender();
    try {
      toast('التحديث ماتمش، جرّب تاني');
    } catch (x) {}
  }
}
// The service worker is the main updater (its bytes change every build). The page only nudges it and shows a notice.
// Kick = ask the browser to look for a new sw.js. At most once a minute. Retry steps while a newer build is announced
// but not delivered yet: 15 s, 45 s, 120 s, 300 s, then only on return to the page or when the network comes back.
const SW_RETRY = [15, 45, 120, 300];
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
  if (!('serviceWorker' in navigator) || !AU.web) return 'مش متاحة';
  return navigator.serviceWorker.controller ? 'شغّالة' : 'لسه بتشتغل';
}
if (AU.web && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.type !== 'UPDATE_READY' || !(+d.build > APP_BUILD)) return;
    AU.ready = true;
    AU.latest = AU.latest && +AU.latest.build >= +d.build ? AU.latest : { version: 'بيلد ' + d.build, build: +d.build, file: 'index.html' };
    AU.st = 'new';
    try {
      toast('اللعبة نزّلت إصدار جديد. هيشتغل لما تفتحها تاني، أو حدّث من الإعدادات');
    } catch (x) {}
    appRender();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') swKick();
  });
  window.addEventListener('online', () => swKick());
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
setTimeout(() => {
  if (AU.web && navigator.onLine !== false && Date.now() - AU.at > 6 * 3600e3) appCheck(false);
}, 2500);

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
      'تحديث التطبيق متاح (' +
      E(APK.info.versionName) +
      ') · أنت على ' +
      E(cur) +
      '. أندرويد هيسألك مرة واحدة تدوس تثبيت.';
    btn = '<button type="button" class="fref fgo" onclick="apkInstall()">نزّل وثبّت</button>';
  } else if (APK.st === 'dl') {
    cls = 'wait';
    txt = 'بيتحمّل تحديث التطبيق... ' + APK.p + '%';
  } else if (APK.st === 'ready') {
    cls = 'wait';
    txt = 'دوس «تثبيت» في الشاشة اللي ظهرت. لو اختفت دوس الزرار تاني.';
    btn = '<button type="button" class="fref fgo" onclick="apkInstall()">افتح التثبيت</button>';
  } else if (APK.st === 'perm') {
    cls = 'wait';
    txt = 'فعّل «السماح بالتثبيت» للتطبيق ده من الصفحة اللي فتحت، وارجع دوس تاني.';
    btn = '<button type="button" class="fref fgo" onclick="apkInstall()">جرّب تاني</button>';
  } else if (APK.st === 'err') {
    txt = 'تحديث التطبيق ماتمش: ' + E(APK.msg);
    btn = '<button type="button" class="fref" onclick="apkCheck(true)">شوف فيه تحديث؟</button>';
  } else if (APK.st === 'ok') {
    cls = 'ok';
    txt = 'التطبيق ' + E(cur) + ' · آخر إصدار';
  } else {
    txt = 'التطبيق ' + E(cur);
    btn = '<button type="button" class="fref" onclick="apkCheck(true)">شوف فيه تحديث؟</button>';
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
            toast('فيه تحديث للتطبيق، افتح الإعدادات');
          } catch (e) { diag('17-app-update.js:284', e); }
      } else APK.st = 'ok';
      apkRender();
    })
    .catch(() => {
      if (manual) {
        APK.st = 'err';
        APK.msg = 'مفيش نت دلوقتي';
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
    APK.msg = 'التطبيق مش بيدعم التحديث ده';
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
    APK.msg = String(e.m || 'غلط');
  }
  apkRender();
};
setTimeout(() => {
  if (hasApk() && navigator.onLine !== false) apkCheck(false);
}, 4000);
