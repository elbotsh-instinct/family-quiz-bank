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
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = path.join(dir, w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    s.writeHead(200, { 'content-type': /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript' : 'text/html' });
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404).end('no');
});
const SETUP = `(async()=>{const j=await (await fetch('/bank.json')).json();
  window.__skipCount=1;S.names=['أ','ب'];sample();start();await new Promise(r=>setTimeout(r,400));tStop();S.view='board';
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
  await new Promise(r=>setTimeout(r,450));
  return 'OPEN';})()`;
const GROW = (px) => `(async()=>{const q=document.querySelector('.q.q2'),hb=q.querySelector('.box.hintbox');
  if(!hb) return 'NOPANEL';
  const d=document.createElement('div');d.id='t608grow';d.textContent='سطر '.repeat(${Math.round(px / 12)});hb.appendChild(d);
  if(typeof fitCard==='function')fitCard();
  await new Promise(r=>setTimeout(r,350));return 'GROWN';})()`;
const TAPS = `(()=>{const q=document.querySelector('.q.q2'),lf=q.querySelector('.lfp'),ac=q.querySelector('.btns.act');
  if(!lf||!ac) return JSON.stringify({err:'norows'});
  const qb=q.getBoundingClientRect(), lr=lf.getBoundingClientRect(), ar=ac.getBoundingClientRect();
  const btns=[...lf.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();const cx=r.x+r.width/2,cy=r.y+r.height/2;
    const el=document.elementFromPoint(cx,cy);
    return {t:(b.textContent||'').trim().slice(0,10), cx:+cx.toFixed(1), cy:+cy.toFixed(1),
      inside:!!el&&(lf===el||lf.contains(el)), hit:el?(el.tagName+'.'+String(el.className).slice(0,16)):'null'};});
  return JSON.stringify({card:[+qb.top.toFixed(1),+qb.bottom.toFixed(1)], lfp:[+lr.top.toFixed(1),+lr.bottom.toFixed(1)],
    act:[+ar.top.toFixed(1),+ar.bottom.toFixed(1)], scroll:q.scrollTop, max:q.scrollHeight-q.clientHeight, btns:btns});})()`;
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  for (const [W, H, GROWTHS] of SIZES) {
    const b = await launch(W, H, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
    const J = b.ev;
    await sl(1400);
    const st = await J(SETUP);
    if (st !== 'OK') { ok(`${W}x${H} the row ${ROW} is in the bank (${st})`, false); await b.close(); continue; }
    for (const px of GROWTHS) {
      const opened = await J(OPEN);
      if (opened !== 'OPEN') { ok(`${W}x${H} +${px} the card opens with both lifelines bought (${opened})`, false); continue; }
      await J(GROW(px));
      const at = JSON.parse(await J(TAPS));
      const tag = `${W}x${H} +${px} px (row real, overflow synthesised)`;
      const inside = at.btns.every((x) => x.inside);
      ok(`${tag} at rest: every lifeline button's own centre lands on the lifeline row (row ${JSON.stringify(at.lfp)} vs bar ${JSON.stringify(at.act)}; hits ${at.btns.map((x) => x.t + '->' + x.hit).join(', ')})`, inside);
      ok(`${tag} at rest: the lifeline row is drawn inside the card (row ${JSON.stringify(at.lfp)}, card ${JSON.stringify(at.card)})`, at.lfp[0] >= at.card[0] - 0.5 && at.lfp[1] <= at.card[1] + 0.5);
      await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=q.scrollHeight;return 1})()");
      await sl(250);
      const end = JSON.parse(await J(TAPS));
      const insideEnd = end.btns.every((x) => x.inside);
      ok(`${tag} at the scroll end: every lifeline button's own centre lands on the lifeline row (hits ${end.btns.map((x) => x.t + '->' + x.hit).join(', ')})`, insideEnd);
    }
    await b.close();
  }
  srv.close();
  console.log(fails ? 'LIFELINE TAP ROUTING FAILED ' + fails : 'LIFELINE TAP ROUTING ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('t608 crashed: ' + ((e && e.message) || e)); process.exit(1); });
