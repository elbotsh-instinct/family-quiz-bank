// t590: the four visible defects fixed in 9.81, one case each, at a phone and a tablet size.
//
//   A  the hint opens inside the scrolling middle. A player who taps تلميح must see the hint, not a card that did not
//      move. The assertion is the hint's own box inside the middle's visible box after the tap; a middle with room
//      must not scroll at all.
//   B  a toast is one message in one place. The island is the copy a player reads; the big .fx copy painted over the
//      team names and the score (30 px of the 38 px name line at 360x640), so it must not be drawn while the island
//      exists, and no toast may overlap the team names.
//   C  the four answer bars carry one accent. Four colours read as four verdicts where red is غلط and green is صح,
//      and one theme painted an option with its own bad colour. The accent must also not BE the bad or the good colour.
//   D  the screen behind «لعبة جديدة» says what it asks: where the questions come from, not «نلعب إزاي؟».
//
//   node t590.js <dist/index.html>
const fs = require('fs');
const crypto = require('crypto');
const {launch: launch0} = require('./cdp.js');
const launch = async (...a) => {
  for (let i = 0; i < 4; i++) {
    try { return await launch0(...a); } catch (e) { await new Promise((r) => setTimeout(r, 1500)); }
  }
  return launch0(...a);
};
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5);
let fails = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };

const LONG = 'سؤال طويل للقياس بياخد كذا سطر على شاشة الموبايل عشان نشوف التلميح بيروح فين لما الكارت يبقى مليان كلام وأربع اختيارات والصفوف اللي تحت مثبتة في مكانها ومش بتتحرك خالص مع أي حاجة';
const HINT = 'التلميح هنا طويل شوية عشان يبان على الشاشة الصغيرة وياخد سطرين على الأقل تحت الاختيارات';
const CH = ['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];

const SETUP = `(()=>{window.__skipCount=1;
 (()=>{const b=[...document.querySelectorAll("#home button")].find(x=>/لعبة جديدة/.test(x.textContent||""));if(b)b.click();})();
 sample();S.names=['فريق الصقور','فريق النمور'];start();
 const q=S.bank[S.turn][0][0];
 q.q=${JSON.stringify(LONG)};q.a='الجواب الصح';q.ex='';q.ch=${JSON.stringify(CH)};
 q.hint=${JSON.stringify(HINT)};q.imgs=[];q.ialt=[];q.cat=0;q.d=1;
 S.view='board';pick(0,0);S.cur.halved=true;render();
 document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());return 0})()`;

// 9.81: the card itself is the scroller on this structure, so the visible box is the card and the fade is gone with
// the withdrawn restructure. What this measures is the thing the player needs: after the tap the hint box is inside
// the part of the card that is on the screen.
const HINTM = `(()=>{const q=document.querySelector("html[data-view='q'] .q.q2");const hb=q&&q.querySelector('.hintbox');
 if(!q||!hb)return JSON.stringify({no:1});
 const r=hb.getBoundingClientRect(),m=q.getBoundingClientRect();
 return JSON.stringify({inside:r.top>=m.top-1&&r.bottom<=m.bottom+1,top:Math.round(q.scrollTop),
 hid:q.scrollHeight-q.clientHeight,
 hint:[Math.round(r.top),Math.round(r.bottom)],mid:[Math.round(m.top),Math.round(m.bottom)]})})()`;

const BARS = `(()=>{const d=[...document.querySelectorAll('.ch > div')];
 const tk=getComputedStyle(document.documentElement);
 const bad=[tk.getPropertyValue('--fq-bad').trim(),tk.getPropertyValue('--fq-bad-2').trim()].filter(Boolean);
 const good=[tk.getPropertyValue('--fq-ok').trim(),tk.getPropertyValue('--fq-ok-2').trim()].filter(Boolean);
 const cv=(h)=>{const d=document.createElement('div');d.style.color=h;document.body.appendChild(d);const c=getComputedStyle(d).color;d.remove();return c};
 return JSON.stringify({n:d.length,cols:d.map(e=>getComputedStyle(e).borderInlineStartColor),bad:bad.map(cv),good:good.map(cv)})})()`;

const TOAST = `(()=>{const f=document.querySelector('.fx');const ist=document.getElementById('ist');
 const el=[...document.querySelectorAll('body *')].find(e=>/فريق الصقور/.test(e.textContent||'')&&e.children.length===0);
 const tr=el?el.getBoundingClientRect():null,fr=f?f.getBoundingClientRect():null;
 const ov=(a,c)=>a&&c?Math.max(0,Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)):0;
 return JSON.stringify({fx:!!f,overlap:Math.round(ov(fr,tr)),island:ist?ist.textContent.slice(0,24):null})})()`;

(async () => {
  const b = await launch(390, 844, PAGE, true);
  const J = b.ev;
  await sl(1500);
  for (const [W, H] of [[360, 640], [390, 844], [820, 1180]]) {
    await b.send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: 2, mobile: true});
    await sl(250);
    await J(SETUP);
    await sl(500);
    const bars = JSON.parse(await J(BARS));
    const one = bars.n === 4 && new Set(bars.cols).size === 1;
    const verdict = bars.bad.includes(bars.cols[0]) || bars.good.includes(bars.cols[0]);
    ok(W + 'x' + H + ': the four answer bars carry one accent and it is not the good or the bad colour (' + bars.cols.join(' ') + ' against bad ' + bars.bad.join(',') + ' and good ' + bars.good.join(',') + ')', one && !verdict);
    const before = JSON.parse(await J(HINTM));
    await J('useHint();0');
    await sl(450);
    const after = JSON.parse(await J(HINTM));
    ok(W + 'x' + H + ': after tapping the hint the hint box is inside the visible middle (' + JSON.stringify(after) + ')', !after.no && after.inside === true);
    ok(W + 'x' + H + ': the card scroll stays inside its own range (' + after.top + ' of ' + after.hid + ' px)', after.top >= 0 && after.top <= after.hid + 1);
    await J("toast('اتحفظت نسخة احتياطية');0");
    await sl(150);
    const t = JSON.parse(await J(TOAST));
    ok(W + 'x' + H + ': a toast is one message and it does not paint over the team names (fx ' + t.fx + ', overlap ' + t.overlap + ' px, island "' + t.island + '")', t.fx === false && t.overlap === 0);
    await J('fHome();0');
    await sl(200);
    // 9.82: a click followed by one fixed 400 ms read measures the machine's mood, not the screen. On a loaded box
    // the flow screen was drawn a little later than 400 ms, the read found no heading, and the test reported "none"
    // as if the wording were wrong. The frozen 9.81 page (74eb19d9) failed this line on 1 of 2 runs, and on 9.82 it
    // failed at a different size each run. Poll for the heading (up to 2.4 s) and judge what it says; only a heading
    // that never arrives is a failure.
    await J(`(()=>{const x=[...document.querySelectorAll('#home button')].find(e=>/لعبة جديدة/.test(e.textContent||''));if(x)x.click();return 0})()`);
    let title = 'none';
    for (let i = 0; i < 20; i++) {
      title = await J(`(()=>{const h=document.querySelector('.fhead h2');return h&&h.textContent?h.textContent.trim():'none'})()`);
      if (title !== 'none') break;
      await sl(120);
    }
    ok(W + 'x' + H + ': the screen behind «لعبة جديدة» asks where the questions come from (title "' + title + '")', title !== 'نلعب إزاي؟' && title !== 'none' && /منين|من فين|مصدر/.test(title));
  }
  console.log(fails ? 't590 FAILED ' + fails : 't590 PASSED');
  process.exit(fails ? 1 : 0);
})();
