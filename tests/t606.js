// t606: the bid buttons say how many, not how many points.
//
// The defect, measured by the playtester on 1035: the three bid buttons read «+1» «+2» «+5», and a host at a family
// table reads that as points. The number is how many recitations the team is promising, and a won round pays one point
// whatever the bid - so the label was telling him something the game does not do.
//
// The rule now: the buttons carry the unit and no plus - «مرة», «مرتين», «٥ مرات» - from three string keys
// (mini.bid.up1/up2/up5) that the renderer interpolates, with aria labels «زوّد مرة واحدة» / «زوّد مرتين» /
// «زوّد ٥ مرات».
//
// What it proves: at 320x568 the three bid buttons render those three strings, none of them carries a plus, and none of
// them shows a raw key - which is the failure a string-key change actually produces: keys present, renderer not
// interpolating, buttons showing «mini.bid.up1» or nothing at all. t552 covers the key set; this covers the pixels.
// What it cannot prove: what a host understands by the words, or the layout of the row at other sizes.
//
//   node t606.js <index.html>
//   FQ_PLANT=rawkey   writes each button's key into the button, which is what a renderer that stopped interpolating
//                     would draw, and all three text assertions fail.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const http = require('http');
const fs = require('fs');
const path = require('path');
const {launch} = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PLANT = process.env.FQ_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT', PLANT);
let fails = 0;
const ok = (n, c, extra) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
  if (!c) fails++;
};
const WANT = ['مرة', 'مرتين', '٥ مرات'];
const BTNS = "(()=>{const row=document.querySelector('.mbs.v');if(!row)return 'null';const b=[...row.querySelectorAll('button')];return JSON.stringify(b.map(x=>({t:x.textContent.trim(),a:x.getAttribute('aria-label')||''})))})()";
const PAGE = path.resolve(process.argv[2] || 'index.html');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = path.join(dir, w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    const ct = /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript' : 'text/html';
    s.writeHead(200, {'content-type': ct + '; charset=utf-8'});
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404).end('no');
});
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await launch(320, 568, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
  const J = b.ev;
  await sl(1400);
  await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
  await sl(2000);
  // the same route the grid takes: open the sheet, then mGo('bid'), which builds the bid turn
  await J("(()=>{try{miniOpen()}catch(e){}try{mGo('bid')}catch(e){}return 0})()");
  await sl(900);
  if (PLANT === 'rawkey') {
    // 10.3 (1068): the plant proves it landed - the three buttons must now read the raw keys - before the assertion reads them
    const put = await J("(()=>{const row=document.querySelector('.mbs.v');if(!row)return 'no bid row';const k=['mini.bid.up1','mini.bid.up2','mini.bid.up5'];[...row.querySelectorAll('button')].slice(0,3).forEach((x,i)=>{x.textContent=k[i]});return [...row.querySelectorAll('button')].slice(0,3).map((x)=>x.textContent.trim()).join('|')})()");
    await sl(150);
    PG.assertApplied(String(put).indexOf('mini.bid.up1')===0,'rawkey',{buttons:put});
  }
  const raw = await J(BTNS);
  const btns = JSON.parse(raw);
  const three = btns.slice(0, 3);
  for (let i = 0; i < 3; i++) {
    const got = three[i] ? three[i].t : null;
    ok('bid button ' + (i + 1) + ' reads «' + WANT[i] + '» (' + JSON.stringify(got) + ')', got === WANT[i]);
  }
  const plus = three.filter((x) => x && /\+/.test(x.t)).map((x) => x.t);
  ok('no bid button carries a plus (' + JSON.stringify(plus) + ')', plus.length === 0);
  const keys = three.filter((x) => x && /^mini\./.test(x.t)).map((x) => x.t);
  ok('no bid button shows a raw key (' + JSON.stringify(keys) + ')', keys.length === 0);
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'BID LABELS FAILED ' + fails : 'BID LABELS ALL PASSED'));
  srv.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t606 crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
