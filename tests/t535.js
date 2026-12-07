// t535 the update path from the release before this one to this one, over a real service worker: the previous
// build is installed and playing, the files on the server are replaced with this build, and the page must come up
// on this build with the saved game intact. This is the test that proves the three files in the zip agree well
// enough for a browser to move, which is what the download link depends on.
// Both builds are made from this tree's dist (tests/mksite.js), so the test runs on a machine that has the tree
// and nothing else. FQ_DEFECT=versionmismatch moves only version.json, which must make the update fail.
const { launch } = require('./cdp.js');
const ms = require('./mksite.js');
const fs = require('fs'), path = require('path');
const SRC = process.argv[2].endsWith('index.html') ? path.dirname(process.argv[2]) : process.argv[2];
const DIR = '/tmp/w/t535site', PORT = 8803;
const N = ms.readBuild(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'));
const DEF = process.env.FQ_DEFECT || '';
let fails = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };
(async () => {
  ms.make(DIR, SRC, { build: N - 1, ver: '9.56' });     // the release before this one
  const s = await ms.serve(DIR, PORT);
  const b = await launch(1280, 800, s.url);
  const J = b.ev;
  const nav = async () => { await b.send('Page.navigate', { url: s.url }); await ms.wait(2200); };
  await ms.wait(1500); await nav();
  ok('the release before this one is running (build ' + (N - 1) + ')', (await J('APP_BUILD')) === N - 1);
  ok('it has a worker', (await J("(async()=>{const r=await navigator.serviceWorker.getRegistrations();return r.length})()")) > 0);
  await J("localStorage.setItem('fqmarker','keep-me');S.names=['فريق أ','فريق ب'];save();0");

  // the files on the server are replaced with this build
  if (DEF === 'versionmismatch') {
    // the files in the zip disagree: version.json says the new build, index.html is still the old one
    ms.make(DIR, SRC, { build: N - 1, ver: '9.56' });
    fs.writeFileSync(path.join(DIR, 'version.json'), JSON.stringify({ version: '9.58', build: N, minVersion: 0, file: 'index.html' }));
  } else ms.make(DIR, SRC, { build: N, ver: '9.58' });
  const got = await ms.waitFor(async () => { await nav(); return (await J('APP_BUILD')) === N; }, 30000, 100);
  ok('after the files change the page comes up on this build (' + N + ')', got === true);
  const marker = await J("(()=>{try{return localStorage.getItem('fqmarker')||''}catch(e){return ''}})()");
  ok('the saved marker survives the update', marker === 'keep-me');
  const names = await J("(()=>{try{return (S.names||[]).join(' / ')}catch(e){return ''}})()");
  ok('the team names survive the update (' + names + ')', names.indexOf('فريق أ') === 0);
  ok('the new page is controlled by the worker', (await J("!!(navigator.serviceWorker&&navigator.serviceWorker.controller)")) === true);
  b.close(); await s.close();
  console.log(fails ? 'FAILED ' + fails : 'UPDATE PATH ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t535 crashed: ' + ((e && e.message) || e)); process.exit(1); });
