// t584: the card follows the viewport when the viewport changes and nothing is drawn again (9.80).
//
// The case: a tablet or phone turned mid-question, or a window resized. The card is drawn at 390x844 with the hint
// open (716 px tall), the viewport becomes 360x640, and no render() is called. The card must follow: its bottom stays
// inside the viewport and the act row (صح/غلط) is on the screen. The page's own resize handler runs fitCard(), so
// whatever that leaves behind is what a player sees. The question and the hint are this test's own text.
//
// What this proves: in a headless browser whose size is changed through the devtools protocol, in two directions
// (844 tall to 640 tall, and 640 tall to 844 tall), for a card that is not scrolled. What it cannot prove: that a
// real device's rotation delivers the same events in the same order (a real rotation also changes innerWidth, and
// orientationchange fires first on some browsers); it is an emulated resize.
//
//   node t584.js <dist/index.html>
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
const OWN={q:'إيه أسرع حاجة بتعملها الصبح قبل ما تنزل من البيت وانت متأخر على الشغل وكل الناس مستنياك تحت في العربية؟',ch:['أغسل وشي وأمشي على طول','أشرب شاي وأقعد شوية','ألبس الجزمة بسرعة','أفتح الشباك وأتفرج'],a:'أغسل وشي وأمشي على طول',
  hint:'تلميح: بتعملها الصبح وبتخلي وشك صاحي وبتحسسك بالانتعاش قبل أي حاجة تانية في اليوم وكمان بتخلي الواحد يبقى جاهز للشغل والمذاكرة وكمان بتخلي الواحد يبقى جاهز للشغل والمذاكرة'};
const M=`(()=>{const q=document.querySelector('.q.q2');const a=q.querySelector('.btns.act').getBoundingClientRect();const r=q.getBoundingClientRect();
  return JSON.stringify({vh:innerHeight,top:Math.round(r.top),bot:Math.round(r.bottom),h:Math.round(r.height),actBot:Math.round(a.bottom),min:q.style.minHeight,mt:q.style.marginBlockStart})})()`;
(async()=>{
  const b=await launch(390,844,PAGE,true);const J=b.ev;await sl(1500);
  await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();0");
  await sl(300);
  await J('S.bank[0][4][2]=Object.assign({},S.bank[0][4][2],'+JSON.stringify(OWN)+');S.used[0][4][2]=false;S.turn=0;pick(4,2);0');
  await sl(600);
  await J("S.cur.hint=true;render();document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());0");await sl(600);
  const steps=[[390,844],[360,640],[390,844],[360,640]];
  for(const [w,h] of steps){
    await b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
    await sl(300);await J("dispatchEvent(new Event('resize'));0");await sl(900);
    const m=JSON.parse(await J(M));
    ok(`R ${w}x${h}: with no re-draw the card's bottom is inside the viewport (card ${m.top}-${m.bot} of ${m.vh}, height ${m.h}, inline min-height '${m.min}')`,m.bot<=m.vh+1);
    ok(`R ${w}x${h}: the act row ends inside the viewport (act row bottom ${m.actBot} of ${m.vh})`,m.actBot<=m.vh+1);
  }
  console.log(fails?'CARD RESIZE FAILED '+fails:'CARD RESIZE ALL PASSED');
  process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t584 crashed: '+((e&&e.message)||e));process.exit(1)});
