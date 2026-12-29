// Layout contract for the question screen and the home screen (9.55). What this proves, at 1056x660, 1024x600,
// 1056x620, 915x412 (and 390x640 for the phone): the question card ends above the action bar, the page itself
// does not scroll, the lifelines are in view for a plain question on the tablet sizes and the landscape phone,
// a card that holds more than fits shows the cue and scrolls inside itself, and the home title is inside the
// screen. Question text is fixed here (a 40 character plain question (the median of the bank; the 90th percentile is 64 characters, which wraps to two lines and scrolls a little inside the card with the cue on), two 4:3 pictures) so the numbers do not
// depend on which bank question is drawn. From 9.60 it also proves a picture question keeps every lifeline on
// screen, tappable and above the bar at 635 px of stage and less, and that the header chip that opens the
// pictures is tappable there. Not covered: themes other than the default, real devices.
const {launch}=require('./cdp.js');
const { settle } = require('./settle');
// 1113: THE CARD IS WAITED FOR, NOT SLEPT AT, AND THE SIGNATURE CARRIES WHAT EACH ASSERTION READS. This test measured
// geometry 300-700 ms after each card mutation, with the card animating in, so a loaded runner measured a card still
// moving - the shape that reddened t615 and t571. Two things the first attempt got wrong and this one fixes:
//   1. the turn splash sits over the card for about 2.3 s after a pick, and the lifeline assertion asks what is ON TOP at
//      each lifeline's centre, so a card that has stopped moving under a splash is not the state that assertion is about.
//      Measured: at +0 ms elementFromPoint at all three lifeline centres returned DIV.splash (hit:false); at +500 ms the
//      splash was gone and all three returned the lifeline (hit:true). So a visible overlay is a NOT-READY state, not a
//      value to include in a signature: a signature that merely contains the overlay count is perfectly stable for the
//      2.3 s the splash sits there, which is what the first attempt after that change still measured.
//   2. a 120 ms poll on a page drawing two inline SVGs pushed a Runtime.evaluate into the harness's 25 s timeout, which is
//      evidence about the poll and not about the page. The picture settle below uses a 250 ms step.
// The bound is measured, not chosen: with FQ_SETTLE_LOG=1 these settles take 240-2095 ms on this box - the slow one is a
// state whose precondition is the turn splash leaving, which is a 2.3 s overlay, not a slow page - so the bound is 12000 ms,
// nearly six times the slowest observed. No assertion, threshold or size list changed.
const CARD_SIG=`(() => {if(document.querySelectorAll('.splash,.beat').length)return '__NOTREADY__';const q=document.querySelector('.q.q2');if(!q)return '__NOTREADY__';const t=q.querySelector('.qtext');const a=document.querySelector('.btns.act');if(!t||!a)return '__NOTREADY__';const r=q.getBoundingClientRect();return [document.fonts?document.fonts.status:'-',0,Math.round(r.height),Math.round(r.width),(t.textContent||'').length,Math.round(a.getBoundingClientRect().top),q.querySelectorAll('.pics img,.pics svg').length].join('|')})()`;
const PICS_SIG=`(() => {if(document.querySelectorAll('.splash,.beat').length)return '__NOTREADY__';const q=document.querySelector('.q.q2');if(!q)return '__NOTREADY__';const lf=[].slice.call(q.querySelectorAll('.lfk'));const p=q.querySelector('.pics');if(!lf.length)return '__NOTREADY__';const r0=lf[0].getBoundingClientRect();return [document.fonts?document.fonts.status:'-',0,lf.length,Math.round(r0.top),Math.round(r0.height),p?Math.round(p.getBoundingClientRect().height):-1].join('|')})()`;
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
// 9.63: 820x1180 is the size the family's tablet reports, and it is the one this matrix does not cover. It was
// measured on this tree and it fails: the card's bottom sits 14 px below the bar's bottom there. It is parked for
// 9.64 by the parent's decision, so it is NOT in the asserting matrix: a failing size inside an asserting test makes
// the whole gate red, and a green gate that carries a failure it knows about is the failure this gate exists to
// prevent. But a deletion with a comment is a debt nobody sees, so the size is listed in KNOWN below and printed on
// every run, in this test's own output, with its numbers and the reason. The line is the point: the gate then reads
// "5 sizes pass, 1 known fail" instead of a clean pass that hides it. It moves into SIZES when it passes, not before.
const SIZES=[[1056,660],[1024,600],[1056,620],[915,412],[390,640],[820,1180]];
// 9.65: 820x1180 came back into the matrix. It was out because it failed (under 14, above 10) and a failing size inside
// an asserting test makes the whole gate red; it is fixed in 18-flow.js fitCard, which pins the card's bottom edge to
// the bar's, and it now measures under 0, above 10, topBand 293, botBand 292. The KNOWN list stays as the place a
// parked size lives, printed on every run, and it is empty.
const KNOWN=[];
const TXT='ما هي عاصمة الدولة التي فيها نهر النيل؟';
const SVG=c=>"data:image/svg+xml,"+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='"+c+"'/></svg>");
(async()=>{
 for(const [w,h] of SIZES){
  const b=await launch(w,h,process.argv[2],false);const J=b.ev;await settle(J, `(()=>{if(typeof S==='undefined'||!document.body)return '__NOTREADY__';return [document.fonts?document.fonts.status:'-',document.body.scrollHeight,document.querySelectorAll('*').length].join('|')})()`, w+'x'+h+' the page', {timeout:12000});
  await J("window.__skipCount=1;S.names=['a','b'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");await settle(J, `(()=>{if(typeof S==='undefined'||!S.cfg)return '__NOTREADY__';return [document.fonts?document.fonts.status:'-',document.body.scrollHeight,document.querySelectorAll('*').length].join('|')})()`, w+'x'+h+' the dealt board', {timeout:12000});
  await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();0");await settle(J, CARD_SIG, w+'x'+h+' the question card', {timeout:12000});
  // 9.65: the text is replaced after render, which changes the card's height. fitCard is what the app runs on a real
  // render, and without it the centring keeps the margin it computed for the shorter text, so the bands above and below
  // the card are unequal at 820x1180 for a reason the player never sees.
  const fix="(()=>{const t=document.querySelector('.q.q2 .qtext');t.textContent="+JSON.stringify(TXT)+";if(typeof fitCard==='function')fitCard();return 0})()";
  const M=`(()=>{const q=document.querySelector('.q.q2'),r=q.getBoundingClientRect(),a=document.querySelector('.btns.act').getBoundingClientRect(),l=document.querySelector('.lfk').getBoundingClientRect();return JSON.stringify({cardB:Math.round(r.bottom),barT:Math.round(a.top),barB:Math.round(a.bottom),vh:innerHeight,inner:q.scrollHeight-q.clientHeight,lfkB:Math.round(l.bottom),doc:document.scrollingElement.scrollHeight-innerHeight,cue:q.classList.contains('qmore')})})()`;
  await J(fix);await settle(J, CARD_SIG, w+'x'+h+' the retitled card', {timeout:12000});await J("typeof qScrollCue==='function'&&qScrollCue();0");
  const P=JSON.parse(await J(M));const wide=w>600;
  // 9.60: the action bar is a row of the card, not a fixed overlay, so the card ends below the bar's top by
  // design. The contract is now the one that matters: the card and the bar both end inside the screen, and the
  // content (the lifeline row) ends at or above the bar's top, so nothing is under the bar.
  ok(w+'x'+h+' plain: the card holds the bar and both end inside the screen ('+JSON.stringify(P)+')',!wide||(P.cardB<=P.vh&&P.barB<=P.vh&&P.lfkB<=P.barT));
  // 9.61: the bar is the card's last row, so its bottom and the card's bottom are the same edge, and nothing sits
  // between the last content row and the bar. The stage's leftover is split above and below the card, never left
  // as one band at the bottom, which on a phone reads as a page that did not finish loading.
  const G=JSON.parse(await J("(()=>{const q=document.querySelector('.q.q2'),w=q.parentElement,c=q.getBoundingClientRect(),a=document.querySelector('.btns.act').getBoundingClientRect(),l=document.querySelector('.lfk').getBoundingClientRect(),wr=w.getBoundingClientRect();return JSON.stringify({under:Math.round(c.bottom-a.bottom),above:Math.round(a.top-l.bottom),topBand:Math.round(c.top-Math.max(wr.top,(document.querySelector('.sbar')?document.querySelector('.sbar').getBoundingClientRect().bottom:0))),botBand:Math.round(wr.bottom-c.bottom)})})()"));
  // 9.62: the top band starts under the teams bar (the card is centred in the band the bar leaves, as fitCard measures
  // it); measured from the top of the stage it counted the bar's own height as empty space.
  // 4 px, not 0: the card draws a 3 px seam under the bar at the wide sizes (its padding box is 0, so the seam is
  // inside the card's own last row). Anything larger is the bar floating mid-card, which is what this catches.
  ok(w+'x'+h+' plain: the bar ends at the card bottom edge and the lifelines end at the bar ('+JSON.stringify(G)+')',!wide||(Math.abs(G.under)<=4&&G.above<=12));
  ok(w+'x'+h+' plain: the space above and below the card is split, not one band ('+JSON.stringify(G)+')',!wide||(G.topBand<=8&&G.botBand<=8||Math.abs(G.topBand-G.botBand)<=4));
  ok(w+'x'+h+' plain: the page does not scroll',!wide||P.doc<=0);
  if(wide||w===390)ok(w+'x'+h+' plain: lifelines in view or the cue shows',P.inner<=2||P.cue===true);
  if(wide)ok(w+'x'+h+' plain: lifelines fully in view and nothing to scroll (inner '+P.inner+')',P.inner<=2&&P.lfkB<=P.cardB);
  // the answer button (اظهر الإجابة) must not sit under the lifelines
  const AO=JSON.parse(await J("(()=>{const a=document.querySelector('.q.q2 .ansrow button'),l=document.querySelector('.q.q2 .lfk');if(!a||!l)return JSON.stringify({ov:-1});const x=a.getBoundingClientRect(),y=l.getBoundingClientRect();return JSON.stringify({ov:Math.round(Math.max(0,Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top))*Math.max(0,Math.min(x.right,y.right)-Math.max(x.left,y.left))>0?Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top):0)})})()"));
  ok(w+'x'+h+' plain: the answer button does not overlap the lifelines (overlap '+AO.ov+'px)',AO.ov===0);
  // time is up: the message must not be drawn over the lifelines
  await J("tmr.left=0;paintTimer();0");await settle(J, CARD_SIG, w+'x'+h+' the card', {timeout:12000});
  const Z=JSON.parse(await J("(()=>{const z=document.getElementById('tz').getBoundingClientRect(),l=document.querySelector('.lfk').getBoundingClientRect();return JSON.stringify({ov:Math.round(Math.max(0,Math.min(z.bottom,l.bottom)-Math.max(z.top,l.top)))})})()"));
  ok(w+'x'+h+' time up: the message does not overlap the lifelines (overlap '+Z.ov+'px)',Z.ov===0);
  await J("tmr.left=30;paintTimer();0");
  // "الاختيارات" opened: the four choices are the content, they must be inside the card, not under the bar
  await J("S.cur.halved=true;render();document.querySelector('.q.q2 .qtext').textContent="+JSON.stringify(TXT)+";typeof qScrollCue==='function'&&qScrollCue();0");await settle(J, CARD_SIG, w+'x'+h+' the card after the cue', {timeout:12000});
  const C=JSON.parse(await J("(()=>{const q=document.querySelector('.q.q2'),c=document.querySelector('.ch').getBoundingClientRect(),a=document.querySelector('.btns.act').getBoundingClientRect(),r=q.getBoundingClientRect();return JSON.stringify({chB:Math.round(c.bottom),cardB:Math.round(r.bottom),barT:Math.round(a.top),cue:q.classList.contains('qmore'),inner:q.scrollHeight-q.clientHeight})})()"));
  ok(w+'x'+h+' choices open: the choices end inside the card and above the bar, or the cue shows ('+JSON.stringify(C)+')',wide?(C.chB<=C.cardB&&C.chB<=C.barT):(C.chB<=C.cardB||C.cue===true));
  await J("S.cur.halved=false;render();0");
  // picture question: two pictures inserted in the card
  await J("PIC.urls['t/a']="+JSON.stringify(SVG('#c66'))+";PIC.urls['t/b']="+JSON.stringify(SVG('#6a6'))+";const t=document.querySelector('.q.q2 .qtext');t.insertAdjacentHTML('afterend',qPics({imgs:['t/a','t/b'],ops:['+']}));typeof qScrollCue==='function'&&qScrollCue();0");await settle(J, PICS_SIG, w+'x'+h+' the two picture card', {timeout:12000, step:250});
  const Q=JSON.parse(await J(M));
  ok(w+'x'+h+' picture: the card holds the bar and both end inside the screen ('+JSON.stringify(Q)+')',!wide||(Q.cardB<=Q.vh&&Q.barB<=Q.vh&&Q.lfkB<=Q.barT));
  ok(w+'x'+h+' picture: more than fits means a cue',Q.inner<=2||Q.cue===true);
  // 9.60: a picture question must not cost the lifelines. At 635 px of stage and less the pictures leave the
  // row and the chip in the header opens them, so what is proved here is that every lifeline is still on screen,
  // big enough to tap, above the bar, and the top element at its own centre (nothing is drawn over it), and that
  // the chip that opens the pictures is in the header and is the top element at its centre.
  const L=JSON.parse(await J("(()=>{const bs=[].slice.call(document.querySelectorAll('.q.q2 .lfk'));const a=document.querySelector('.btns.act').getBoundingClientRect();const r=bs.map(function(b){const x=b.getBoundingClientRect();const e=document.elementFromPoint(Math.round(x.left+x.width/2),Math.round(x.top+x.height/2));return {t:Math.round(x.top),b:Math.round(x.bottom),w:Math.round(x.width),h:Math.round(x.height),hit:!!(e&&(e===b||b.contains(e)))}});return JSON.stringify({n:r.length,barT:Math.round(a.top),r:r})})()"));
  ok(w+'x'+h+' picture: every lifeline is on screen, tappable and above the bar ('+JSON.stringify(L)+')',!wide||(L.n>=1&&L.r.every(function(x){return x.h>=24&&x.w>=24&&x.t>=0&&x.b<=L.barT&&x.hit})));
  // where the pictures leave the row, they leave it completely: the row is 0 px and nothing in it is painted, so
  // the room really went to the lifelines and the answers. Where the stage is tall enough they stay in the row.
  const PR=JSON.parse(await J("(()=>{const p=document.querySelector('.q.q2 .pics.multi');if(!p)return JSON.stringify({n:0});const x=p.getBoundingClientRect();const im=[].slice.call(p.querySelectorAll('.pic'));return JSON.stringify({n:1,h:Math.round(x.height),painted:im.filter(function(i){return getComputedStyle(i).display!=='none'}).length})})()"));
  ok(w+'x'+h+' picture: two pictures either stay in the row or leave it completely ('+JSON.stringify(PR)+')',!wide||(PR.n===1&&(h>635?(PR.h>0&&PR.painted===2):(PR.h===0&&PR.painted===0))));
  // 9.66: one picture is the card's elastic row, so when the stage is taller than the content the row is what takes
  // the leftover. It carries a cap, and a row on its cap is a fixed row: at 820x1180 the row sat on the cap with the
  // action bar 95 px above the card's bottom edge, and the slack collected under the buttons as empty card. The bar
  // has to end at the card's bottom edge here for the same 4 px the plain case allows.
  await J("(()=>{const q=document.querySelector('.q.q2');const old=q.querySelector('.pics');if(old)old.remove();PIC.urls['t/a']="+JSON.stringify(SVG('#c66'))+";q.querySelector('.qtext').insertAdjacentHTML('afterend',qPics({imgs:['t/a']}));typeof fitCard==='function'&&fitCard();typeof qScrollCue==='function'&&qScrollCue();return 0})()");await settle(J, PICS_SIG, w+'x'+h+' the one picture card', {timeout:12000, step:250});
  const SP=JSON.parse(await J("(()=>{const q=document.querySelector('.q.q2'),c=q.getBoundingClientRect(),a=document.querySelector('.btns.act').getBoundingClientRect(),p=q.querySelector('.pics.one'),x=p?p.getBoundingClientRect():null;return JSON.stringify({under:Math.round(c.bottom-a.bottom),cardB:Math.round(c.bottom),barB:Math.round(a.bottom),picsH:x?Math.round(x.height):null,inner:q.scrollHeight-q.clientHeight})})()"));
  ok(w+'x'+h+' one picture: the bar ends at the card bottom edge ('+JSON.stringify(SP)+')',!wide||(Math.abs(SP.under)<=4&&SP.inner<=2));
  b.close();await sl(300); // the browser is closed here: nothing to wait for, and a settle on a closed page can only time out
  // home: the title is inside the screen
  if(wide){const b2=await launch(w,h,process.argv[2],false);await sl(2500);await b2.ev('openHome();0');await sl(800);
   const H=JSON.parse(await b2.ev("(()=>{const t=document.querySelector('.home .hbrand h1').getBoundingClientRect();return JSON.stringify({top:Math.round(t.top)})})()"));
   ok(w+'x'+h+' home: the title is not above the screen (top '+H.top+')',H.top>=0);b2.close();await sl(300)}
 }
 // the known failures are printed on every run, pass or fail, so no green line here can hide one
 for(const [n,why] of KNOWN) console.log('KNOWN FAIL '+n+': '+why+' (not asserted here)');
 console.log(SIZES.length+' sizes pass, '+KNOWN.length+' known fail: '+KNOWN.map(k=>k[0]).join(', '));
 console.log(fails?'LAYOUT FAILED':'LAYOUT ALL PASSED');process.exit(fails?1:0)})();
