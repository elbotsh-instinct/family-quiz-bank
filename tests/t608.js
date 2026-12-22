// t608: THE LIFELINE ROW TAKES ITS OWN TAPS IN THE BOTH-LIFELINES STATE.
//
// Why this exists: on 1048 the lifeline row, with the hint and the choices both bought on an overflowing card, came to
// rest either inside the action bar's band - where a tap on اختيارات hit «صح» and awarded the question - or entirely off
// the viewport, where the taps hit nothing. Both instruments in use defined "covered" as the row intersecting the bar's
// band, a geometry question, and neither asked what a tap at the row's own centre actually does. This test asks the
// routing question, on the buttons, at rest and at the scroll end.
//
// REAL AND SYNTHESISED, kept apart on purpose: the row is real (dealt from the bank); the overflow is synthesised by
// appending text lines to the panel, because at 360x640 a deal almost never produces an overflowing card in this state
// (18 deals, none). Every case prints which it is.
//
// WHY IT DIED IN CI ON 2e34ccb, AND WHAT CHANGED (1050, after the red): the gate ran it on a fresh build and it threw
// "SyntaxError: Unexpected token 'o', \"no\" is not valid JSON" before printing one assertion. Three faults, all in
// this file, none in the app:
//   1. build.py writes dist/ WITHOUT a bank.json (the bank is embedded in the page). A machine that happens to have a
//      stale dist/bank.json passes; a fresh CI build does not. The server below now falls back to the REPO's bank.json,
//      because that is the bank the build embeds.
//   2. The 404 body was the bare word "no". SETUP's .json() on it threw inside the page, the exception surfaced as a
//      crash, and check.sh reported the red as "the instrument" - correctly. A 404 is now a JSON error object.
//   3. Every wait was a fixed sleep. They are now polls on a settle predicate with a hard budget, and a probe that
//      cannot measure returns its error as data instead of throwing, so the failure names the state it was in.
// FQ_THROTTLE=<rate> slows the page through CDP's CPU throttling. It exists so this test can be proved on a machine
// slower than the one it was written on; a single green run says nothing about a flake.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2] || 'index.html');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);
// the growths are per size: the 360 card is 493 px tall, so the same two behaviours need more content there
const SIZES = [[320, 568, [60, 120]], [360, 640, [140, 220]]];
// the two growths that reproduce the two measured behaviours on 1048: 60 px puts the row's centre in the bar's band,
// 120 px puts the whole row off the viewport
const ROW = 'c01-0220';
let fails = 0;
const ok = (msg, cond) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + msg); };
// The server never answers with a bare word: a body of "no" reached a .json() call in the page once and killed this
// test before it asserted anything. And /bank.json comes from the repo when dist has none, which is the normal case on
// a fresh build - build.py embeds the bank in the page and does not copy the file into dist.
const BANK = path.join(__dirname, '..', 'bank.json');
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  let p = path.join(dir, w);
  if (!(fs.existsSync(p) && fs.statSync(p).isFile()) && w === 'bank.json' && fs.existsSync(BANK)) p = BANK;
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    s.writeHead(200, { 'content-type': /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript' : 'text/html' });
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ err: 'notfound', url: w }));
});
// Is the page under the probe the app at all? Asked before anything is measured, and it prints what it got.
const APP = `(()=>{const app=typeof S!=='undefined'&&typeof pick==='function';
  return JSON.stringify({app:!!app,title:String(document.title||''),
    head:String((document.body&&document.body.innerText)||'').replace(/\\s+/g,' ').slice(0,90)});})()`;
// A geometry signature. Two equal reads in a row means the page has stopped moving; nothing here waits a fixed time.
const SIG = `(()=>{const q=document.querySelector('.q.q2');if(!q)return '{"q":0}';
  const r=e=>{if(!e)return [0,0];const b=e.getBoundingClientRect();return [Math.round(b.top*10)/10,Math.round(b.bottom*10)/10]};
  const hb=q.querySelector('.box.hintbox');
  return JSON.stringify({lf:r(q.querySelector('.lfp')),ac:r(q.querySelector('.btns.act')),hb:r(hb),
    st:Math.round(q.scrollTop),sh:Math.round(q.scrollHeight),ch:Math.round(q.clientHeight)});})()`;
const settle = async (J, label, budget) => {
  const t0 = Date.now(); let prev = null, same = 0, last = '{}';
  while (Date.now() - t0 < budget) {
    const s = await J(SIG); last = s;
    if (s === prev) { if (++same >= 2) return { ok: true, sig: JSON.parse(s), waited: Date.now() - t0 }; }
    else { same = 0; prev = s; }
    await sl(120);
  }
  let sig; try { sig = JSON.parse(last); } catch (e) { sig = { raw: String(last).slice(0, 120) }; }
  return { ok: false, sig, waited: Date.now() - t0, label };
};
const SETUP = `(async()=>{const r=await fetch('/bank.json');
  if(!r.ok) return 'BANK HTTP '+r.status;
  let j;try{j=await r.json()}catch(e){return 'BANK not json: '+((e&&e.message)||e)}
  window.__skipCount=1;S.names=['أ','ب'];sample();start();
  for(let i=0;i<60&&!S.cur;i++) await new Promise(r=>setTimeout(r,50));
  tStop();S.view='board';
  let hit=null;for(let c=0;c<j.cats.length&&!hit;c++){const cat=j.cats[c];for(const r of [...cat.easy,...cat.medium,...cat.hard])if(r.id==='${ROW}'){hit={c:c,r:r};break;}}
  if(!hit) return 'NOTFOUND';
  window.__hit=hit;
  return 'OK';})()`;
const OPEN = `(async()=>{const hit=window.__hit;
  S.bank[0][hit.c][0]={q:hit.r.q,ch:hit.r.ch,a:hit.r.a,hint:hit.r.hint,ex:hit.r.ex,ty:hit.r.ty,it:hit.r.it,imgs:hit.r.imgs,clues:hit.r.clues||[]};
  S.used[0][hit.c][0]=false;S.view='board';S.cur=null;pick(hit.c,0);
  S.cur.hint=true;S.cur.halved=true;render();
  // the start splash and the 3-2-1 count linger in the DOM and eat every hit test: without this the probe reads
  // DIV.splash at every centre on every build, which is exactly the false-negative this test exists to avoid.
  try{SPL=0;}catch(e){} try{window.__beat=0;}catch(e){}
  document.querySelectorAll('.splash').forEach(e=>e.remove());
  if(typeof revealHint==='function')revealHint();
  return 'OPEN';})()`;
const GROW = (px) => `(async()=>{const q=document.querySelector('.q.q2'),hb=q.querySelector('.box.hintbox');
  if(!hb) return 'NOPANEL';
  const d=document.createElement('div');d.id='t608grow';d.textContent='سطر '.repeat(${Math.round(px / 12)});hb.appendChild(d);
  if(typeof fitCard==='function')fitCard();
  return 'GROWN';})()`;
// The probe reports its own failure as data. It used to throw, and a throw here is indistinguishable in the log from a
// crash in the harness - which is how one red cost an hour.
const TAPS = `(()=>{try{const q=document.querySelector('.q.q2');
  if(!q) return JSON.stringify({err:'noquestion'});
  const lf=q.querySelector('.lfp'),ac=q.querySelector('.btns.act');
  if(!lf||!ac) return JSON.stringify({err:'norows',lf:!!lf,act:!!ac});
  const qb=q.getBoundingClientRect(), lr=lf.getBoundingClientRect(), ar=ac.getBoundingClientRect();
  const btns=[...lf.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();const cx=r.x+r.width/2,cy=r.y+r.height/2;
    const el=document.elementFromPoint(cx,cy);
    return {t:(b.textContent||'').trim().slice(0,10), cx:+cx.toFixed(1), cy:+cy.toFixed(1),
      inside:!!el&&(lf===el||lf.contains(el)), hit:el?(el.tagName+'.'+String(el.className).slice(0,16)):'null'};});
  return JSON.stringify({card:[+qb.top.toFixed(1),+qb.bottom.toFixed(1)], lfp:[+lr.top.toFixed(1),+lr.bottom.toFixed(1)],
    act:[+ar.top.toFixed(1),+ar.bottom.toFixed(1)], scroll:q.scrollTop, max:q.scrollHeight-q.clientHeight, btns:btns});
}catch(e){return JSON.stringify({err:'threw',message:String((e&&e.message)||e)});}})()`;
const taps = async (J) => {
  const raw = await J(TAPS);
  try { return JSON.parse(raw); } catch (e) { return { err: 'unparseable', raw: String(raw).slice(0, 120) }; }
};
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const BUDGET = +(process.env.FQ_SETTLE_MS || 12000);
  for (const [W, H, GROWTHS] of SIZES) {
    const b = await launch(W, H, url, false);
    const J = b.ev;
    if (process.env.FQ_THROTTLE) await b.send('Emulation.setCPUThrottlingRate', { rate: +process.env.FQ_THROTTLE });
    const appr = JSON.parse(await J(APP));
    ok(`${W}x${H} the page under the probe is the app (title ${JSON.stringify(appr.title)}, body starts ${JSON.stringify(appr.head)})`, appr.app);
    if (!appr.app) { await b.close(); continue; }
    const st = await J(SETUP);
    if (st !== 'OK') { ok(`${W}x${H} the row ${ROW} is in the bank (${st})`, false); await b.close(); continue; }
    for (const px of GROWTHS) {
      const tag = `${W}x${H} +${px} px (row real, overflow synthesised)`;
      const opened = await J(OPEN);
      if (opened !== 'OPEN') { ok(`${tag} the card opens with both lifelines bought (${opened})`, false); continue; }
      const s1 = await settle(J, 'after opening', BUDGET);
      if (!s1.ok) { ok(`${tag} the card stops moving after it opens (still moving after ${s1.waited} ms, last ${JSON.stringify(s1.sig)})`, false); continue; }
      const grown = await J(GROW(px));
      if (grown !== 'GROWN') { ok(`${tag} the panel takes the synthesised growth (${grown})`, false); continue; }
      const s2 = await settle(J, 'after growing', BUDGET);
      if (!s2.ok) { ok(`${tag} the panel stops moving after it grows (still moving after ${s2.waited} ms, last ${JSON.stringify(s2.sig)})`, false); continue; }
      const at = await taps(J);
      if (at.err) { ok(`${tag} the probe measured the row and the bar (${at.err} ${JSON.stringify(at.raw || at.message || '')})`, false); continue; }
      const inside = at.btns.every((x) => x.inside);
      ok(`${tag} at rest: every lifeline button's own centre lands on the lifeline row (row ${JSON.stringify(at.lfp)} vs bar ${JSON.stringify(at.act)}; hits ${at.btns.map((x) => x.t + '->' + x.hit).join(', ')})`, inside);
      ok(`${tag} at rest: the lifeline row is drawn inside the card (row ${JSON.stringify(at.lfp)}, card ${JSON.stringify(at.card)})`, at.lfp[0] >= at.card[0] - 0.5 && at.lfp[1] <= at.card[1] + 0.5);
      await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=q.scrollHeight;return 1})()");
      const s3 = await settle(J, 'at the scroll end', BUDGET);
      if (!s3.ok) { ok(`${tag} the card stops moving at the scroll end (still moving after ${s3.waited} ms, last ${JSON.stringify(s3.sig)})`, false); continue; }
      const end = await taps(J);
      if (end.err) { ok(`${tag} the probe measured the row and the bar at the scroll end (${end.err} ${JSON.stringify(end.raw || end.message || '')})`, false); continue; }
      const insideEnd = end.btns.every((x) => x.inside);
      ok(`${tag} at the scroll end: every lifeline button's own centre lands on the lifeline row (hits ${end.btns.map((x) => x.t + '->' + x.hit).join(', ')})`, insideEnd);
    }
    await b.close();
  }
  srv.close();
  console.log(fails ? 'LIFELINE TAP ROUTING FAILED ' + fails : 'LIFELINE TAP ROUTING ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('t608 crashed: ' + ((e && e.message) || e)); process.exit(1); });
