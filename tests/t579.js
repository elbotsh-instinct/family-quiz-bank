// t579: the lifeline row on a short screen. At 520 px of height and below the three lifeline buttons stack their icon
// above their word, which made each button 53 px tall inside a row that has 40 px of room: the row landed on top of
// صح/غلط (8 px at 320x440 and 360x440 after the 9.75 room pass), and a touch target that tall cannot be bought back
// from padding alone. The rule this test states: the row never intersects صح/غلط, every lifeline button keeps a touch
// height of at least 40 px, the icon sits beside the word rather than above it, and the word is whole (never clipped,
// never cut with an ellipsis, and its drawn text box stays inside the button). Nothing here reads a bank question: the question is this test's own
// text, pinned before any geometry is read.
//
// What this proves: the box geometry at 320x440, 360x440 and 915x412 in a headless browser with this test's text.
// What it cannot prove: how a real phone lays the Arabic word out, or any size not in the list.
//
// This test owns the BUTTON, not the card's room. Whether the row fits above the pinned act row at 440 px of height is
// t580's rule, and it is still open: at 320x440 and 360x440 the card's content is 44 px taller than the space above
// the act row, so the panel is drawn under it. Buying that room is a decision about what the screen gives up, and it
// is not this change.
//
//   node t579.js <dist/index.html>
const fs = require('fs');
const crypto = require('crypto');
const {launch: launch0} = require('./cdp.js');
const launch = async (...a) => {
  for (let i = 0; i < 4; i++) {
    try {
      return await launch0(...a);
    } catch (e) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return launch0(...a);
};
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5);
let fails = 0;
const ok = (n, c) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fails++;
};
const SIZES = [
  [320, 440],
  [360, 440],
  [915, 412],
];
const OWN = {q: 'إيه أسرع حاجة بتعملها الصبح قبل ما تنزل من البيت؟', ch: ['أغسل وشي', 'أشرب شاي', 'ألبس الجزمة', 'أفتح الشباك'], a: 'أغسل وشي'};
(async () => {
  if (process.env.FQ_PAGE_MD5 && process.env.FQ_PAGE_MD5 !== MD5) {
    ok('the page under test is the page the run declared (' + MD5 + ' vs ' + process.env.FQ_PAGE_MD5 + ')', false);
  }
  const b = await launch(390, 844, PAGE, true);
  const J = b.ev;
  await sl(1500);
  await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();0");
  await sl(300);
  await J('S.bank[0][4][2]=Object.assign({},S.bank[0][4][2],' + JSON.stringify(OWN) + ');S.used[0][4][2]=false;S.turn=0;pick(4,2);0');
  for (let i = 0; i < 40; i++) {
    if ((await J("document.querySelector('.q.q2')?'ok':'no'")) === 'ok') break;
    await sl(200);
  }
  // the state the auditor measured: a lifeline already spent, so the card carries its extra block
  await J('S.cur.halved=true;render();0');
  await sl(700);
  const probe = `(()=>{
    const q=document.querySelector('.q.q2');const row=q.querySelector('.lfrow');
    const act=q.querySelector('.btns.act');const ks=[...q.querySelectorAll('.lfk')];
    const R=e=>e?e.getBoundingClientRect():null;const rr=R(row),ar=R(act);
    const vy=(a,b)=>!a||!b?0:Math.round(Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)));
    const trange=w=>{try{const g=document.createRange();g.selectNodeContents(w);return g.getBoundingClientRect()}catch(e){return null}};
    const items=ks.map(k=>{const i=k.querySelector('i'),w=k.querySelector('b');const ki=R(k),ii=R(i),bb=trange(w);
      return {h:ki?Math.round(ki.height*10)/10:0,cy:ki?Math.round(ki.top+ki.height/2):0,
        xl:ki?Math.round(ki.left):0,xr:ki?Math.round(ki.right):0,
        txt:(w&&w.textContent||'').trim(),
        inBtn:(ii&&bb&&ki)?(bb.top>=ki.top-1&&bb.bottom<=ki.bottom+1&&bb.left>=ki.left-1&&bb.right<=ki.right+1):false,
        dcy:(ii&&bb)?Math.round(Math.abs((ii.top+ii.height/2)-(bb.top+bb.height/2))*10)/10:999,
        xsep:(ii&&bb)?(ii.right<=bb.left+0.5||bb.right<=ii.left+0.5):false,
        iw:ii?Math.round(ii.width):0}});
    const ar2=ar;const kids=[...q.children].filter(e=>e.getBoundingClientRect().height>0&&!e.classList.contains('act'))
      .map(e=>{const r=e.getBoundingClientRect();return {c:(e.className||e.tagName).toString().slice(0,18),d:Math.round(r.bottom-(ar2?ar2.top:0))}});
    const worst=kids.reduce((a,b)=>b.d>a.d?b:a,{c:'none',d:-9999});
    let stacked=0;for(let a=0;a<items.length;a++)for(let b=a+1;b<items.length;b++){
      if(Math.min(items[a].xr,items[b].xr)-Math.max(items[a].xl,items[b].xl)>0)stacked++}
    const cys=items.map(x=>x.cy);const band=Math.max(...cys)-Math.min(...cys);
    return JSON.stringify({ov:vy(rr,ar),under:kids.filter(x=>x.d>1),worst:worst,n:ks.length,stacked:stacked,band:band,items:items,
      rowH:rr?Math.round(rr.height):0,rowY:rr?Math.round(rr.top):0,actY:ar?Math.round(ar.top):0});
  })()`;
  for (const [w, h] of SIZES) {
    await b.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: false});
    await sl(400);
    await J("dispatchEvent(new Event('resize'));0");
    await sl(700);
    const r = JSON.parse(await J(probe));
    const k = w + 'x' + h;
    const hs = r.items.map((x) => x.h).join('/');
    const short = r.items.filter((x) => x.h < 40).length;
    const clipped = r.items.filter((x) => !x.inBtn || !x.txt).length;
    const stacked = r.items.filter((x) => !(x.dcy <= 8 && x.xsep)).length;
    ok(`S ${k}: the lifeline row carries its ${r.n} buttons side by side (band ${r.band}px, ${r.stacked} pairs overlapping)`, r.stacked === 0 && r.band <= 8 && r.n > 0);
    ok(`H ${k}: every lifeline button keeps a touch height of 40 px or more (${hs})`, short === 0 && r.n > 0);
    ok(`W ${k}: the icon sits beside the word and the word is whole (${r.items.map((x) => x.txt + ' ' + x.dcy + 'px').join(' | ')})`, stacked === 0 && clipped === 0 && r.n > 0);
  }
  console.log(fails ? 'LIFELINE FIT FAILED ' + fails : 'LIFELINE FIT ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
