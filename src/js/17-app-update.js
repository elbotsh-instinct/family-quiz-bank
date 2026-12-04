// ===== 5.7 APP UPDATE: hosted web app, service worker, in-game update
const APP_BUILD=913;
const APP_REPO_URL = 'https://elbotsh-instinct.github.io/family-quiz-bank/';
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
} catch (e) {}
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
  return `<div class="fsync" id="fupd"><i class="sdot ${cls}"></i><span>${txt}</span>${btn}</div>`;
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
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tm = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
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
      AU.at = Date.now();
      try {
        localStorage.setItem('fqeupdchk', AU.at);
      } catch (e) {}
      if (j && +j.build > APP_BUILD) {
        AU.st = 'new';
        AU.latest = j;
        if (!manual)
          try {
            toast('فيه إصدار جديد، افتح الإعدادات');
          } catch (e) {}
      } else AU.st = 'ok';
      appRender();
    })
    .catch(() => {
      clearTimeout(tm);
      AU.st = 'offline';
      appRender();
    });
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
    if (t.length < 200000 || t.indexOf('const APP_BUILD=') < 0) throw 0;
    if (window.caches) {
      const c = await caches.open('fq-app');
      await c.put(
        appBase() + 'index.html',
        new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      );
    }
    try {
      toast('اتحدّثت اللعبة');
    } catch (e) {}
    setTimeout(() => location.reload(), 600);
  } catch (e) {
    AU.st = 'offline';
    appRender();
    try {
      toast('التحديث ماتمش، جرّب تاني');
    } catch (x) {}
  }
}
if (AU.web && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('sw.js')
      .then(() => {
        AU.sw = true;
      })
      .catch(() => {});
    try {
      navigator.storage && navigator.storage.persist && navigator.storage.persist();
    } catch (e) {}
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
  } catch (e) {}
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
          } catch (e) {}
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
    } catch (e) {}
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
