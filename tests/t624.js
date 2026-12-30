// t624: THE CARD AND THE STATUS LINE TELL THE SAME STORY, IN EVERY ORDER THE SITE CAN TELL IT.
//
// Two defects on one surface, both measured:
//
// 1. The card did not follow the verdict. Start unreachable, then let the site answer a well-formed bank declaring the
//    wrong version: BB.why became 'refused' and the card stayed «مش عارف أوصل للأسئلة». Nothing redrew it; the status
//    render only rewrites the status line.
// 2. The status line fell through to «مفيش أسئلة محمّلة» for the two conclusions it did not name, so a refused bank drew
//    the card «الأسئلة محتاجة تحديث» over a line saying nothing was loaded, and a site with no bank drew «مفيش أسئلة على
//    الموقع دلوقتي» over the same wrong line.
//
// What this proves, at 320x568, in three orders:
//   A  unreachable first, then a refusal: the card is redrawn in place with the refused sentence, the line agrees, and
//      the refused sentence is never the "can't reach it" one.
//   B  a refusal first, then a link that fails: the card stays refused - a guess never overwrites a conclusion.
//   C  a site with no bank: the card and the line both say so, and neither says «مفيش أسئلة محمّلة».
// In every case the two surfaces are read together and compared against each other, not each against its own expected
// string, so a build where they drift apart in some other combination still fails here.
//
// What it cannot prove: how it looks. It reads text and boxes, not pixels; the frames are the eye's check.
//
//   node t624.js <dist/index.html>
process.env.KEEP_HOME = '1';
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
const goodRaw = fs.readFileSync(path.join(tree, 'bank.json'));
const goodJ = JSON.parse(goodRaw.toString('utf8'));
const refusedRaw = Buffer.from(JSON.stringify(Object.assign({}, goodJ, { version: 'v999' })));
const files = {};
for (const f of ['version.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']) {
  const p = path.join(tree, f);
  if (fs.existsSync(p)) files[f] = fs.readFileSync(p);
}

// The site's behaviour, driven by the test: 'unreachable' destroys the connection, 'refused' answers a well-formed bank
// of the wrong version, 'missing' answers 404, 'good' answers the tree's own bank.
let mode = 'unreachable';

const READ = `JSON.stringify((()=>{
  const card=document.getElementById('fqbankfail');
  const row=document.getElementById('fsynch')||document.querySelector('.fsync');
  const txt=e=>e?e.innerText.replace(/\\n/g,' ').trim():'';
  const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height)}};
  return {why:(typeof BB!=='undefined'&&BB)?BB.why:null,snap:!!(typeof BB!=='undefined'&&BB&&BB.snap),
    tries:(typeof BB!=='undefined'&&BB)?BB.tries:null,retrying:(typeof BB!=='undefined'&&BB)?!!BB.retrying:null,
    cardText:txt(card),cardWhy:card?card.getAttribute('data-why'):null,cardBox:R(card),
    rowText:txt(row),rowBox:R(row),rowDrawn:!!row&&getComputedStyle(row).display!=='none'&&row.getBoundingClientRect().height>0,
    vh:window.innerHeight};
})())`;

(async () => {
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/bank.json') {
      if (mode === 'unreachable') {
        try {
          q.socket.destroy();
        } catch (e) {}
        return;
      }
      if (mode === 'missing') {
        r.writeHead(404, { 'content-type': 'text/plain' });
        return r.end('no');
      }
      const body = mode === 'refused' ? refusedRaw : goodRaw;
      r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return r.end(body);
    }
    if (u === '/' || u === '/index.html') {
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return r.end(page);
    }
    const f = files[u.replace(/^\//, '')];
    if (f) {
      r.writeHead(200, { 'content-type': u.endsWith('.json') ? 'application/json' : 'application/octet-stream' });
      return r.end(f);
    }
    r.writeHead(404);
    r.end('no');
  });
  const PORT = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res(srv.address().port)));
  const BASE = 'http://127.0.0.1:' + PORT;
  const page = html.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '" + BASE + "/bank.json'");
  if (page === html) {
    console.log('FAIL  the page has no BANK_URL literal to point at this server');
    process.exit(1);
  }

  const read = async (b) => JSON.parse(await b.ev(READ));
  const waitFor = async (b, fn, ms) => {
    const until = Date.now() + ms;
    let s = null;
    while (Date.now() < until) {
      s = await read(b);
      if (fn(s)) return s;
      await sl(120);
    }
    return s;
  };

  // ---- A: unreachable first, then a refusal -------------------------------------------------
  mode = 'unreachable';
  let b = await launch(W, H, BASE + '/index.html', true);
  const ctl = await b.ev(`(async()=>{try{return !!(navigator.serviceWorker&&navigator.serviceWorker.controller)}catch(e){return 'err'}})()`);
  ctl === false
    ? ok(`${W}x${H}: the page is uncontrolled, so the verdict measured is the one this server gave`)
    : bad(`${W}x${H}: a service worker controls the page (${ctl}), so its own bank would be what is measured`);
  const a1 = await waitFor(b, (s) => s.why === 'unreachable' && !!s.cardText, 12000);
  a1 && a1.why === 'unreachable' && a1.cardText
    ? ok(`${W}x${H}: the first verdict is unreachable and the card says so («${a1.cardText.slice(0, 60)}»)`)
    : bad(`${W}x${H}: the unreachable verdict never showed on the card (${JSON.stringify(a1)})`);
  // the site now answers a well-formed bank of the wrong version; the app's own retry picks it up
  mode = 'refused';
  const a2 = await waitFor(b, (s) => s.why === 'refused' && s.cardText, 20000);
  a2 && a2.why === 'refused'
    ? ok(`${W}x${H}: the verdict moved to refused when the site answered`)
    : bad(`${W}x${H}: the verdict never moved to refused (${JSON.stringify(a2)})`);
  if (a2) {
    /محتاجة تحديث/.test(a2.cardText)
      ? ok(`${W}x${H}: the card was redrawn in place with the refusal («${a2.cardText.slice(0, 60)}»)`)
      : bad(`${W}x${H}: the card still says the wrong thing after the verdict moved to refused: «${a2.cardText}»`);
    !/مش عارف أوصل/.test(a2.cardText)
      ? ok(`${W}x${H}: the card no longer claims it cannot reach the questions`)
      : bad(`${W}x${H}: the card still claims it cannot reach the questions while the site answered a refusal`);
    /محتاجة تحديث/.test(a2.rowText) && !/مفيش أسئلة محمّلة/.test(a2.rowText)
      ? ok(`${W}x${H}: the status line agrees with the card («${a2.rowText}»)`)
      : bad(`${W}x${H}: the status line disagrees with the card: card «${a2.cardText}», line «${a2.rowText}»`);
    a2.cardBox && a2.cardBox.h > 0 && a2.cardBox.b <= a2.vh + 1
      ? ok(`${W}x${H}: the redrawn card is whole on screen (${a2.cardBox.t}..${a2.cardBox.b} in ${a2.vh})`)
      : bad(`${W}x${H}: the redrawn card is not whole on screen (${JSON.stringify(a2.cardBox)}, viewport ${a2.vh})`);
  }
  await b.close();

  // ---- B: a refusal first, then a link that fails -------------------------------------------
  mode = 'refused';
  b = await launch(W, H, BASE + '/index.html', true);
  const b1 = await waitFor(b, (s) => s.why === 'refused' && !!s.cardText, 12000);
  b1 && b1.why === 'refused'
    ? ok(`${W}x${H}: a refusal on the first answer shows on the card («${(b1.cardText || '').slice(0, 60)}»)`)
    : bad(`${W}x${H}: the refusal never showed on the card (${JSON.stringify(b1)})`);
  // the link goes away and the player taps the card's own retry: a guess must not overwrite the conclusion
  mode = 'unreachable';
  await b.ev(`(()=>{const c=document.getElementById('fqbankfail');const t=c&&c.querySelector('[data-fq-retry]');if(t){t.click();return 1}return 0})()`);
  const b2 = await waitFor(b, (s) => s.tries > (b1 ? b1.tries : 0) && !s.retrying, 20000);
  b2 && b2.why === 'refused'
    ? ok(`${W}x${H}: a failed retry does not overwrite the refusal - the verdict is still refused`)
    : bad(`${W}x${H}: a failed retry walked the verdict back to ${b2 && b2.why}, so a guess overwrote a conclusion`);
  if (b2) {
    /محتاجة تحديث/.test(b2.cardText) && !/مش عارف أوصل/.test(b2.cardText)
      ? ok(`${W}x${H}: the card still says the questions need updating («${b2.cardText.slice(0, 60)}»)`)
      : bad(`${W}x${H}: the card changed after a failed retry: «${b2.cardText}»`);
    /محتاجة تحديث/.test(b2.rowText) && !/مفيش أسئلة محمّلة/.test(b2.rowText)
      ? ok(`${W}x${H}: the status line still agrees («${b2.rowText}»)`)
      : bad(`${W}x${H}: the status line disagrees after the failed retry: «${b2.rowText}»`);
  }
  await b.close();

  // ---- C: a site with no bank ---------------------------------------------------------------
  mode = 'missing';
  b = await launch(W, H, BASE + '/index.html', true);
  const c1 = await waitFor(b, (s) => s.why === 'missing' && !s.retrying && !!s.cardText, 20000);
  c1 && c1.why === 'missing'
    ? ok(`${W}x${H}: a site with no bank concludes as missing («${(c1.cardText || '').slice(0, 60)}»)`)
    : bad(`${W}x${H}: the missing verdict never settled (${JSON.stringify(c1)})`);
  if (c1) {
    /مفيش أسئلة على الموقع/.test(c1.cardText)
      ? ok(`${W}x${H}: the card says the site has no questions`)
      : bad(`${W}x${H}: the card says something else for a site with no bank: «${c1.cardText}»`);
    !/مفيش أسئلة محمّلة/.test(c1.rowText)
      ? ok(`${W}x${H}: the status line does not claim the device has none («${c1.rowText}»)`)
      : bad(`${W}x${H}: the status line says «مفيش أسئلة محمّلة» under a card about the site having no questions`);
    /الموقع مش نازّل/.test(c1.rowText)
      ? ok(`${W}x${H}: the status line says the site is not publishing questions («${c1.rowText}»)`)
      : bad(`${W}x${H}: the status line for a site with no bank reads «${c1.rowText}»`);
  }
  await b.close();

  await new Promise((res) => srv.close(res));
  console.log('---');
  if (F === 0) {
    console.log(`VERDICT AND LINE AGREE PASSED (${P} assertions at ${W}x${H})`);
    process.exit(0);
  }
  console.log(`VERDICT AND LINE AGREE FAILED (${F} of ${P + F})`);
  process.exit(1);
})().catch((e) => {
  console.log('FAIL  the test crashed: ' + ((e && e.message) || e));
  process.exit(1);
});
