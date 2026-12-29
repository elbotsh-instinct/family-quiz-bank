// t1113: A BANK THAT IS NOT THIS PAGE'S BANK MUST NOT BE CACHED AND MUST NOT BE PLAYED.
//
// The hole, reproduced end to end before this test existed (evidence: swstale-evidence-dd4766d8.json, probe
// swstale-b764d76a.js, script repro-swstale-c5df5ba5.sh): a returning player is handed the page and worker at v625 with
// bank.json still at v624 - the previous deploy's bank, because GitHub Pages serves these files from an edge cache with
// max-age=600 that does not key on the query string. Measured in Chrome with the worker live: page bbemb v625, loaded
// bank v624 with 5,714 rows instead of 5,734, caches.keys() = ['fq-img','fq-app-1112-v625'], and the bank stored INSIDE
// fq-app-1112-v625 is v624. The worker reports itself as bank v625. The mismatch was accepted at both layers:
//
//   the worker: goodBank() only checked that the parsed bank has cats with a non-zero length, so any parseable bank
//               passed, including the one before this build's - and it was stored under the NEW cache name.
//   the page:   bankOk() is the same shape of check, and nothing compared the bank it loaded against the version its own
//               bbemb declares, so the app played the older bank as if it were current.
//
// What this test does, on one browser profile that is the phone: serve a tree whose page and worker are the build's own
// bank version while bank.json is the version before it, exactly what the edge hands a returning player. Then assert:
//   1. the setup is real - the page declares NEW and the server really is handing out OLD;
//   2. the worker does not store the OLD bank under this build's cache name (the cache check);
//   3. the page does not play the OLD bank (the page check);
//   4. the failure is visible - BB.fail is set and the topics step offers the retry control, rather than an app that
//      looks healthy while playing the wrong bank;
//   5. and when the server serves the right bank, the page plays it and it is cached - a correct bank is accepted
//      exactly as before, so the guards do not cost a working publish anything.
//
// What it cannot prove: the CDN's own ten-minute window, which is reproduced by serving the stale file rather than by
// waiting for an edge; and a real phone's update timing.
//
//   node t1113.js <index.html>            the built page; its directory must hold sw.js, bank.json, version.json
//   FQ_PLANT=oldcache                    puts the old goodBank() back in the worker served to the page, so the OLD bank
//                                        is cached again and assertion 2 fails (assertions 3-4 stay green)
//   FQ_PLANT=oldpage                     removes the page's guard, so the OLD bank is played again and assertions 3-4
//                                        fail (assertion 2 stays green)
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const net = require('net');
const {launch} = require('./cdp.js');
process.env.KEEP_HOME = '1';

const PLANT = process.env.FQ_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT', PLANT);
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const page = process.argv[2];
if (!page) { console.log('FAIL no page given: node t1113.js <index.html>'); process.exit(1); }
const dir = (() => {
  let d = path.dirname(path.resolve(page));
  for (let i = 0; i < 4; i++) {
    if (fs.existsSync(path.join(d, 'bank.json')) && fs.existsSync(path.join(d, 'version.json'))) return d;
    d = path.dirname(d);
  }
  return path.dirname(path.resolve(page));
})();
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');

const bankVer = s => { const m = /"version"\s*:\s*"(v\d+)"/.exec(s); return m ? m[1] : null; };
const older = v => 'v' + Math.max(1, (+String(v).replace(/[^0-9]/g, '') || 2) - 1);

// the page reads the bank, the cache, the worker's answer and the failure state in one go
const PROBE = `(async()=>{
  const rows = j => (j.cats||[]).reduce((n,c)=>n+((c.easy||[]).length+(c.medium||[]).length+(c.hard||[]).length),0);
  const keys = await caches.keys();
  const banks = [];
  for (const k of keys) {
    if (k.indexOf('fq-app-') !== 0) continue;
    try {
      const c = await caches.open(k);
      const m = await c.match('bank.json', {ignoreSearch: true});
      if (!m) { banks.push({cache: k, version: null, rows: 0, bytes: 0}); continue; }
      const t = await m.text();
      let v = null, r = 0;
      try { const j = JSON.parse(t); v = j.version; r = rows(j); } catch (e) {}
      banks.push({cache: k, version: v, rows: r, bytes: t.length});
    } catch (e) { banks.push({cache: k, error: String(e)}); }
  }
  const em = document.getElementById('bbemb');
  let mine = null; try { mine = JSON.parse(em.textContent).version; } catch (e) {}
  const snap = (typeof BB !== 'undefined' && BB && BB.snap) ? {version: BB.snap.version, rows: rows(BB.snap), src: BB.src} : null;
  return JSON.stringify({
    mine: mine,
    keys: keys,
    banks: banks,
    snap: snap,
    fail: (typeof BB !== 'undefined' && BB) ? !!BB.fail : null,
    controlled: !!navigator.serviceWorker.controller,
    retry: !!document.querySelector('[data-fq-retry]'),
    err: document.querySelector('.ferr') ? String(document.querySelector('.ferr').textContent).slice(0, 120) : null
  })
})()`;

(async () => {
  const pageHTML = read('index.html');
  const swJS = read('sw.js');
  const bankJSON = read('bank.json');
  const versionJSON = read('version.json');
  const NEW = bankVer(bankJSON);
  const OLD = older(NEW);
  if (!NEW) { console.log('FAIL the bank in the tree has no version field'); process.exit(1); }

  // the server first, because the page's own bank refresh (BANK_URL, a raw.githubusercontent URL in the shipped page)
  // has to be pointed at this run and not at the internet: measured while writing this test, an unpatched page refreshed
  // from raw.githubusercontent and played ITS stale copy, which is a second path to the same symptom and not the one
  // this test is about. t500 patches the same constant for the same reason.
  let root = null;
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const f = path.join(root || '', p === '/' ? '/index.html' : p);
    fs.readFile(f, (e, b) => {
      if (e) { res.writeHead(404); res.end('no'); return; }
      const t = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.png') ? 'image/png' : 'application/json';
      res.writeHead(200, {'Content-Type': t, 'Cache-Control': 'no-cache'});
      res.end(b);
    });
  });
  const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + port;
  const URL0 = BASE + '/index.html';
  const localBank = html => html.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '" + BASE + "/bank.json'");

  // tree A: the tree as built - page, worker and bank all at NEW
  const aDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t1113-a-'));
  // tree B: what a returning player gets from the edge - the same page and worker, the PREVIOUS bank
  const bDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t1113-b-'));
  const olderIn = x => x.replace(/"version"\s*:\s*"v\d+"/, '"version": "' + OLD + '"');
  let bBank = olderIn(bankJSON);
  let bPage = localBank(pageHTML);
  let bSW = swJS;
  const aPage = localBank(pageHTML);

  if (PLANT === 'oldcache') {
    const before = bSW;
    bSW = bSW.replace('&&j.version===want', '');
    PG.assertPlanted(before, bSW, 'oldcache');
  }
  if (PLANT === 'oldpage') {
    const before = bPage;
    bPage = bPage.split(' || !bankIsMine(j)').join('');
    PG.assertPlanted(before, bPage, 'oldpage');
  }
  if (aPage === pageHTML) { console.log('FAIL the page\'s own refresh could not be pointed at this run - BANK_URL was not found, so the test would be measuring the internet'); console.log('BANK VERSION GUARD FAILED 1'); process.exit(1); }
  ok('the tree carries bank ' + NEW + ' and the stale tree carries ' + OLD, bankVer(bBank) === OLD && bSW.indexOf("BANKV='" + NEW + "'") > 0);

  const writeTree = (d, html, sw, bank) => {
    fs.writeFileSync(path.join(d, 'index.html'), html);
    fs.writeFileSync(path.join(d, 'sw.js'), sw);
    fs.writeFileSync(path.join(d, 'bank.json'), bank);
    fs.writeFileSync(path.join(d, 'version.json'), versionJSON);
    for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']) {
      const p = path.join(dir, f);
      if (fs.existsSync(p)) fs.copyFileSync(p, path.join(d, f));
    }
    const img = path.join(dir, 'img');
    if (fs.existsSync(img)) fs.cpSync(img, path.join(d, 'img'), {recursive: true});
  };
  writeTree(aDir, aPage, swJS, bankJSON);
  writeTree(bDir, bPage, bSW, bBank);
  root = bDir;

  const b = await launch(390, 844, URL0, true);
  const ev = b.ev;
  const state = async () => JSON.parse(await ev(PROBE));

  // 1. the device loads, the worker installs and takes control, then the page is loaded again under it - the state a
  //    returning player is in when the edge hands them the previous bank
  let s = null;
  for (let i = 0; i < 40; i++) { s = await state(); if (s.controlled) break; await sleep(400); }
  await b.send('Page.navigate', {url: URL0});
  await sleep(2500);
  s = await state();
  const served = await ev(`(async()=>{try{const r=await fetch('bank.json?probe='+Date.now(),{cache:'no-store'});const t=await r.text();return JSON.parse(t).version}catch(e){return 'unparseable'}})()`);

  ok('the page declares ' + NEW + ' and the server really is handing out the ' + OLD + ' bank (' + served + ')',
    s.mine === NEW && served === OLD, JSON.stringify({mine: s.mine, served: served}));
  ok('a service worker controls the page', s.controlled === true);

  // 2. the worker must not store the wrong bank under this build's cache name
  const stored = (s.banks || []).filter(x => x.version === OLD);
  ok('the worker does not cache the ' + OLD + ' bank under this build\'s cache name',
    stored.length === 0, JSON.stringify(s.banks));

  // 3. the page must not play it
  ok('the page does not play the ' + OLD + ' bank (BB.snap is ' + JSON.stringify(s.snap) + ')',
    !s.snap || s.snap.version === NEW, JSON.stringify(s.snap));

  // 4. and the failure is visible rather than an app that looks healthy
  // the topics step only shows the card when the flow knows it is ready (W.source === 'ready', set on the real path in
  // from the home screen), so the test sets it rather than tapping through three steps to reach the same place
  await ev(`(function(){ try { if (typeof hNewGame === 'function') hNewGame(); } catch(e) {} try { if (typeof flowGo === 'function') flowGo('topics'); } catch(e) {} try { W.source='ready'; if (typeof render === 'function') render(); } catch(e) {} return 1 })()`);
  await sleep(700);
  s = await state();
  ok('the failure is visible: BB.fail is set and the topics step offers the retry control',
    s.fail === true && s.retry === true, JSON.stringify({fail: s.fail, retry: s.retry, err: s.err}));

  // 5. a correct bank is still accepted, exactly as before: the server serves the real tree, the page plays it and the
  //    worker caches it
  root = aDir;
  let fixed = null;
  for (let i = 0; i < 10; i++) {
    await b.send('Page.navigate', {url: URL0});
    await sleep(i ? 1200 : 2500);
    fixed = await state();
    if (fixed.snap && fixed.snap.version === NEW) break;
    await sleep(600);
  }
  ok('the correct bank is played and cached once the server serves it (BB.snap ' + JSON.stringify(fixed.snap) + ')',
    !!fixed.snap && fixed.snap.version === NEW, JSON.stringify(fixed.banks));
  ok('the correct bank is in this build\'s cache (' + JSON.stringify(fixed.banks) + ')',
    (fixed.banks || []).some(x => x.version === NEW), JSON.stringify(fixed.banks));
  ok('and the failure state clears (' + JSON.stringify({fail: fixed.fail}) + ')', fixed.fail === false);

  await b.close();
  server.close();
  try { fs.rmSync(aDir, {recursive: true, force: true}); fs.rmSync(bDir, {recursive: true, force: true}); } catch (e) {}
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'BANK VERSION GUARD FAILED ' + fails : 'BANK VERSION GUARD ALL PASSED'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL t1113 threw: ' + ((e && e.message) || e)); console.log('BANK VERSION GUARD FAILED 1'); process.exit(1); });
