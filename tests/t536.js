// t536 offline after one online load, which is the whole promise of the home-screen icon: serve this build over
// http, let the worker install, close the server, reload, and the app must still come up.
// FQ_DEFECT=sw-nocache plants a worker that never serves the saved page, which must make the offline load fail.
const { launch } = require('./cdp.js');
const ms = require('./mksite.js');
const fs = require('fs'), path = require('path');
const SRC = process.argv[2].endsWith('index.html') ? path.dirname(process.argv[2]) : process.argv[2];
const DIR = '/tmp/w/t536site', PORT = 8804;
const N = ms.readBuild(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'));
const DEF = process.env.FQ_DEFECT || '';
let fails = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };
(async () => {
  ms.make(DIR, SRC, { build: N, defect: DEF === 'sw-nocache' ? 'sw-nocache' : '' });
  const s = await ms.serve(DIR, PORT);
  const b = await launch(1000, 800, s.url);
  const J = b.ev;
  const nav = async () => { await b.send('Page.navigate', { url: s.url }); await ms.wait(2200); };
  await ms.wait(1500); await nav();
  const cached = await ms.waitFor(async () => { const c = await ms.cachesOf(J); return c[ms.cacheName(N, ms.readBankV(fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8')))] === N; }, 20000, 100);
  ok('one online load saves the page in the worker cache', cached === true);
  await s.close();                                   // the network is gone: no server, no route
  await nav();
  const bld = await J("(()=>{try{return String(APP_BUILD)}catch(e){return 'none'}})()");
  ok('with the server closed the app still comes up (build ' + bld + ')', bld === String(N));
  const real = await J("(()=>{try{return typeof sample==='function'&&typeof S==='object'}catch(e){return false}})()");
  ok('and it is the real app, not an error page', real === true);
  const names = await J("(()=>{try{S.names=['فريق أ','فريق ب'];return S.names.length}catch(e){return -1}})()");
  ok('the saved names are still there to play with', names === 2);
  b.close();
  console.log(fails ? 'FAILED ' + fails : 'OFFLINE ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t536 crashed: ' + ((e && e.message) || e)); process.exit(1); });
