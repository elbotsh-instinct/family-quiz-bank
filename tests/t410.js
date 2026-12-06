// t410 service worker updater, page update code dead: only the worker can move the device to a new build, a
// poisoned release (empty, truncated, wrong build) must never replace the working copy, and a plain reload must
// not re-download index.html. Everything is built from this tree's own dist (tests/mksite.js).
// FQ_DEFECT=lenient plants a worker that takes any index.html, which must make the poison steps fail.
const { launch } = require('./cdp.js');
const ms = require('./mksite.js');
const fs = require('fs'), path = require('path');
const SRC = process.argv[2].endsWith('index.html') ? path.dirname(process.argv[2]) : process.argv[2];  // check.sh hands the page, not the folder
const DIR = '/tmp/w/t410site', PORT = 8801;
const N = ms.readBuild(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'));
const B = ms.readBankV(fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8'));
const DEF = process.env.FQ_DEFECT || '';
let fails = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };
const sleep = ms.wait;
(async () => {
  ms.make(DIR, SRC, { build: N, defect: DEF === 'lenient' ? 'lenient' : 'pageupdate-dead' });
  const s = await ms.serve(DIR, PORT);
  const b = await launch(1000, 800, s.url);
  const J = b.ev;
  const bld = () => J('APP_BUILD');
  const nav = async () => { await b.send('Page.navigate', { url: s.url }); await sleep(2200); };
  await sleep(1500); await nav();
  ok('start on build ' + N + ', worker controls the page', (await bld()) === N && (await J('!!(navigator.serviceWorker&&navigator.serviceWorker.controller)')) === true);
  let c = await ms.cachesOf(J);
  ok('the cache for build ' + N + ' holds build ' + N + ' (' + Object.keys(c).join(',') + ')', c[ms.cacheName(N, B)] === N);

  // UNSTICK: the files behind the server move to N+1 and the page's own update code is dead
  ms.make(DIR, SRC, { build: N + 1, defect: DEF === 'lenient' ? 'lenient' : 'pageupdate-dead' });
  let got = await ms.waitFor(async () => { await nav(); return (await bld()) === N + 1; }, 26000, 100);
  const kU = await ms.cachesOf(J);
  ok('unstick: the worker alone moves the page to build ' + (N + 1) + ' and its cache', got === true && kU[ms.cacheName(N + 1, B)] === N + 1);

  // POISONING: a release whose index.html is empty or half-written must never be installed
  for (const [mode, bn] of [['empty', N + 2], ['truncated', N + 3]]) {
    ms.make(DIR, SRC, { build: bn, mode, defect: DEF === 'lenient' ? 'lenient' : 'pageupdate-dead' });
    await nav(); await nav(); await sleep(2500);
    const k = await ms.cachesOf(J);
    const bad = Object.keys(k).filter((x) => x.indexOf('fq-app-') === 0 && k[x] !== null && k[x] !== N + 1);
    ok('poison ' + mode + ': the good copy of build ' + (N + 1) + ' is still the only one (' + (bad.join(',') || 'no poisoned cache') + ')',
      k[ms.cacheName(N + 1, B)] === N + 1 && bad.length === 0);
  }
  // A whole page from another build is taken on the third try, on purpose: a stale page beats a dead app.
  // This is the shipped rule (sw.js getIndex), pinned here so a change to it has to be a decision, not a drift.
  ms.make(DIR, SRC, { build: N + 4, mode: 'wrongbuild', defect: DEF === 'lenient' ? 'lenient' : 'pageupdate-dead' });
  await nav(); await nav(); await sleep(3000);
  const kW = await ms.cachesOf(J);
  ok('wrongbuild: a whole page from another build is taken on the third try, by design (page ' + (await bld()) + ', cache ' + JSON.stringify(kW) + ')',
    (await bld()) === N + 3);
  // and after three bad releases it still runs offline
  await b.send('Network.enable');
  await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await nav();
  const offBuild = await bld();
  ok('after three bad releases an offline reload still runs a whole app (build ' + offBuild + ')', offBuild >= N + 1 && (await J("typeof sample")) === 'function');
  await b.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  // RECOVERY: a good release later still installs
  ms.make(DIR, SRC, { build: N + 5 });
  let got2 = await ms.waitFor(async () => { await nav(); return (await bld()) === N + 5; }, 26000, 100);
  ok('recovery: a good release after the bad ones installs (build ' + (N + 5) + ')', got2 === true);

  // NO WASTE: a plain reload is answered from the cache, not by downloading the page again
  s.clear(); await nav(); await nav();
  const hits = s.log.filter((l) => /^GET \/index\.html$/.test(l));
  ok('no waste: two reloads did not re-download index.html (' + (s.log.join(' ') || 'no requests') + ')', hits.length === 0);
  b.close(); await s.close();
  console.log(fails ? 'FAILED ' + fails : 'SW UPDATER ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch(async (e) => { console.log('FAIL t410 crashed: ' + ((e && e.message) || e)); process.exit(1); });
