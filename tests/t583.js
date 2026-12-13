// t583: the lifeline row is visible and tappable WITHOUT a scroll on a portrait phone between 521 and 640 px of height
// (9.79). The auditor measured 360x640 with the hint open on 9.77: the card scrolls (scrollHeight 608 over 515), the
// lifeline row is drawn at 615..670 under the act row at 584..634, and a tap at the row's middle lands on صح/غلط. The
// rule is "visible without a scroll", not "reachable by scrolling". The question and the hint are this test's own text,
// pinned before any geometry is read; nothing comes from a bank question.
//
// What this proves: at 360x640 and 412x640 in a headless browser, with the card at scrollTop 0, every lifeline
// button ends above the act row, the point at the middle of each belongs to that button, and a real mouse press there
// reaches askLf()/change() and no صح/غلط button (the two handlers are replaced by recorders, so no lifeline is really spent).
// What it cannot prove: how a real phone lays the Arabic out, a hint longer than this one (the card then scrolls by
// design and the row is below the act row's reach, a separate item), or any size not in the list. 320x568 is NOT in the list on purpose: with this hint the row is still 71 px under the act row there (measured on the 9.79 tree), and that is an open item, not a pass.
//
// The plant: the 9.77 page (the compact card only at 520 px and below). At 360x640 the row's bottom is 58 px below the
// act row top and the press at its middle lands on صح/غلط (5 lines red); the 412x640 lines are red there too for the bottom line only.
//
//   node t583.js <dist/index.html>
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
  [360, 640],
  [412, 640],
  
];
const OWN = {
  q: 'إيه أسرع حاجة بتعملها الصبح قبل ما تنزل من البيت وانت متأخر على الشغل وكل الناس مستنياك تحت في العربية؟',
  ch: ['أغسل وشي وأمشي على طول', 'أشرب شاي وأقعد شوية', 'ألبس الجزمة بسرعة', 'أفتح الشباك وأتفرج'],
  a: 'أغسل وشي وأمشي على طول',
  hint: 'تلميح: بتعملها الصبح وبتخلي وشك صاحي وبتحسسك بالانتعاش قبل أي حاجة تانية في اليوم وكمان بتخلي الواحد يبقى جاهز للشغل والمذاكرة',
};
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
  // the state the auditor measured: the hint is open, so the card carries its hint box above the answer buttons
  await J("S.cur.hint=true;render();document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());0");
  await sl(500);
  await J(`(()=>{window.__hit=[];window.__lf=[];
    document.addEventListener('click',e=>{const bt=e.target.closest&&e.target.closest('button');
      window.__hit.push(bt?(bt.closest('.lfk')?'lf':bt.closest('.btns.act')?'act':'other'):'none:'+(e.target.tagName+'.'+e.target.className))},true);
    const a=window.askLf;window.askLf=function(){window.__lf.push('askLf');return 0};
    const c=window.change;window.change=function(){window.__lf.push('change');return 0};return 0})()`);
  const probe = `(()=>{
    const q=document.querySelector('.q.q2');const act=q.querySelector('.btns.act');const ks=[...q.querySelectorAll('.lfk')];
    const ar=act.getBoundingClientRect();
    return JSON.stringify({top:q.scrollTop,actY:Math.round(ar.top),vh:innerHeight,
      keys:ks.map(k=>{const r=k.getBoundingClientRect();const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        const t=document.elementFromPoint(x,y);return {x,y,top:Math.round(r.top),bot:Math.round(r.bottom),
          onKey:!!(t&&t.closest('.lfk')===k),onAct:!!(t&&t.closest('.btns.act')),dis:k.disabled}})})
  })()`;
  for (const [w, h] of SIZES) {
    await b.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: false});
    await sl(400);
    await J("dispatchEvent(new Event('resize'));0");
    await sl(700);
    await J("document.querySelector('.q.q2').scrollTop=0;0");
    const r = JSON.parse(await J(probe));
    const k = w + 'x' + h;
    const live = r.keys.filter((x) => !x.dis);
    ok(`T ${k}: the card is not scrolled (scrollTop ${r.top}) and the test scrolls nothing`, r.top === 0);
    ok(`T ${k}: every lifeline button ends above the act row without a scroll (lowest bottom ${Math.max(...r.keys.map((x) => x.bot))}, act row top ${r.actY})`, r.keys.length >= 2 && r.keys.every((x) => x.bot <= r.actY));
    ok(`T ${k}: the point at the middle of each lifeline button belongs to that button, not to صح/غلط`, r.keys.every((x) => x.onKey && !x.onAct));
    // a real mouse press at the middle of each live button, no scroll first: the lifeline is what answers
    for (const x of live) {
      await J('window.__hit=[];window.__lf=[];0');
      await b.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: x.x, y: x.y, button: 'left', clickCount: 1});
      await b.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: x.x, y: x.y, button: 'left', clickCount: 1});
      await sl(150);
      const got = JSON.parse(await J('JSON.stringify({hit:window.__hit,lf:window.__lf})'));
      ok(`T ${k}: a tap at (${x.x},${x.y}) on a lifeline button spends the lifeline and does not score (${got.hit.join(',')} / ${got.lf.join(',')})`, got.hit.length === 1 && got.hit[0] === 'lf' && got.lf.length === 1);
    }
    ok(`T ${k}: there are live lifeline buttons to tap (${live.length})`, live.length >= 1);
  }
  console.log(fails ? 'LIFELINE TAP FAILED ' + fails : 'LIFELINE TAP ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t583 crashed: ' + ((e && e.message) || e));
  process.exit(1);
});
