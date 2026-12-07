// t537 the update path with the caches named: after the move, the previous build's cache is gone, this build's
// cache holds the page and the bank, and the device is controlled by the new worker. A device that keeps every
// old cache fills its storage and one day cannot save the game at all.
// FQ_DEFECT=sw-keepcaches plants a worker that never deletes the old caches, which must make the cleanup step fail.
const { launch } = require('./cdp.js');
const ms = require('./mksite.js');
const fs = require('fs'), path = require('path');
const SRC = process.argv[2].endsWith('index.html') ? path.dirname(process.argv[2]) : process.argv[2];
const DIR = '/tmp/w/t537site', PORT = 8805;
const N = ms.readBuild(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'));
const B = ms.readBankV(fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8'));
const DEF = process.env.FQ_DEFECT || '';
let fails = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };
(async () => {
  ms.make(DIR, SRC, { build: N - 1, ver: '9.56', defect: DEF === 'sw-keepcaches' ? 'sw-keepcaches' : '' });
  const s = await ms.serve(DIR, PORT);
  const b = await launch(1000, 800, s.url);
  const J = b.ev;
  const nav = async () => { await b.send('Page.navigate', { url: s.url }); await ms.wait(2200); };
  await ms.wait(1500); await nav();
  const c0 = await ms.cachesOf(J);
  ok('the previous build has its own cache (' + JSON.stringify(c0) + ')', c0[ms.cacheName(N - 1, B)] === N - 1);

  ms.make(DIR, SRC, { build: N, ver: '9.58', defect: DEF === 'sw-keepcaches' ? 'sw-keepcaches' : '' });
  const got = await ms.waitFor(async () => { await nav(); return (await J('APP_BUILD')) === N; }, 30000, 100);
  ok('the page moves to this build (' + N + ')', got === true);
  const c1 = await ms.cachesOf(J);
  ok('this build has its own cache (' + JSON.stringify(c1) + ')', c1[ms.cacheName(N, B)] === N);
  ok('the previous build cache is deleted, not kept', c1[ms.cacheName(N - 1, B)] === undefined);
  // this cut carries the bank inside index.html, so the saved page is what an offline player reads
  const bank = await J("(async()=>{const c=await caches.open('" + ms.cacheName(N, B) + "');const r=await c.match(location.origin+'/index.html');if(!r)return false;const t=await r.text();return t.indexOf('id=\"bbemb\"')>=0})()");
  ok('the saved page in this build cache carries the bank, so an offline player can play', bank === true);
  ok('the new page is controlled by the worker', (await J("!!(navigator.serviceWorker&&navigator.serviceWorker.controller)")) === true);
  b.close(); await s.close();
  console.log(fails ? 'FAILED ' + fails : 'UPDATE CACHES ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t537 crashed: ' + ((e && e.message) || e)); process.exit(1); });
