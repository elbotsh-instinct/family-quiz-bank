// t623: WHEN THE FAILURE CARD IS UP, THE STATUS ROW UNDER IT IS NOT.
//
// The card is drawn on home, and the status row («مفيش أسئلة محمّلة» + «تحديث») was drawn with it: at 320x568 the card
// pushed the row off the bottom edge and the refresh button sat half-visible at the screen edge, with a second retry
// control («جرّب تنزيل الأسئلة تاني») on the card above it. Two retry affordances one above the other is how a player
// taps the wrong one, and a control cut at the smallest size the family plays on is the standing rule this lane has
// been held to. Main's ruling: the card owns the retry, so the row goes while the card is showing - hide the row, do
// not shrink the card.
//
// What this proves, at 320x568, in both directions:
//   1. the card is on screen and whole, and the row is not drawn while it is up;
//   2. the retry control on the card is the one a finger lands on (elementFromPoint at its centre);
//   3. when the card clears the row is not left killed - no #fsynch is left hidden behind it, and the home actions come
//      back;
//   4. the row still appears in its own state: on a fresh page with the bank still on its way, the loading row draws.
//      A control removed while the card was up and unable to return is the defect this lane has already shipped once.
//
// What it cannot prove: how it looks. It measures boxes and hit-testing, not pixels; the frames are the eye's check.
//
//   node t623.js <dist/index.html>
process.env.KEEP_HOME = '1'; // this test measures the home itself, so the harness must not click through it
const { launch } = require('./cdp.js');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PAGE = process.argv[2] || 'dist/index.html';
const W = 320,
  H = 568;
let P = 0,
  F = 0;
const ok = (m) => {
  P++;
  console.log('PASS  ' + m);
};
const bad = (m) => {
  F++;
  console.log('FAIL  ' + m);
};
const sl = (ms) => new Promise((r) => setTimeout(r, ms));

const tree = path.dirname(path.resolve(PAGE));
const html = fs.readFileSync(PAGE, 'utf8');

// The served page: the same build, with the bank's URL pointed at this test's own server so the failure is this test's
// and not the internet's. The tree's own bank is served on the same path for the recovery half.
// The refusal is the state this test measures, not a 404: a bank whose version is not this page's is refused once and
// concludes at once, while a 404 is retried three times and the screen alternates between the card and the loading line.
// Measuring inside that alternation is measuring a moving screen - the first version of this test did exactly that and
// its numbers were a frame the app then replaced. Refused is the state Main's own frames were taken in, and it is stable.
const goodRaw = fs.readFileSync(path.join(tree, 'bank.json'));
const goodJ = JSON.parse(goodRaw.toString('utf8'));
const refusedJ = Object.assign({}, goodJ, { version: 'v999' });
const BANKS = {
  good: goodRaw,
  refused: Buffer.from(JSON.stringify(refusedJ)),
  none: null, // 404
};
let mode = 'refused'; // start in the failure state
const files = {};
// NO WORKER. The worker precaches and refreshes the bank on its own, so a page that failed to load one would be handed a
// bank by a harness it never served - the measurement would be of the worker, not of the failure. sw.js is deliberately
// not served, and the first assertion below proves the page is uncontrolled before anything is measured.
for (const f of ['version.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']) {
  const p = path.join(tree, f);
  if (fs.existsSync(p)) files[f] = fs.readFileSync(p);
}

(async () => {
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/bank.json') {
      const b = BANKS[mode];
      if (!b) {
        r.writeHead(404, { 'content-type': 'text/plain' });
        return r.end('no');
      }
      r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return r.end(b);
    }
    if (u === '/' || u === '/index.html') {
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return r.end(page);
    }
    const f = files[u.replace(/^\//, '')];
    if (f) {
      r.writeHead(200, { 'content-type': u.endsWith('.json') ? 'application/json' : u.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
      return r.end(f);
    }
    r.writeHead(404);
    r.end('no');
  });
  const PORT = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res(srv.address().port)));
  const BASE = 'http://127.0.0.1:' + PORT;
  const page = html.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '" + BASE + "/bank.json'");
  if (page === html) {
    console.log('FAIL  the page has no BANK_URL literal to point at this server, so the bank could not be made to fail');
    process.exit(1);
  }
  const saved = html;
  // the page the server hands out is the rewritten one
  const origRead = fs.readFileSync;
  files['index.html'] = Buffer.from(page);

  // 1-3. the failure state, then the recovery
  let b = await launch(W, H, BASE + '/index.html', true);
  const ctl = await b.ev(`(async()=>{try{return !!(navigator.serviceWorker&&navigator.serviceWorker.controller)}catch(e){return 'err'}})()`);
  ctl === false
    ? ok(`${W}x${H}: the page is uncontrolled, so the bank it plays or refuses is the one this server sent`)
    : bad(`${W}x${H}: a service worker controls the page (${ctl}), so its own bank would be the one measured`);
  // wait for the failure to CONCLUDE, not merely for a card to be in the DOM: a card that is about to be replaced by the
  // loading line is not the screen this test is about. Settled means the card is up and nothing is on its way.
  let card = false;
  for (let i = 0; i < 60 && !card; i++) {
    card = (await b.ev(`(()=>{const c=document.getElementById('fqbankfail');return !!c && typeof BB!=='undefined' && BB.fail===true && BB.busy!==true && BB.retrying!==true})()`)) === true;
    if (!card) await sl(150);
  }
  await sl(300); // one frame after the state settles, so the measurement is of the drawn screen
  const m = JSON.parse(
    await b.ev(`JSON.stringify((()=>{
    const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height),w:Math.round(r.width)}};
    const card=document.getElementById('fqbankfail');
    const row=document.getElementById('fsynch');
    const rowVis=!!row&&getComputedStyle(row).display!=='none'&&row.getBoundingClientRect().height>0;
    const btn=card?card.querySelector('[data-fq-retry]'):null;
    const br=btn?btn.getBoundingClientRect():null;
    const hit=br?document.elementFromPoint(Math.round(br.left+br.width/2),Math.round(br.top+br.height/2)):null;
    return {vh:window.innerHeight,vw:window.innerWidth,
      card:R(card),cardText:card?card.innerText.replace(/\\n/g,' | '):'',
      row:R(row),rowPresent:!!row,rowDrawn:rowVis,
      btn:R(btn),hit:!!hit&&!!hit.closest&&!!hit.closest('[data-fq-retry]'),
      bigs:[...document.querySelectorAll('.hbig')].map(e=>getComputedStyle(e).display),
      why:(typeof BB!=='undefined'&&BB)?BB.why:null,snap:!!(typeof BB!=='undefined'&&BB&&BB.snap)};
  })())`)
  );
  if (!card) {
    const st = await b.ev(`JSON.stringify({BANK_URL:(typeof BANK_URL!=='undefined'?BANK_URL:'undef'),busy:BB.busy,fail:BB.fail,why:BB.why,snap:!!BB.snap,src:BB.src,tries:BB.tries,retrying:BB.retrying,card:!!document.getElementById('fqbankfail'),row:!!document.getElementById('fsynch'),served:window.__served||null})`);
    bad('no failure card appeared within 9 s with the bank answering 404, so nothing was measured :: ' + st);
  } else {
    m.card && m.card.h > 0 && m.card.t >= 0 && m.card.b <= m.vh + 1
      ? ok(`${W}x${H}: the failure card is on screen and whole (${m.card.t}..${m.card.b} in ${m.vh}, ${m.card.h} px tall)`)
      : bad(`${W}x${H}: the failure card is not whole on screen (${JSON.stringify(m.card)}, viewport ${m.vh})`);
    !m.rowDrawn
      ? ok(`${W}x${H}: the status row is not drawn while the card is up (${m.rowPresent ? 'present but hidden' : 'not in the DOM'}), so the card is the only retry on screen`)
      : bad(`${W}x${H}: the status row is drawn under the failure card (${JSON.stringify(m.row)}, card ${JSON.stringify(m.card)}, viewport ${m.vh}) - two retry controls one above the other, and the lower one is the one that gets cut`);
    m.hit
      ? ok(`${W}x${H}: a tap at the card's retry centre lands on the retry control (${JSON.stringify(m.btn)})`)
      : bad(`${W}x${H}: a tap at the card's retry centre lands on something else (${JSON.stringify(m.btn)})`);
  }

  // 3. the recovery: the site has a bank again and the player taps retry
  mode = 'good';
  await b.ev(`(()=>{const c=document.getElementById('fqbankfail');const t=c&&c.querySelector('[data-fq-retry]');if(t){t.click();return 1}return 0})()`);
  let landed = false;
  for (let i = 0; i < 80 && !landed; i++) {
    landed = (await b.ev(`(typeof BB!=='undefined'&&BB)?!!BB.snap:false`)) === true;
    if (!landed) await sl(150);
  }
  const rec = JSON.parse(
    await b.ev(`JSON.stringify((()=>{
    const row=document.getElementById('fsynch');
    return {card:!!document.getElementById('fqbankfail'),snap:!!(typeof BB!=='undefined'&&BB&&BB.snap),
      rowPresent:!!row,rowHidden:!!row&&getComputedStyle(row).display==='none',
      bigs:[...document.querySelectorAll('.hbig')].map(e=>getComputedStyle(e).display)};
  })())`)
  );
  landed
    ? ok(`${W}x${H}: the retry landed the bank and the card cleared`)
    : bad(`${W}x${H}: the bank was served and the retry tapped, but no bank was in play after 12 s (${JSON.stringify(rec)})`);
  if (landed) {
    !rec.card ? ok(`${W}x${H}: the failure card is gone once the bank is in play`) : bad(`${W}x${H}: the failure card is still up with a bank in play`);
    !rec.rowHidden
      ? ok(`${W}x${H}: no status row is left hidden behind the cleared card (${rec.rowPresent ? 'the row is in the DOM and visible' : 'the row is gone'})`)
      : bad(`${W}x${H}: the status row is still hidden after the card cleared - a control the card removed and never gave back`);
    rec.bigs.length && rec.bigs.every((d) => d !== 'none')
      ? ok(`${W}x${H}: the home actions are back (${rec.bigs.length} buttons visible)`)
      : bad(`${W}x${H}: the home actions did not come back (${JSON.stringify(rec.bigs)})`);
  }
  await b.close();

  // 4. the row still draws in its own state: the bank is on its way, so home carries the loading row
  mode = 'none';
  let slow = null;
  {
    // a server that holds the bank for 4 s, so the loading window can be measured instead of raced
    const srv2 = http.createServer((q, r) => {
      const u = q.url.split('?')[0];
      if (u === '/bank.json') {
        setTimeout(() => {
          r.writeHead(404, { 'content-type': 'text/plain' });
          r.end('no');
        }, 4000);
        return;
      }
      const f = u === '/' || u === '/index.html' ? files['index.html'] : files[u.replace(/^\//, '')];
      if (f) {
        r.writeHead(200, { 'content-type': u.endsWith('.json') ? 'application/json' : u.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' });
        return r.end(f);
      }
      r.writeHead(404);
      r.end('no');
    });
    const P2 = await new Promise((res) => srv2.listen(0, '127.0.0.1', () => res(srv2.address().port)));
    const BASE2 = 'http://127.0.0.1:' + P2;
    const page2 = html.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '" + BASE2 + "/bank.json'");
    files['index2.html'] = Buffer.from(page2);
    b = await launch(W, H, BASE2 + '/index2.html', true);
    slow = JSON.parse(
      await b.ev(`JSON.stringify((()=>{
      const row=document.getElementById('fsynch');
      const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height)}};
      return {row:R(row),drawn:!!row&&getComputedStyle(row).display!=='none'&&row.getBoundingClientRect().height>0,
        text:row?row.innerText.replace(/\\n/g,' | '):'',card:!!document.getElementById('fqbankfail')};
    })())`)
    );
    await b.close();
    await new Promise((res) => srv2.close(res));
  }
  slow && slow.drawn && !slow.card
    ? ok(`${W}x${H}: the status row still draws in its own state - the bank on its way, no card (${JSON.stringify(slow.row)}, «${slow.text}»)`)
    : bad(`${W}x${H}: the status row does not draw while the bank is on its way (${JSON.stringify(slow)}) - the card removed it for good`);

  await new Promise((res) => srv.close(res));
  console.log('---');
  if (F === 0) {
    console.log(`BANK CARD OWNS THE RETRY PASSED (${P} assertions at ${W}x${H})`);
    process.exit(0);
  }
  console.log(`BANK CARD OWNS THE RETRY FAILED (${F} of ${P + F})`);
  process.exit(1);
})().catch((e) => {
  console.log('FAIL  the test crashed: ' + ((e && e.message) || e));
  process.exit(1);
});
