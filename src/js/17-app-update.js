// ===== 5.7 APP UPDATE: hosted web app, service worker, in-game update
const APP_BUILD=75;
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
  if (e) e.outerHTML = appStatusHTML();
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
