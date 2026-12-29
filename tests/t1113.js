// t1113: A BANK THAT IS NOT THIS PAGE'S BANK MUST NOT BE CACHED, MUST NOT BE PLAYED, AND MUST NOT BE A DEAD END.
//
// Three separate holes, each found by measurement rather than by reading:
//
// 1. The worker cached any parseable bank under its own cache name. Reproduced: a page and worker at v626 with bank.json
//    still at v625 (what the Pages edge hands a returning player inside its ten-minute window) left the v625 bank stored
//    inside fq-app-1112-v626 and served from it as current.
// 2. The page played it. bankOk() only asks whether a bank has playable questions, so the app dealt from the older bank
//    while its own bbemb said the newer one, and it saved that bank to localStorage, where the boot fetch then skipped it.
// 3. THE DEAD END, which is the one a family meets. With no acceptable bank the new-game handler returned early with a
//    "loading" toast and never closed home; the retry card lives in the topics step, and the topics step never renders
//    without a bank. Measured by the auditor at 320x568, 412x915 and 1280x800: BB.snap null, BB.fail true, home present,
//    and [data-fq-retry] not in the DOM at all. A real tap on new game changed nothing on screen.
//
// What this proves, at two phone sizes, in three states:
//   S1 the device holds the wrong bank and the site serves it: the worker does not cache it, the page does not play it,
//      and the home screen carries the failure and the retry, topmost, with the OUT OF DATE copy.
//   S2 the site serves the right bank and only the refresh is handed a stale one - the common case: the game works and
//      NOTHING user-facing is set. This is the assertion that matters most; a false alarm here is worse than the bug.
//   S3 nothing acceptable anywhere: the failure again, with the NO QUESTIONS ON THIS DEVICE copy, which is a different
//      sentence from S1's and must not be swapped.
// In every state: elementFromPoint at the retry control's centre lands inside the control, and a tap on new game says
// the load failed rather than that it is loading.
//
// What it cannot prove: the CDN's own ten-minute window (the stale file is served rather than waited for), or a real
// phone's timing.
//
//   node t1113.js <index.html>
//   FQ_PLANT=oldcache   puts the old goodBank() back in the worker: the wrong bank is cached again (S1's cache assertion)
//   FQ_PLANT=oldpage    neutralises the page's version comparison: the wrong bank is played again (S1's play assertion)
//   FQ_PLANT=oldsurface makes the surfaces read BB.fail instead of "no acceptable bank in play", so S2 raises a false
//                       alarm - the plant for the assertion Main cares most about
require('./crashguard.js');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const net = require('net');
const { launch } = require('./cdp.js');
process.env.KEEP_HOME = '1';

const PLANT = process.env.FQ_PLANT || '';
// 1114: where the diagnostic shots go. /downloads is this machine's folder, not the gate's.
const SHOT_DIR = process.env.FQ_SHOT_DIR || (fs.existsSync('/downloads') ? '/downloads' : os.tmpdir());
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

// the whole state of the page that matters, in one call
const PROBE = `(async()=>{
  const rows = j => (j.cats||[]).reduce((n,c)=>n+((c.easy||[]).length+(c.medium||[]).length+(c.hard||[]).length),0);
  const topmost = el => { if (!el) return null; const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width/2), y = Math.round(r.top + r.height/2);
    const at = document.elementFromPoint(x, y);
    return { inView: r.top >= 0 && r.bottom <= innerHeight && r.width > 0, at: at ? (at.closest('[data-fq-retry]') ? 'control' : at.tagName + '.' + String(at.className||'').slice(0,24)) : 'nothing', y: y, vh: innerHeight }; };
  const keys = await caches.keys();
  const banks = [];
  for (const k of keys) {
    if (k.indexOf('fq-app-') !== 0) continue;
    try { const c = await caches.open(k); const m = await c.match('bank.json', {ignoreSearch: true});
      if (!m) { banks.push({cache: k, version: null}); continue; }
      const t = await m.text(); let v = null, r = 0;
      try { const j = JSON.parse(t); v = j.version; r = rows(j); } catch (e) {}
      banks.push({cache: k, version: v, rows: r});
    } catch (e) { banks.push({cache: k, error: String(e)}); }
  }
  const em = document.getElementById('bbemb');
  let mine = null; try { mine = JSON.parse(em.textContent).version; } catch (e) {}
  const homeCard = document.getElementById('fqbankfail');
  const cardBtn = document.querySelector('[data-fq-retry]');
  const flowCard = document.querySelector('.fcard1');
  return JSON.stringify({
    mine: mine, keys: keys, banks: banks,
    snap: (typeof BB !== 'undefined' && BB && BB.snap) ? {version: BB.snap.version, rows: rows(BB.snap), src: BB.src} : null,
    fail: (typeof BB !== 'undefined' && BB) ? !!BB.fail : null,
    why: (typeof BB !== 'undefined' && BB) ? String(BB.why || '') : null,
    stuck: (typeof BB !== 'undefined' && BB) ? !!BB.stuck : null,
    stale: (typeof BB !== 'undefined' && BB) ? (BB.stale || '') : null,
    controlled: !!navigator.serviceWorker.controller,
    home: !!document.getElementById('home'),
    homeCard: homeCard ? {text: String(homeCard.textContent).trim().slice(0, 160), top: topmost(homeCard.querySelector('[data-fq-retry]'))} : null,
    flowCard: flowCard ? {text: String(flowCard.textContent).trim().slice(0, 160), top: topmost(flowCard.querySelector('[data-fq-retry]'))} : null,
    retryAnywhere: !!cardBtn,
    step: (typeof W !== 'undefined' && W) ? W.step : null,
    source: (typeof W !== 'undefined' && W) ? W.source : null,
    view: (typeof S !== 'undefined' && S) ? S.view : null
  })
})()`;

(async () => {
  const pageHTML = read('index.html'), swJS = read('sw.js'), bankJSON = read('bank.json'), versionJSON = read('version.json');
  const NEW = bankVer(bankJSON), OLD = older(NEW);
  if (!NEW) { console.log('FAIL the bank in the tree has no version field'); process.exit(1); }
  const olderIn = x => x.replace(/"version"\s*:\s*"v\d+"/, '"version": "' + OLD + '"');
  const bBank = olderIn(bankJSON);

  // one server for every state: root decides what /bank.json is, /foreign.json is always the previous bank, and
  // bankMissing makes the origin hold nothing at all (the auditor's worst case)
  let root = null, bankMissing = false, failBankLeft = 0, foreignDown = false;
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const json = (b) => { res.writeHead(200, {'Content-Type': 'application/json', 'Cache-Control': 'no-cache'}); res.end(b); };
    if (p === '/foreign.json') {
      if (foreignDown) { res.writeHead(500); res.end('boom'); return; }
      return json(bBank);
    }
    if (p === '/bank.json' && bankMissing) { res.writeHead(404); res.end('no'); return; }
    // S4: the next requests fail, each after a delay long enough for home to be on screen when the first one does.
    // Two of them, because the page can ask twice before the first answer lands and a single failure is then absorbed
    // by the other request's success - measured: with one, the card never appeared at either size.
    if (p === '/bank.json' && failBankLeft > 0) { failBankLeft--; setTimeout(() => { res.writeHead(500); res.end('boom'); }, 400); return; }
    const f = path.join(root || '', p === '/' ? '/index.html' : p);
    fs.readFile(f, (e, b) => {
      if (e) { res.writeHead(404); res.end('no'); return; }
      const t = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.png') ? 'image/png' : 'application/json';
      res.writeHead(200, {'Content-Type': t, 'Cache-Control': 'no-cache'}); res.end(b);
    });
  });
  const port = await new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => r(q)); }); });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + port;
  const URL0 = BASE + '/index.html';

  // the page under test: its own refresh points at /foreign.json, so the only bank a refresh can reach is the stale one
  const cPage = pageHTML.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '" + BASE + "/foreign.json'");
  if (cPage === pageHTML) { console.log('FAIL could not point the page\'s refresh at the foreign bank'); console.log('BANK VERSION GUARD FAILED 1'); process.exit(1); }

  // trees: A serves the right bank, B the previous one, C is the page above with the right bank behind it
  const aDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t1113-a-'));
  const bDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t1113-b-'));
  const writeTree = (d, html, sw, bank) => {
    fs.writeFileSync(path.join(d, 'index.html'), html);
    fs.writeFileSync(path.join(d, 'sw.js'), sw);
    fs.writeFileSync(path.join(d, 'bank.json'), bank);
    fs.writeFileSync(path.join(d, 'version.json'), versionJSON);
    for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']) { const p = path.join(dir, f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(d, f)); }
    if (fs.existsSync(path.join(dir, 'img'))) fs.cpSync(path.join(dir, 'img'), path.join(d, 'img'), { recursive: true });
  };
  writeTree(aDir, cPage, swJS, bankJSON);
  writeTree(bDir, cPage, swJS, bBank);

  // ---- plants, each applied to the page and the worker actually served
  let servedPage = cPage, servedSW = swJS;
  if (PLANT === 'oldcache') {
    const before = servedSW;
    servedSW = servedSW.replace('&&j.version===want', '');
    PG.assertPlanted(before, servedSW, 'oldcache');
    writeTree(aDir, servedPage, servedSW, bankJSON); writeTree(bDir, servedPage, servedSW, bBank);
  }
  if (PLANT === 'oldpage') {
    const before = servedPage;
    if ((before.split('!bankIsMine(j)').length - 1) !== 2) { console.log('FAIL the page no longer has two acceptance points for the guard'); console.log('BANK VERSION GUARD FAILED 1'); process.exit(1); }
    servedPage = before.split('!bankIsMine(j)').join('false');
    PG.assertPlanted(before, servedPage, 'oldpage');
    writeTree(aDir, servedPage, servedSW, bankJSON); writeTree(bDir, servedPage, servedSW, bBank);
  }
  if (PLANT === 'oldsurface') {
    // the surfaces keyed on BB.fail instead of on "no acceptable bank in play": S2 then raises a false alarm
    const before = servedPage;
    // only the READS: the assignments must stay, or the plant erases the flag it keys on and nothing reddens - measured,
    // the first version of this plant replaced both and reported ALL PASSED while proving nothing
    const reads = (before.match(/BB\.stuck(?!\s*=)/g) || []).length;
    if (reads < 4) { console.log('FAIL the surfaces no longer read BB.stuck (' + reads + ' reads)'); console.log('BANK VERSION GUARD FAILED 1'); process.exit(1); }
    servedPage = before.replace(/BB\.stuck(?!\s*=)/g, 'BB.fail');
    PG.assertPlanted(before, servedPage, 'oldsurface');
    writeTree(aDir, servedPage, servedSW, bankJSON); writeTree(bDir, servedPage, servedSW, bBank);
  }

  const state = async (ev) => JSON.parse(await ev(PROBE));

  // one browser per size; each state is entered from a page load with storage and caches reset, so "the device holds a
  // bank" and "the device holds none" are set up deliberately rather than inherited from the state before
  for (const [W, H] of [[320, 568], [412, 915], [1280, 800]]) {
    // 1114: THIS TEST SERVES EVERY BANK IT MEASURES, so the harness's interception must not answer for it. With the
    // interception on, /bank.json came from the tree whatever this test's server decided, and S4's failed first attempt
    // reached the page at one size and not at the other - a state that exists only sometimes is not a state.
    process.env.FQ_NO_BANK_INTERCEPT = '1';
    const b = await launch(W, H, URL0, true);
    const ev = b.ev;
    const reset = async (seed) => {
      await ev(`(async()=>{try{localStorage.clear()}catch(e){} try{const ks=await caches.keys(); for(const k of ks) await caches.delete(k)}catch(e){}
        ${seed ? `try{localStorage.setItem('fqebank', ${JSON.stringify(seed)}); localStorage.setItem('fqebankmeta', JSON.stringify({at:Date.now(), v:'${OLD}', src:'file'}))}catch(e){}` : ''}
        return 1})()`);
    };
    const load = async () => { await b.send('Page.navigate', {url: URL0}); await sleep(3200); return state(ev); };
    const tag = W + 'x' + H + ' ';

    // ---- S1: the device holds the wrong bank and the site serves it
    root = bDir; bankMissing = false;
    await reset(bBank);
    let s = await load();
    ok(tag + 'S1 the page declares ' + NEW + ' and the site is serving the ' + OLD + ' bank',
      s.mine === NEW && s.snap === null, JSON.stringify({mine: s.mine, snap: s.snap}));
    ok(tag + 'S1 the worker does not cache the ' + OLD + ' bank under this build\'s cache name', !(s.banks || []).some(x => x.version === OLD), JSON.stringify(s.banks));
    ok(tag + 'S1 the page does not play the ' + OLD + ' bank', !s.snap || s.snap.version === NEW, JSON.stringify(s.snap));
    ok(tag + 'S1 the home screen carries the failure and the retry, topmost (' + JSON.stringify(s.homeCard && s.homeCard.top) + ')',
      !!s.homeCard && !!s.homeCard.top && s.homeCard.top.at === 'control' && s.homeCard.top.inView === true);
    ok(tag + 'S1 and it says the questions on this device are out of date, not that there are none (' + JSON.stringify((s.homeCard && s.homeCard.text || '').slice(0, 60)) + ')',
      !!s.homeCard && /قديمة/.test(s.homeCard.text) && /v6/.test(s.homeCard.text) && !/مفيش أسئلة على الجهاز/.test(s.homeCard.text));
    // 1114: THE CARD REPLACES THE ACTIONS THAT CANNOT WORK, so on this screen there is no new-game button to press - the
    // card and its retry are the action. Pressing it must say something honest and leave the player on the card.
    const act1 = await ev(`(function(){const b=[...document.querySelectorAll('#home button')].find(x=>/لعبة جديدة/.test(x.textContent||''));
      if(b){b.click();const t=document.querySelector('.fx');return JSON.stringify({via:'newgame',toast:t?String(t.textContent).trim():'none'})}
      const r=document.querySelector('#fqbankfail [data-fq-retry]'); if(!r) return JSON.stringify({via:'none'});
      r.click(); return JSON.stringify({via:'retry'})})()`);
    await sleep(1800);
    const after1 = await state(ev);
    const a1 = Object.assign(JSON.parse(act1), {toast: await ev(`(function(){const t=document.querySelector('.fx')||document.getElementById('ist');const shown=t?String(t.textContent).trim():'';const body=String(document.body.innerText||'');const loading=STR('sync.status.loading');return JSON.stringify({shown:shown,loadingShown:body.indexOf(loading)>=0})})()`).then(JSON.parse)})
    ok(tag + 'S1 the action on the failure screen says something honest, never "loading" (' + JSON.stringify(a1) + ')',
      a1.via !== 'none' && a1.toast.loadingShown === false, JSON.stringify(a1));
    ok(tag + 'S1 and the player stays on a failure with a retry, topmost (' + JSON.stringify((after1.homeCard && after1.homeCard.top) || (after1.flowCard && after1.flowCard.top)) + ')',
      (!!after1.homeCard && !!after1.homeCard.top && after1.homeCard.top.at === 'control') || (!!after1.flowCard && !!after1.flowCard.top && after1.flowCard.top.at === 'control'));
    // 1114: REACHABLE IS NOT READABLE. The card was proven topmost and tappable while the step's own chrome sat under it:
    // two headings over each other and the step's retry at full width below the card's (1230x430 at 1280x800). These three
    // are the data invariants that would have caught it, counted rather than eyeballed.
    const stuckUI = JSON.parse(await ev(`(function(){const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
      const retries=[...document.querySelectorAll('[data-fq-retry]')].filter(vis);
      const heads=[...document.querySelectorAll('.fhead')].filter(vis).length;
      const card=document.querySelector('.fcard1');
      const fnext=document.getElementById('fnext'), bar=document.querySelector('.fbar');
      return JSON.stringify({card:!!(card&&vis(card)), retries:retries.length, boxes:retries.map(e=>{const r=e.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)}), stepHeads:heads, stepNext:!!(fnext&&vis(fnext)), stepBar:!!(bar&&vis(bar))})})()`));
    // The card has to be there for the three counts below to mean anything: a size where the stuck state never rendered
    // would otherwise pass all three by having nothing on screen at all.
    ok(tag + 'S1 the failure card is on screen, so the three counts below are about the stuck state (' + stuckUI.card + ')', stuckUI.card === true);
    ok(tag + 'S1 exactly one retry control is visible while stuck (' + JSON.stringify(stuckUI.boxes) + ')', stuckUI.retries === 1);
    // Any step header at all, not one title: the step's heading differs by source (مواضيعك / اختاروا المواضيع) and both of
    // them sat on top of the card.
    ok(tag + 'S1 and no step heading is on screen behind the card (visible .fhead ' + stuckUI.stepHeads + ')', stuckUI.stepHeads === 0);
    ok(tag + "S1 and the step's own next/retry control is not on screen (fnext " + stuckUI.stepNext + ', bar ' + stuckUI.stepBar + ')', stuckUI.stepNext === false && stuckUI.stepBar === false);
    // 1114: THE DIAGNOSTIC MUST NOT DECIDE THE TEST. This shot is for a human to look at, and on the gate's machine
    // /downloads does not exist: the helper mkdirs the parent, so the shot threw EACCES and turned a green S1 into a red
    // t1113 (measured on 3ea8913 at 16:35:09Z: "FAIL t1113 threw: EACCES: permission denied, mkdir '/downloads'", while
    // every S1 assertion above it had passed). It writes beside the test's own temp files when /downloads is absent, and a
    // shot that cannot be taken says so instead of failing the run.
    // 1116: TWO CARDS WHEN HOME SITS OVER THE FLOW. The pixel auditor found two [data-fq-retry] elements - the flow's
    // card and the home card - and its point test read the covered one. Reproduced: with home opened over the topics step
    // both cards were in the DOM, one of them reachable by anything that queries instead of pointing. The failure surface
    // belongs to the screen on top, and closing home has to hand it to the flow rather than leave the player with nothing.
    // stepped with a wait between them: the flow re-renders after a tap, and a count taken in the same tick measures a
    // screen that is half-drawn rather than the state the player would see.
    const CNT = `(function(){ const a=[...document.querySelectorAll('[data-fq-retry]')]; return JSON.stringify({n:a.length, home:!!document.getElementById('home')}); })()`;
    // the ordinary new-game tap, which lands on the topics step - the step that draws the flow's own card. Then home is
    // opened over it, which is the state the auditor measured.
    await ev(`(function(){ try{ if (typeof hGo==='function') hGo('new'); return 1 }catch(e){ return 0 } })()`);
    await sleep(600);
    const flowOnly = JSON.parse(await ev(CNT));
    await ev(`(function(){ try{ if (typeof openHome==='function') openHome(); return 1 }catch(e){ return 0 } })()`);
    await sleep(600);
    const withHome = JSON.parse(await ev(CNT));
    const dup = { flowOnly: flowOnly, withHome: withHome };
    ok(tag + 'S9 a failure with home open over the flow is one card in the DOM, not one visible and one covered (' + JSON.stringify(dup) + ')',
      withHome.n === 1 && withHome.home === true);
    try { await b.shot(SHOT_DIR + '/stuck-' + W + 'x' + H + '.png'); }
    catch (e) { console.log('NOTE  no screenshot for ' + W + 'x' + H + ' (a diagnostic cannot decide this test): ' + e.message); }

    // ---- S2: the right bank is in play and only the refresh is handed a stale one - nothing may be shown
    root = aDir; bankMissing = false;
    await reset(null);
    await b.send('Page.navigate', {url: URL0}); await sleep(1200);
    s = await load();
    ok(tag + 'S2 the right bank is played (' + JSON.stringify(s.snap) + ')', !!s.snap && s.snap.version === NEW, JSON.stringify(s.snap));
    ok(tag + 'S2 and NOTHING user-facing is set (home card ' + JSON.stringify(!!s.homeCard) + ', retry anywhere ' + s.retryAnywhere + ', stuck ' + s.stuck + ')',
      !s.homeCard && s.retryAnywhere === false && s.stuck === false, JSON.stringify({card: !!s.homeCard, retry: s.retryAnywhere, stuck: s.stuck, fail: s.fail, stale: s.stale}));
    const toast2 = await ev(`(function(){const b=[...document.querySelectorAll('#home button')].find(x=>/لعبة جديدة/.test(x.textContent||''));if(!b)return 'missing';b.click();const t=document.querySelector('.fx');return t?String(t.textContent).trim():'none'})()`);
    await sleep(800);
    const after2 = await state(ev);
    ok(tag + 'S2 and a new-game tap walks into the flow as usual (step ' + after2.step + ', home ' + after2.home + ')',
      after2.step === 'mode' && after2.home === false, JSON.stringify({step: after2.step, home: after2.home, toast: toast2}));

    // ---- S3: nothing acceptable anywhere - the auditor's worst case
    root = aDir; bankMissing = true;
    await reset(null);
    await b.send('Page.navigate', {url: URL0}); await sleep(1200);
    s = await load();
    ok(tag + 'S3 with nothing acceptable the page plays no bank (' + JSON.stringify(s.snap) + ')', s.snap === null);
    ok(tag + 'S3 the home screen carries the failure and the retry, topmost (' + JSON.stringify(s.homeCard && s.homeCard.top) + ')',
      !!s.homeCard && !!s.homeCard.top && s.homeCard.top.at === 'control' && s.homeCard.top.inView === true);
    // 1119: A 404 IS NOT A MISMATCH. Main's ruling on the auditor's question: the site having no bank at all must not wear
    // «حدّثوا اللعبة أو استنّوا النسخة الجديدة», because updating will not help and there is no new version coming. This
    // state is a 404 - bankMissing makes the origin hold nothing - so it must carry the empty-site sentence, and neither
    // the mismatch line nor the unreachable line. Red on the code before this change, which gave it the mismatch copy.
    ok(tag + 'S3 a site with no bank says so and says to try again later, not that the questions need updating (' + JSON.stringify((s.homeCard && s.homeCard.text || '').slice(0, 70)) + ')',
      !!s.homeCard && /مفيش أسئلة على الموقع/.test(s.homeCard.text) && /جرّبوا تاني/.test(s.homeCard.text) && !/مش مطابقة/.test(s.homeCard.text) && !/محتاجة تحديث/.test(s.homeCard.text) && !/مش عارف/.test(s.homeCard.text));
    const act3 = await ev(`(function(){const b=[...document.querySelectorAll('#home button')].find(x=>/لعبة جديدة/.test(x.textContent||''));
      if(b){b.click();const t=document.querySelector('.fx');return JSON.stringify({via:'newgame',toast:t?String(t.textContent).trim():'none'})}
      const r=document.querySelector('#fqbankfail [data-fq-retry]'); if(!r) return JSON.stringify({via:'none'});
      r.click(); return JSON.stringify({via:'retry'})})()`);
    await sleep(1800);
    const after3 = await state(ev);
    const a3 = Object.assign(JSON.parse(act3), {toast: await ev(`(function(){const t=document.querySelector('.fx')||document.getElementById('ist');const shown=t?String(t.textContent).trim():'';const body=String(document.body.innerText||'');const loading=STR('sync.status.loading');return JSON.stringify({shown:shown,loadingShown:body.indexOf(loading)>=0})})()`).then(JSON.parse)})
    ok(tag + 'S3 the action on the failure screen says something honest and never the loading line (' + JSON.stringify(a3) + ')', a3.via !== 'none' && a3.toast.loadingShown === false, JSON.stringify(a3));
    ok(tag + 'S3 and the player stays on a failure with a retry, topmost', (!!after3.homeCard && !!after3.homeCard.top && after3.homeCard.top.at === 'control') || (!!after3.flowCard && !!after3.flowCard.top));

    // ---- S4: HOME DRAWN WHILE THE FAILURE WINDOW IS OPEN, then the bank arrives. This is not "failed then recovered"
    // as an edge case: the app was opened while the bank was still arriving, the first attempt failed with home already
    // on screen, the card went up and the actions went with it, and the retry landed afterwards. A family on mobile data
    // meets that ordering on an ordinary first run. The end state must be a home screen with the actions back, VISIBLE
    // and working - not a working game nobody can enter.
    root = aDir; bankMissing = false; failBankLeft = 2;
    await reset(null);
    const seq = [];
    await b.send('Page.navigate', {url: URL0});
    for (let i = 0; i < 26; i++) {
      await sleep(200);
      const x = JSON.parse(await ev(`(function(){const h=document.getElementById('home');const r=document.getElementById('fsynch');return JSON.stringify({home:!!h,hbig:document.querySelectorAll('#home .hbig').length,stuck:(typeof BB!=='undefined'&&BB)?!!BB.stuck:null,snap:(typeof BB!=='undefined'&&BB)?!!BB.snap:null,card:!!document.getElementById('fqbankfail'),row:r?String(r.innerText).replace(/\s+/g,' ').trim():''})})()`));
      x.t = i * 200; seq.push(x);
    }
    // 1114: THE ASSERTION CHANGED WHEN THE FLASH WAS FIXED, and this is the one that would have caught the flash: a load
    // that fails and then recovers must show NO failure surface at any sample, while it does show the loading line. On the
    // tree before this change the card was up for 3.2 s of this same sequence, telling the player they had no questions.
    const seenCard = seq.some(x => x.card === true);
    const sawStuck = seq.some(x => x.stuck === true);
    const sawLoading = seq.some(x => /بيتحدّث/.test(x.row || ''));
    const firstHome = seq.findIndex(x => x.home === true);
    ok(tag + 'S4 a load that fails and then recovers shows no failure surface at any sample (' +
      JSON.stringify(seq.filter((x, i) => i === 0 || i === firstHome || x.stuck === true || i === seq.length - 1)) + ')',
      firstHome >= 0 && sawStuck === true && seenCard === false && sawLoading === true);
    const fin = seq[seq.length - 1];
    ok(tag + 'S4 and it ends with the bank in play and no failure card (' + JSON.stringify(fin) + ')',
      fin.snap === true && fin.stuck === false && fin.card === false && fin.home === true);
    const btn = JSON.parse(await ev(`(function(){const b=[...document.querySelectorAll('#home .hbig')].find(x=>/لعبة جديدة/.test(x.textContent||''));
      if(!b) return JSON.stringify({btn:false});
      const r=b.getBoundingClientRect(); const el=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
      return JSON.stringify({btn:true,w:Math.round(r.width),h:Math.round(r.height),hit:!!(el&&(el===b||b.contains(el)))})})()`));
    // Nothing else on this screen is drawn from bank state: the card and the actions are the only two, and the card is
    // gone here. The row IS drawn from bank state, and this is the check that was missing: home is written once, so the
    // loading row bankStatusRender inserts when the bank fails was never taken out again when one arrived - measured on
    // the gated tree as the first card cut by the panel edge at 320x568 (525..593 against 568) and 915x412 (367..415
    // against 412), t578's red. The row must be gone once a bank is in play.
    ok(tag + 'S4 and no loading row is left on home once the bank is in play (' + JSON.stringify(fin.row) + ')',
      fin.row === '');
    ok(tag + 'S4 the new-game button is back, visible and tappable (' + JSON.stringify(btn) + ')',
      btn.btn === true && btn.h > 0 && btn.w > 0 && btn.hit === true);
    const go4 = await ev(`(function(){const b=[...document.querySelectorAll('#home .hbig')].find(x=>/لعبة جديدة/.test(x.textContent||''));if(!b)return 'missing';b.click();return 'clicked'})()`);
    await sleep(900);
    const after4 = await state(ev);
    ok(tag + 'S4 and it starts a game (' + go4 + ', step ' + after4.step + ', home ' + after4.home + ')',
      go4 === 'clicked' && after4.step === 'mode' && after4.home === false);

    // ---- S5: A FILE THE PLAYER CHOSE. Main's ruling on the import door: a file the user chose is trusted, so there is
    // no version equality on it - the two fetch doors keep theirs, because a version mismatch there is a stale edge cache
    // overriding this page's bank, and a person who picked a file is not a stale cache. But trusted is not silent: the
    // app records that the bank in play came from an import and the version the file declares, shows both on the same
    // bank-status line, and the device can be taken back to the site's bank - by the refresh on that line, and by the
    // site starting to serve the version the file declared. One size is enough: nothing here is a layout fact.
    if (W === 320) {
      // a tree whose page asks its own origin for the bank, so the site's answer can change under the device between steps
      const sDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-t1113-s-'));
      const sPage = pageHTML.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '/bank.json'");
      ok(tag + 'S5 the import fixture points a page at its own origin (' + (sPage !== pageHTML) + ')', sPage !== pageHTML);
      writeTree(sDir, sPage, swJS, bankJSON);
      root = sDir; bankMissing = false;
      await reset(null);
      let s5 = await load();
      ok(tag + 'S5 the device starts on the site\'s own bank (' + JSON.stringify(s5.snap) + ')', !!s5.snap && s5.snap.version === NEW);
      const pick = `(async()=>{ try {
        const t = await (await fetch('/bank.json', {cache:'no-store'})).text();
        const o = JSON.parse(t); o.version = 'v999';
        bbFile(new File([JSON.stringify(o)], 'bank.json', {type:'application/json'}));
        await new Promise(r=>setTimeout(r,350));
        const el = document.getElementById('ist') || document.querySelector('.fx');
        const rr = el ? el.getBoundingClientRect() : null;
        const said = el ? String(el.textContent || '').trim() : '';
        const fits = rr ? (rr.top >= 0 && rr.bottom <= innerHeight && rr.left >= 0 && rr.right <= innerWidth) : null;
        await new Promise(r=>setTimeout(r,450));
        return JSON.stringify({src: BB.src, v: BB.snap && BB.snap.version, said: said, fits: fits, msg: String(BB.msg || '').slice(0, 90)});
      } catch(e) { return JSON.stringify({err:String(e && e.message)}) } })()`;
      const imp = JSON.parse(await ev(pick));
      ok(tag + 'S5 a file the player chose is played although its version is not the page\'s (' + JSON.stringify(imp) + ')',
        imp.src === 'manual' && imp.v === 'v999');
      // 1116: THE SENTENCE AN IMPORT PRODUCES WHERE IT HAPPENS. Main's playtester could not read it - its selector caught
      // nothing - and nobody had: the toast said «اتحمّل الملف», a file had loaded and nothing about which bank. It now
      // names the version the file declares and the question count, and the island has to fit the screen it appears on.
      ok(tag + 'S8 a successful import says which bank loaded and how many questions came with it (' + JSON.stringify({said: imp.said, fits: imp.fits}) + ')',
        typeof imp.said === 'string' && imp.said.indexOf('v999') >= 0 && /\d/.test(imp.said) && imp.said.indexOf('اتحمّل') >= 0 && imp.fits === true);
      ok(tag + 'S8 and the settings card carries the same two facts (' + JSON.stringify(imp.msg) + ')',
        typeof imp.msg === 'string' && imp.msg.indexOf('v999') >= 0 && /\d{3,}/.test(imp.msg));
      // the row as the app draws it: if this screen does not carry one, the component is rendered here and measured,
      // because the thing being checked is the sentence and whether it fits - not which screen it happened to land on.
      const line = await ev(`(async function(){ try{ if (typeof closeHome === 'function') closeHome(); if (typeof hNewGame === 'function') hNewGame(); await new Promise(r=>setTimeout(r,700));
        let r = document.getElementById('fsync'), injected = false;
        if (!r) { const host = document.querySelector('.fwrap') || document.body; host.insertAdjacentHTML('afterbegin', bankStatusHTML('fsync')); r = document.getElementById('fsync'); injected = true; }
        const sp = r ? r.querySelector('span') : null;
        const h = sp ? Math.round(sp.getBoundingClientRect().height) : null;
        const text = r ? String(r.innerText).replace(/\\s+/g,' ').trim() : '';
        if (injected && r) r.remove();
        return JSON.stringify({text: text, h: h, injected: injected}); } catch(e){ return JSON.stringify({err:String(e && e.message)}) } })()`).then(JSON.parse);
      // 1116: THE LINE MUST NOT NAME THE VERSION AND STOP. A file the family was handed is outside every content check the
      // served bank goes through, and the player holding the phone is the only one who can know that - so the warning is
      // part of the same sentence, and this assertion fails if the version ever appears without it. The row also has to
      // stay one line at 320 wide: measured height, not a guess.
      ok(tag + 'S5 and the bank-status line says a file, names the version, and says the questions were not checked (' + JSON.stringify(line) + ')',
        !!line && typeof line.text === 'string' && line.text.indexOf('ملف') >= 0 && line.text.indexOf('v999') >= 0 && line.text.indexOf('متدقّقة') >= 0 && line.h !== null && line.h <= 30);      s5 = await load();
      ok(tag + 'S5 the file is still the bank after a reload, not refused as the wrong version (' + JSON.stringify(s5.snap) + ')',
        !!s5.snap && s5.snap.version === 'v999' && s5.snap.src === 'manual');
      await ev(`(function(){ try{ bankSync(true); return 1 }catch(e){ return 0 } })()`);
      await sleep(3000);
      s5 = await state(ev);
      ok(tag + 'S5 and the refresh on that line takes the device back to the site\'s bank (' + JSON.stringify(s5.snap) + ')',
        !!s5.snap && s5.snap.version === NEW && s5.snap.src !== 'manual');
      const imp2 = JSON.parse(await ev(pick));
      // 1114: THE RULE BOTH FETCH DOORS USE, called with both answers. The end-to-end version of this step needs the site
      // to publish the imported version under a new page marker, and in this fixture the worker serves the bank.json and the
      // page it cached a moment earlier, so the reload measures the worker rather than the rule. Called directly instead,
      // with the bank in play copied and only its version changed: the same version must NOT be kept (the site's bank takes
      // over), any other must be kept. The end-to-end case gets its own fixture, with a fresh profile and a distinct URL.
      const rule = JSON.parse(await ev(`(function(){ try{
        const mine = BB.snap; if (!mine) return JSON.stringify({err:'no bank'});
        const same = JSON.parse(JSON.stringify(mine)); same.version = 'v999';
        const other = JSON.parse(JSON.stringify(mine)); other.version = 'v627';
        return JSON.stringify({src: BB.src, v: BB.snap.version, keepSame: bankKeepImport(same), keepOther: bankKeepImport(other)});
      } catch(e){ return JSON.stringify({err:String(e && e.message)}) } })()`));
      ok(tag + 'S5 and the rule both doors use keeps an import the site does not serve yet and yields to the one it does (' + JSON.stringify({imported: imp2, rule: rule}) + ')',
        imp2.src === 'manual' && rule.src === 'manual' && rule.keepSame === false && rule.keepOther === true);
      fs.writeFileSync(path.join(sDir, 'bank.json'), bankJSON);
    }

    // ---- S6: A REFUSAL IS NOT AN UNREACHABLE BANK. Main's playtester served the real bank with its version set to a
    // version this page does not declare, the app correctly accepted no bank and kept the card up - and the card said
    // «مش عارف أوصل للأسئلة». The boot door concludes 'refused'; the refresh door fires 300 ms later and its catch wrote
    // 'unreachable' for everything, so the last door to fail decided the sentence. Here the boot door refuses and the
    // refresh door cannot be reached at all: the refusal is the more informative of the two and must survive.
    if (W === 320) {
      root = bDir; bankMissing = false; foreignDown = true;
      await reset(null);
      const s6 = await load();
      ok(tag + 'S6 the boot door refuses the wrong version while the refresh door cannot be reached, and the card still says refused (' +
        JSON.stringify({snap: s6.snap, why: s6.why, card: ((s6.homeCard && s6.homeCard.text) || '').slice(0, 48)}) + ')',
        s6.snap === null && s6.why === 'refused' && !!s6.homeCard && /محتاجة تحديث/.test(s6.homeCard.text) && !/مش عارف/.test(s6.homeCard.text) && !/أول مرة/.test(s6.homeCard.text));
      foreignDown = false;
    }

    await b.close();
  }

  server.close();
  try { fs.rmSync(aDir, { recursive: true, force: true }); fs.rmSync(bDir, { recursive: true, force: true }); } catch (e) {}
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'BANK VERSION GUARD FAILED ' + fails : 'BANK VERSION GUARD ALL PASSED'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL t1113 threw: ' + ((e && e.message) || e)); console.log('BANK VERSION GUARD FAILED 1'); process.exit(1); });
