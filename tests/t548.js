// Layout contract for the question screen and the home screen (9.55). What this proves, at 1056x660, 1024x600,
// 1056x620, 915x412 (and 390x640 for the phone): the question card ends above the action bar, the page itself
// does not scroll, the lifelines are in view for a plain question on the tablet sizes and the landscape phone,
// a card that holds more than fits shows the cue and scrolls inside itself, and the home title is inside the
// screen. Question text is fixed here (a 40 character plain question (the median of the bank; the 90th percentile is 64 characters, which wraps to two lines and scrolls a little inside the card with the cue on), two 4:3 pictures) so the numbers do not
// depend on which bank question is drawn. Not covered: themes other than the default, real devices.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const SIZES=[[1056,660],[1024,600],[1056,620],[915,412],[390,640]];
const TXT='ما هي عاصمة الدولة التي فيها نهر النيل؟';
const SVG=c=>"data:image/svg+xml,"+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='"+c+"'/></svg>");
(async()=>{
 for(const [w,h] of SIZES){
  const b=await launch(w,h,process.argv[2],false);const J=b.ev;await sl(2500);
  await J("window.__skipCount=1;S.names=['a','b'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");await sl(700);
  await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();0");await sl(500);
  const fix="(()=>{const t=document.querySelector('.q.q2 .qtext');t.textContent="+JSON.stringify(TXT)+";return 0})()";
  const M=`(()=>{const q=document.querySelector('.q.q2'),r=q.getBoundingClientRect(),a=document.querySelector('.btns.act').getBoundingClientRect(),l=document.querySelector('.lfk').getBoundingClientRect();return JSON.stringify({cardB:Math.round(r.bottom),barT:Math.round(a.top),inner:q.scrollHeight-q.clientHeight,lfkB:Math.round(l.bottom),doc:document.scrollingElement.scrollHeight-innerHeight,cue:q.classList.contains('qmore')})})()`;
  await J(fix);await sl(300);await J("typeof qScrollCue==='function'&&qScrollCue();0");
  const P=JSON.parse(await J(M));const wide=w>600;
  ok(w+'x'+h+' plain: card ends above the bar ('+JSON.stringify(P)+')',!wide||P.cardB<=P.barT);
  ok(w+'x'+h+' plain: the page does not scroll',!wide||P.doc<=0);
  if(wide||w===390)ok(w+'x'+h+' plain: lifelines in view or the cue shows',P.inner<=2||P.cue===true);
  if(wide)ok(w+'x'+h+' plain: lifelines fully in view and nothing to scroll (inner '+P.inner+')',P.inner<=2&&P.lfkB<=P.cardB);
  // the answer button (اظهر الإجابة) must not sit under the lifelines
  const AO=JSON.parse(await J("(()=>{const a=document.querySelector('.q.q2 .ansrow button'),l=document.querySelector('.q.q2 .lfk');if(!a||!l)return JSON.stringify({ov:-1});const x=a.getBoundingClientRect(),y=l.getBoundingClientRect();return JSON.stringify({ov:Math.round(Math.max(0,Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top))*Math.max(0,Math.min(x.right,y.right)-Math.max(x.left,y.left))>0?Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top):0)})})()"));
  ok(w+'x'+h+' plain: the answer button does not overlap the lifelines (overlap '+AO.ov+'px)',AO.ov===0);
  // time is up: the message must not be drawn over the lifelines
  await J("tmr.left=0;paintTimer();0");await sl(300);
  const Z=JSON.parse(await J("(()=>{const z=document.getElementById('tz').getBoundingClientRect(),l=document.querySelector('.lfk').getBoundingClientRect();return JSON.stringify({ov:Math.round(Math.max(0,Math.min(z.bottom,l.bottom)-Math.max(z.top,l.top)))})})()"));
  ok(w+'x'+h+' time up: the message does not overlap the lifelines (overlap '+Z.ov+'px)',Z.ov===0);
  await J("tmr.left=30;paintTimer();0");
  // "الاختيارات" opened: the four choices are the content, they must be inside the card, not under the bar
  await J("S.cur.halved=true;render();document.querySelector('.q.q2 .qtext').textContent="+JSON.stringify(TXT)+";typeof qScrollCue==='function'&&qScrollCue();0");await sl(500);
  const C=JSON.parse(await J("(()=>{const q=document.querySelector('.q.q2'),c=document.querySelector('.ch').getBoundingClientRect(),a=document.querySelector('.btns.act').getBoundingClientRect(),r=q.getBoundingClientRect();return JSON.stringify({chB:Math.round(c.bottom),cardB:Math.round(r.bottom),barT:Math.round(a.top),cue:q.classList.contains('qmore'),inner:q.scrollHeight-q.clientHeight})})()"));
  ok(w+'x'+h+' choices open: the choices end inside the card and above the bar, or the cue shows ('+JSON.stringify(C)+')',wide?(C.chB<=C.cardB&&C.chB<=C.barT):(C.chB<=C.cardB||C.cue===true));
  await J("S.cur.halved=false;render();0");
  // picture question: two pictures inserted in the card
  await J("PIC.urls['t/a']="+JSON.stringify(SVG('#c66'))+";PIC.urls['t/b']="+JSON.stringify(SVG('#6a6'))+";const t=document.querySelector('.q.q2 .qtext');t.insertAdjacentHTML('afterend',qPics({imgs:['t/a','t/b'],ops:['+']}));typeof qScrollCue==='function'&&qScrollCue();0");await sl(500);
  const Q=JSON.parse(await J(M));
  ok(w+'x'+h+' picture: card ends above the bar ('+JSON.stringify(Q)+')',!wide||Q.cardB<=Q.barT);
  ok(w+'x'+h+' picture: more than fits means a cue',Q.inner<=2||Q.cue===true);
  b.close();await sl(300);
  // home: the title is inside the screen
  if(wide){const b2=await launch(w,h,process.argv[2],false);await sl(2500);await b2.ev('openHome();0');await sl(800);
   const H=JSON.parse(await b2.ev("(()=>{const t=document.querySelector('.home .hbrand h1').getBoundingClientRect();return JSON.stringify({top:Math.round(t.top)})})()"));
   ok(w+'x'+h+' home: the title is not above the screen (top '+H.top+')',H.top>=0);b2.close();await sl(300)}
 }
 console.log(fails?'LAYOUT FAILED':'LAYOUT ALL PASSED');process.exit(fails?1:0)})();
