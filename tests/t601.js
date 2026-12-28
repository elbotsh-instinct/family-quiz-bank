// t601: a bank-only publish must reach the page that is already open.
//
// The hole this closes, found on the served build 1024: a content publish moves the bank and leaves APP_BUILD alone.
// The service worker already handled it correctly - its cache is fq-app-<BUILD>-<BANKV>, so a bank-only publish
// changes the worker's own bytes, installs a new worker, drops the old cache, and the next navigation serves the new
// page. What did NOT happen is the page being told: the worker posted UPDATE_READY with the same build, and the page's
// handler returned early on `!(+d.build > APP_BUILD)`, so no toast, no bar, no offer to reload. A family that left the
// app open kept playing the old bank until somebody reloaded by hand - the original complaint, "a content publish that
// needs a cold start to land", in its real form.
//
// The rule now: the worker carries its BANKV in the message, and a bank newer than the bank the page embeds is an
// update exactly like a newer build - AU.st becomes 'new', the bar paints (queued behind a round, the rule t539
// asserts), and the bar names the bank it is announcing.
//
// What it proves, on one browser profile that is the phone: load a page whose embedded bank is v609, then swap what
// the server serves for the same build with bank v612, then load again. The page that comes back is still the v609
// page - the old worker answered the navigation - and it must now be announcing v612 rather than ignoring it.
// What it cannot prove: a real phone's timing, or that the player presses the bar; this asserts the announcement.
//
//   node t601.js <index.html>            the built page; its directory must hold sw.js, bank.json, version.json
//   FQ_PLANT=oldgate                     puts the old handler back in the page the player holds (`if (!buildUp)
//                                        return;`), and the announcement assertions fail
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const net = require('net');
const {launch} = require('./cdp.js');
process.env.KEEP_HOME = '1'; // the home screen is what a person sees first; this test never enters a game

const PLANT = process.env.FQ_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT', PLANT);
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const page = process.argv[2];
if (!page) { console.log('FAIL no page given: node t601.js <index.html>'); process.exit(1); }
// The page may be a built copy in a subdirectory (the gate runs tests against dist/index.html) while sw.js, bank.json
// and version.json sit at the tree root. Walk up from the page until the tree that holds them is found.
const dir = (() => {
  let d = path.dirname(path.resolve(page));
  for (let i = 0; i < 4; i++) {
    if (fs.existsSync(path.join(d, 'bank.json')) && fs.existsSync(path.join(d, 'version.json'))) return d;
    d = path.dirname(d);
  }
  return path.dirname(path.resolve(page));
})();
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');

// the version token the build writes first in the embedded bank, and the worker's BANKV
const bankVer = s => { const m = /"version"\s*:\s*"(v\d+)"/.exec(s); return m ? m[1] : null; };
const older = v => 'v' + Math.max(1, (+String(v).replace(/[^0-9]/g, '') || 2) - 1);

(async () => {
  const pageHTML = read('index.html');
  const swJS = read('sw.js');
  const bankJSON = read('bank.json');
  const versionJSON = read('version.json');
  const NEWBANK = bankVer(bankJSON);
  const OLDBANK = older(NEWBANK);
  if (!NEWBANK) { console.log('FAIL the bank in the tree has no version field'); process.exit(1); }

  // tree A: the same build, an older bank - what a device holds before the publish
  const aDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t601-a-'));
  // tree B: what the server serves after the publish
  const bDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t601-b-'));
  const writeTree = (d, html, sw, bank) => {
    fs.writeFileSync(path.join(d, 'index.html'), html);
    fs.writeFileSync(path.join(d, 'sw.js'), sw);
    fs.writeFileSync(path.join(d, 'bank.json'), bank);
    fs.writeFileSync(path.join(d, 'version.json'), versionJSON);
  };
  // the embedded bank in the page is minified; the file on disk is pretty-printed. Match both.
  const olderIn = (x) => x.replace(/"version"\s*:\s*"v\d+"/, '"version": "' + OLDBANK + '"');
  let aHTML = olderIn(pageHTML);
  const aBank = olderIn(bankJSON);
  const aSW = swJS.replace("BANKV='" + NEWBANK + "'", "BANKV='" + OLDBANK + "'");
  if (PLANT === 'oldgate') {
    // the page the player is holding, before this change: a bank-only signal is dropped
    const before = aHTML;
    aHTML = aHTML.replace('if (!buildUp && !bankUp) return;', 'if (!buildUp) return;');
    // 1111: THE PLANT MUST BREAK EVERY ROUTE THAT ANNOUNCES, OR IT PROVES NOTHING. The page has grown a second path since
    // this plant was written: it also fetches version.json on its own schedule (17-app-update.js chkFetch), so a page
    // whose worker message handler is neutered still learned of the newer bank and the plant stopped reddening - measured
    // on 3b985a1, where FQ_PLANT=oldgate passed all three announcement assertions. The fetch is now neutered too, with a
    // promise that never settles, so the announcement can only come from the worker message this test is about. With
    // both broken the page learns of the newer bank by no route at all: AU.st='busy', bank null, and the three
    // assertions fail as they should. That the worker message is the only path that fires without waiting for the page's
    // own check is the finding, and it is written here so a later reader does not have to rediscover it.
    aHTML = aHTML.replace('function chkFetch() {', 'function chkFetch() { return new Promise(()=>{});');
    // 10.3 (1068): the plant proves it landed through the same guard every other plant uses, and the assertion that used
    // to do this job by hand is kept, so the log says both what changed and that the change is the one the plant claims
    PG.assertPlanted(before, aHTML, 'oldgate');
    ok('the plant put the old handler back in the page', aHTML !== before && aHTML.indexOf('if (!buildUp) return;') > 0);
  }
  ok('tree A carries the older bank (' + OLDBANK + ') and the same build', bankVer(aBank) === OLDBANK && aSW.indexOf("BANKV='" + OLDBANK + "'") > 0);
  writeTree(aDir, aHTML, aSW, aBank);
  writeTree(bDir, pageHTML, swJS, bankJSON);

  // one server, its root swapped at the publish - the device never knows
  let root = aDir;
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const f = path.join(root, p === '/' ? '/index.html' : p);
    fs.readFile(f, (e, b) => {
      if (e) { res.writeHead(404); res.end('no'); return; }
      const t = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/json';
      res.writeHead(200, {'Content-Type': t, 'Cache-Control': 'no-cache'});
      res.end(b);
    });
  });
  const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  const URL0 = 'http://127.0.0.1:' + port + '/index.html';

  const b = await launch(360, 640, URL0, false);
  const ev = b.ev;
  const state = async () => JSON.parse(await ev(`(async()=>{
    const em=document.getElementById('bbemb');
    let mine=null; try{mine=JSON.parse(em.textContent).version}catch(e){}
    let keys=[]; try{keys=await caches.keys()}catch(e){}
    const bar=document.getElementById('fqupdb');
    return JSON.stringify({
      mine: mine,
      caches: keys,
      controlled: !!navigator.serviceWorker.controller,
      st: (typeof AU!=='undefined'&&AU.st)||null,
      latestBank: (typeof AU!=='undefined'&&AU.latest&&AU.latest.bank)||null,
      latestVersion: (typeof AU!=='undefined'&&AU.latest&&AU.latest.version)||null,
      bar: bar?{bank:bar.getAttribute('data-bank'), on:document.body.classList.contains('fq-updbar-on')}:null
    })
  })()`));

  // 1. the device loads the old page and the worker takes control
  let s = null;
  for (let i = 0; i < 30; i++) { s = await state(); if (s.controlled) break; await sleep(400); }
  ok('the page loads with the older bank embedded (' + s.mine + ')', s.mine === OLDBANK, JSON.stringify(s.caches));
  ok('a service worker controls the page', s.controlled === true);
  ok('the cache is keyed on build and bank (' + s.caches.filter(k => k.indexOf('fq-app-') === 0).join(',') + ')',
    s.caches.some(k => k.indexOf('fq-app-') === 0 && k.indexOf(OLDBANK) > 0));

  // 2. the publish: same build, bank ' + NEWBANK + ', nothing else. The device is not touched.
  root = bDir;
  await b.send('Page.navigate', {url: URL0});
  await sleep(1500);
  // the navigation is answered by the old worker, so this page is still the old bank; the new worker installs under it
  let noticed = null;
  for (let i = 0; i < 40; i++) {
    noticed = await state();
    if (noticed.st === 'new' || (noticed.bar && noticed.bar.bank)) break;
    await sleep(500);
  }
  ok('the page that was already open announces the newer bank (AU.st=' + noticed.st + ', bank=' + noticed.latestBank + ')',
    noticed.st === 'new' && noticed.latestBank === NEWBANK, JSON.stringify({st: noticed.st, bank: noticed.latestBank, version: noticed.latestVersion}));
  ok('the announcement names the bank, not just "update" (' + noticed.latestVersion + ')', noticed.latestVersion === NEWBANK);
  ok('the bar is painted and carries the bank it announces',
    !!noticed.bar && noticed.bar.bank === NEWBANK && noticed.bar.on === true, JSON.stringify(noticed.bar));

  // 3. and the mechanism underneath is unchanged: a navigation once the new worker is in control is the new page
  // 1110s: THIS USED TO POLL A PAGE THAT COULD NOT CHANGE. It navigated once and then re-read the same document every
  // 500 ms for ten seconds, waiting for an embedded bank that only changes on a NEW navigation - so a navigation
  // answered by the old worker (about one run in eight) could never recover, and the test reddened on a build that was
  // fine. The new worker calls skipWaiting() on install and clients.claim() on activate, so the honest assertion is:
  // give control a bounded number of navigations to arrive, and fail only if it never does. Each try is a real
  // navigation of the real page, which is what a player's next open does.
  // 1110s: ASK FOR THE UPDATE CHECK, THEN WAIT FOR CONTROL. A browser does not re-fetch a service worker on every
  // navigation - Chrome throttles the check - so a test that only navigates is waiting on the browser's own schedule,
  // which is why a run could sit at the previous bank with the new worker never installed (cache list
  // ["fq-img","fq-app-1111-v622"] after eight navigations, one run in four). registration.update() is the same check
  // the browser would do; then the new worker's cache appearing and no waiting worker left is the definition of "the
  // new worker is in control", and only then is a navigation the new page.
  await ev(`(async()=>{try{const r=await navigator.serviceWorker.getRegistration(); if(r) await r.update();}catch(e){} return 1})()`);
  let inControl = false, ctl = null;
  for (let i = 0; i < 40 && !inControl; i++) {
    ctl = JSON.parse(await ev(`(async()=>{const keys=await caches.keys(); const r=await navigator.serviceWorker.getRegistration();
      return JSON.stringify({newCache: keys.some(k=>k.indexOf('${NEWBANK}')>0), active: !!(r&&r.active), waiting: !!(r&&r.waiting), keys: keys})})()`));
    inControl = ctl.newCache && ctl.active && !ctl.waiting;
    if (!inControl) await sleep(500);
  }
  ok('the new worker installed and took control (cache ' + (ctl && ctl.newCache ? 'present' : 'missing') + ', waiting ' + (ctl && ctl.waiting) + ')', inControl, JSON.stringify(ctl && ctl.keys));
  let after = null, navs = 0;
  for (; navs < 8; navs++) {
    await b.send('Page.navigate', {url: URL0});
    await sleep(navs ? 900 : 2200);
    after = await state();
    if (after.mine === NEWBANK) { navs++; break; }
    await sleep(400);
  }
  ok('the next load serves the published page (' + after.mine + ', navigation ' + navs + ')', after.mine === NEWBANK, JSON.stringify(after.caches));

  await b.close();
  server.close();
  try { fs.rmSync(aDir, {recursive: true, force: true}); fs.rmSync(bDir, {recursive: true, force: true}); } catch (e) {}
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'BANK UPDATE SIGNAL FAILED ' + fails : 'BANK UPDATE SIGNAL ALL PASSED'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL t601 threw: ' + ((e && e.message) || e)); console.log('BANK UPDATE SIGNAL FAILED 1'); process.exit(1); });
