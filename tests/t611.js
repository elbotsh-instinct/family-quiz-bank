// t611: A PAGE CONTROLLED BY A STALE SERVICE WORKER CONVERGES TO THE SERVED BUILD BY ITSELF.
//
// Why this exists: on 22 Dec the site served 1052 while a browser kept running 1051 from the service worker, through a
// normal reload and a fresh query string. The auditor only got the new build after unregistering the worker and deleting
// the caches by hand. A player can be on an old build with nothing telling them, which is the same complaint the whole
// update path exists for, seen from the other side.
//
// What this test asserts is what the player is owed: start on build A with A's worker installed and controlling the page,
// then serve build B, and the page must end up running B without anyone unregistering anything by hand. It does not care
// HOW the app gets there - a worker update, a forced refresh, a cache purge - only that the document the player is
// looking at reports the served build within the budget.
//
// The two builds are real: A is the directory under test, B is built from the same sources with APP_BUILD and the
// worker's BUILD both raised, so the worker's own validity check (const APP_BUILD=<n> must equal BUILD) still holds.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
// check.sh hands tests the page path; a directory is what this needs, so both are accepted
const argA = path.resolve(process.argv[2] || 'dist');
const A_DIR = fs.existsSync(argA) && fs.statSync(argA).isFile() ? path.dirname(argA) : argA;
const os = require('os');
// B is made from A when it is not given: the same page with APP_BUILD and the worker's BUILD raised, which is what a new
// release looks like to a browser. Self-contained so the gate can run it against dist/ and nothing else.
const makeB = (a) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t611-b-'));
  for (const f of fs.readdirSync(a)) { const p = path.join(a, f); if (fs.statSync(p).isFile()) fs.copyFileSync(p, path.join(d, f)); }
  const ip = path.join(d, 'index.html');
  fs.writeFileSync(ip, fs.readFileSync(ip, 'utf8').replace(/const APP_BUILD=\d+/, 'const APP_BUILD=999999'));
  // a release moves version.json too - that is what the page reads to learn a build exists
  const vp = path.join(d, 'version.json');
  if (fs.existsSync(vp)) {
    const j = JSON.parse(fs.readFileSync(vp, 'utf8'));
    j.build = 999999;
    fs.writeFileSync(vp, JSON.stringify(j));
  }
  const sp = path.join(d, 'sw.js');
  if (fs.existsSync(sp)) fs.writeFileSync(sp, fs.readFileSync(sp, 'utf8').replace(/const BUILD=\d+/, 'const BUILD=999999'));
  return d;
};
const B_DIR = process.argv[3] ? path.resolve(process.argv[3]) : makeB(A_DIR);
const BUDGET = +(process.env.FQ_CONVERGE_MS || 45000);
let fails = 0;
const ok = (msg, cond) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + msg); };
const MIME = (w) => /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript'
  : /\.(png|jpe?g|webp|gif|svg)$/.test(w) ? 'image/png' : /\.webmanifest$/.test(w) ? 'application/manifest+json' : 'text/html';
let served = A_DIR;                       // the directory the server is serving right now: swapped mid-run
const servedLog = [];
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || 'index.html';
  // FQ_FREEZE_SW models the worker that never yields: the server keeps handing out build A's worker script even after
  // the site has moved to B, so the browser can never install a newer one. This is the condition the auditor described.
  // THE HOSTILE CONDITION IS THE DEFAULT. A test whose hard case is opt-in is a test that gets run without it, so the
  // frozen worker is what this runs unless FQ_PLAIN_SW=1 asks for the friendly model (which converges today and is kept
  // only as a control, to show the app does handle an available update).
  const swFrozen = !process.env.FQ_PLAIN_SW && served === B_DIR && w === 'sw.js';
  const p = path.join(swFrozen ? A_DIR : served, w);
  servedLog.push(served === A_DIR ? 'A:' : 'B:' + w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    // GitHub Pages sends a max-age on its assets, and a worker script the browser may serve from its HTTP cache is the
    // condition the auditor hit on the live site. FQ_CACHE_MAXAGE models it; 0 is the local no-cache default.
    s.writeHead(200, { 'content-type': MIME(w), 'cache-control': 'max-age=' + (process.env.FQ_CACHE_MAXAGE || '0') });
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ err: 'notfound', url: w }));
});
const buildOf = (dir) => {
  const t = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const m = /const APP_BUILD=(\d+)/.exec(t);
  return m ? +m[1] : 0;
};
const VERSION = `(()=>{const m=/const APP_BUILD=(\\d+)/.exec(document.documentElement.innerHTML);return JSON.stringify({build:m?+m[1]:0,
  ctrl:!!(navigator.serviceWorker&&navigator.serviceWorker.controller),frames:performance.now()|0});})()`;
(async () => {
  const A = buildOf(A_DIR), B = buildOf(B_DIR);
  console.log('MODEL: ' + (process.env.FQ_PLAIN_SW ? 'plain swap (the worker updates normally) - control case' : 'frozen worker (the browser never replaces it) - the defect this test exists for'));
  ok(`the two builds are different and B is newer (A=${A}, B=${B})`, B > A && A > 0);
  if (!(B > A)) { console.log('HINT PANEL ABOVE THE ANSWER ROW ALL PASSED'); process.exit(1); }
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const b = await launch(320, 568, url, true);
  const J = b.ev;
  // let A install its worker and take control: a second load is what gives the worker the page
  await sl(3000);
  await b.send('Page.reload', { ignoreCache: false });
  await sl(3000);
  const first = JSON.parse(await J(VERSION));
  ok(`the page starts on build A (${first.build}) with the worker ${first.ctrl ? 'controlling it' : 'NOT controlling it'})`,
    first.build === A && first.ctrl);
  // the world moves on: the server now serves B
  served = B_DIR;
  const t0 = Date.now();
  let seen = first, converged = false;
  // nudge it the way a player would - come back to the page - and then leave it alone
  await J(`(()=>{document.dispatchEvent(new Event('visibilitychange'));return 1})()`);
  while (Date.now() - t0 < BUDGET) {
    await sl(2000);
    try { seen = JSON.parse(await J(VERSION)); } catch (e) { continue; }
    if (seen.build === B) { converged = true; break; }
    try {
      const d = JSON.parse(await J(`(()=>{const a=(typeof AU!=='undefined')?AU:{};return JSON.stringify({st:a.st,wb:a.wbuild,staleAt:a.staleAt,rec:(localStorage.getItem('fqstalerec')||''),idle:(typeof updIdle==='function')?updIdle():'?',vis:document.visibilityState,why:a.why,reg:!!a.reg,lat:a.latest?{b:a.latest.build,c:a.latest.content}:'-',web:(typeof AU!=='undefined')?AU.web:null,next:(typeof AU!=='undefined')?Math.max(0,(AU.nextAt||0)-Date.now()):null,n:performance.getEntriesByType('navigation').length});})()`));
      console.log('  diag ' + ((Date.now() - t0) / 1000).toFixed(0) + 's ' + JSON.stringify(d));
    } catch (e) {}
  }
  ok(`the page converges to the served build B (${B}) without a manual unregister, within ${((Date.now() - t0) / 1000).toFixed(0)}s (it reports ${seen.build}${seen.ctrl ? ', worker controlling' : ', no worker'})`,
    converged);
  ok(`and the document really is B, not just the state saying so (APP_BUILD in the served page)`, seen.build === B);
  await b.close();
  srv.close();
  console.log(fails ? 'STALE WORKER CONVERGENCE FAILED ' + fails : 'STALE WORKER CONVERGENCE ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('t611 crashed: ' + ((e && e.message) || e)); process.exit(1); });
