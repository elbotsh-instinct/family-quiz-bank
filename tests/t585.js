// t585: the hint box has a fixed ceiling, and a longer hint scrolls inside it (9.80).
//
// The defect: the hint box grew with the hint. A 5-line hint at 320x568 pushed the lifeline row 71 px under the act row,
// an 8-line one 92 px at 360x640. The rule: the box holds at most 4 lines at 640 px of height and above, 3 below, and
// scrolls inside itself past that. So the card's height and the place of the lifeline row do not depend on how long a
// hint is once it is longer than the cap.
//
// What this proves, at 320x568, 360x640 and 412x640 in a headless browser, with this test's own text: (1) a hint of about 20 lines and one of about 50 lines give the same box height, equal to the cap and no taller; a one-word hint gives a shorter
// box (a short hint is not padded out); (2) the lifeline row is in the same place with the 8x and the 20x hint; (3) the
// longer hint really scrolls inside its box with a touch swipe (box scrollTop grows) and the card's own scroll does not
// take the gesture (card scrollTop is unchanged); (4) the last line fades while there is more to read and the fade is
// gone at the end. What it cannot prove: how a real finger and a real browser chain scroll between nested boxes (the
// swipe is a devtools touch gesture), or any font other than the one the page ships.
//
//   node t585.js <dist/index.html>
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
const W='بتعملها الصبح وبتخلي وشك صاحي وبتحسسك بالانتعاش قبل أي حاجة تانية في اليوم وكمان بتخلي الواحد يبقى جاهز للشغل';
const hint=n=>Array.from({length:n},(_,i)=>W).join(' ');
const OWN={q:'إيه أسرع حاجة بتعملها الصبح قبل ما تنزل من البيت؟',ch:['أغسل وشي','أشرب شاي','ألبس','أفتح'],a:'أغسل وشي'};
const M=`(()=>{const q=document.querySelector('.q.q2');const bx=q.querySelector('.hintbox');const lf=q.querySelector('.lfrow');const a=q.querySelector('.btns.act');
  if(!bx)return JSON.stringify({none:1});const r=bx.getBoundingClientRect();const cs=getComputedStyle(bx);
  const lh=parseFloat(cs.lineHeight);
  return JSON.stringify({h:Math.round(r.height),sh:bx.scrollHeight,ch:bx.clientHeight,lh:Math.round(lh*10)/10,pad:parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom)+parseFloat(cs.borderTopWidth)+parseFloat(cs.borderBottomWidth),
    lfBot:lf?Math.round(lf.getBoundingClientRect().bottom):0,actTop:Math.round(a.getBoundingClientRect().top),more:bx.classList.contains('hmore'),bst:bx.scrollTop,qst:q.scrollTop,cx:Math.round(r.left+r.width/2),cy:Math.round(r.top+r.height/2)})})()`;
const swipe=async(b,x,y,dy)=>{
  const steps=8;
  await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=steps;i++){await b.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+Math.round(dy*i/steps)}]});await sl(16)}
  await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await sl(60);
};
(async()=>{
  const b=await launch(390,844,PAGE,true);const J=b.ev;await sl(1500);
  await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();0");
  await sl(300);
  for(const [w,h] of [[320,568],[360,640],[412,640]]){
    await b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await sl(200);
    const R={};
    for(const n of [0,1,2,8,20]){
      const O=Object.assign({},OWN,{hint:n===0?'تلميح':hint(n)});
      await J('S.view="board";S.bank[0][4][2]=Object.assign({},S.bank[0][4][2],'+JSON.stringify(O)+');S.used[0][4][2]=false;S.turn=0;pick(4,2);0');
      await sl(350);
      await J("S.cur.hint=true;render();document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());dispatchEvent(new Event('resize'));0");
      await sl(600);
      R[n]=JSON.parse(await J(M));
    }
    const k=w+'x'+h;const cap=(h>=640?4:3);const r8=R[8],r20=R[20],r0=R[0];
    ok(`H ${k}: the box exists in every state`,!r8.none&&!r20.none&&!r0.none);
    if(r8.none)continue;
    ok(`H ${k}: the line height is measured (${r8.lh} px) and the box is capped at ${cap} lines (8x hint ${r8.h} px = ${cap} x ${r8.lh} + ${r8.pad} = ${Math.round(cap*r8.lh+r8.pad)})`,Math.abs(r8.h-(cap*r8.lh+r8.pad))<=2);
    ok(`H ${k}: a hint repeated 8 times and one repeated 20 times give the same box (${r8.h} and ${r20.h} px)`,r8.h===r20.h);
    ok(`H ${k}: a one-word hint gives a shorter box (${r0.h} px), so a short hint is not padded out`,r0.h<r8.h);
    ok(`H ${k}: the lifeline row is in the same place with the 8x and the 20x hint (bottom ${r8.lfBot} and ${r20.lfBot})`,r8.lfBot===r20.lfBot);
    ok(`H ${k}: the long hint scrolls inside its box (scroll height ${r20.sh} over client ${r20.ch}) and shows the fade (${r20.more})`,r20.sh>r20.ch+4&&r20.more);
    // the touch swipe, upward, on the box
    await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    await swipe(b,r20.cx,r20.cy,-60);
    await sl(500);
    const after=JSON.parse(await J(M));
    ok(`H ${k}: a touch swipe on the box scrolls the box (scrollTop ${r20.bst} -> ${after.bst})`,after.bst>r20.bst+5);
    ok(`H ${k}: the card's own scroll did not take the swipe (card scrollTop ${r20.qst} -> ${after.qst})`,after.qst===r20.qst);
    for(let i=0;i<40;i++)await swipe(b,r20.cx,r20.cy,-120);
    await sl(500);
    const end=JSON.parse(await J(M));
    ok(`H ${k}: at the end of the hint the fade is gone (scrollTop ${end.bst} of ${end.sh-end.ch}, fade ${end.more})`,end.bst>=end.sh-end.ch-2&&!end.more);
    await b.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    console.log('   '+k+' box heights (0 = one word, N = the hint text repeated N times): '+[0,1,2,8,20].map(n=>n+':'+R[n].h).join(' ')+'; lifeline bottom '+r8.lfBot+' vs act top '+r8.actTop);
  }
  console.log(fails?'HINT CAP FAILED '+fails:'HINT CAP ALL PASSED');
  process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t585 crashed: '+((e&&e.message)||e));process.exit(1)});
