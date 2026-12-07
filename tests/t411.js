// t411 service worker updater against a CDN that keeps serving the old index.html: the worker retries instead of
// giving up, so the device still lands on the new build, and a release that says "update now" shows its banner.
// FQ_DEFECT=no-banner plants a page that ignores minVersion, which must make the banner step fail.
const { launch } = require('./cdp.js');
const ms = require('./mksite.js');
const fs = require('fs'), path = require('path');
const SRC = process.argv[2].endsWith('index.html') ? path.dirname(process.argv[2]) : process.argv[2];
// a port of its own per run: 8802 fixed meant a server left behind by a killed slice made the next run fail with
// EADDRINUSE, which reads as a broken updater instead of a busy port
const DIR = '/tmp/w/t411site', OLDD = '/tmp/w/t411old', PORT = 8802 + Math.floor(Math.random() * 400);
const N = ms.readBuild(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'));
const DEF = process.env.FQ_DEFECT || '';
const page = (o) => ms.make(DIR, SRC, Object.assign({}, o, { defect: DEF === 'no-banner' ? 'no-banner' : (o.defect || '') }));
let fails = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };
(async () => {
  ms.make(OLDD, SRC, { build: N });                 // the copy a CDN would still be serving
  page({ build: N });
  const s = await ms.serve(DIR, PORT);
  const b = await launch(1000, 800, s.url);
  const J = b.ev;
  const nav = async () => { await b.send('Page.navigate', { url: s.url }); await ms.wait(2200); };
  await ms.wait(1500); await nav();
  ok('start on build ' + N, (await J('APP_BUILD')) === N && (await J('!!(navigator.serviceWorker&&navigator.serviceWorker.controller)')) === true);

  // the new release is up, but the first two requests for index.html still get the old file, and the release
  // says this build must update (minVersion above it)
  page({ build: N + 1, ver: '9.58', minVersion: N + 2 });
  fs.copyFileSync(path.join(OLDD, 'index.html'), path.join(DIR, 'index-old.html'));
  s.setSkew(2);
  const got = await ms.waitFor(async () => { await nav(); return (await J('APP_BUILD')) === N + 1; }, 30000, 100);
  ok('skew: the worker retries past the stale file and the page lands on build ' + (N + 1), got === true);
  const c = await ms.cachesOf(J);
  ok('skew: the new build is what the cache holds (' + JSON.stringify(c) + ')', c[ms.cacheName(N + 1, ms.readBankV(fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8')))] === N + 1);
  // a newer release than the one running, which says this build must update: the banner has to appear, and the
  // game must not be interrupted by an update it did not ask for
  page({ build: N + 2, ver: '9.59', minVersion: N + 3 });
  await J("appCheck(true)"); await ms.wait(3000);   // the check the update panel's button runs
  const banner = await J("(()=>{const d=document.getElementById('fqmust');return d?d.innerText.trim():''})()");
  ok('a release whose minVersion is above this build shows the update banner (' + JSON.stringify(banner) + ')', !!banner && banner.length > 0);
  ok('and the running game is not reloaded under the player', (await J('APP_BUILD')) === N + 1);
  b.close(); await s.close();
  console.log(fails ? 'FAILED ' + fails : 'SW SKEW AND BANNER ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t411 crashed: ' + ((e && e.message) || e)); process.exit(1); });
