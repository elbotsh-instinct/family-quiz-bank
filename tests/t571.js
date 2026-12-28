// 1113: THE FOUR WAITS IN THIS TEST ARE SETTLES NOW, NOT SLEEPS. The dealt card, the long question, the three line
// question and the picture question were each reached by a 500-900 ms sleep before measuring. Timed on this box with
// FQ_SETTLE_LOG=1: 36 settles across the size list, the slowest 170 ms. The bound is 6000 ms, thirty-five times the
// slowest measured settle; a state that does not arrive inside it is reported as not reached, with nothing measured.
// No assertion and no size changed.
// t571: the geometry of the question screen, as numbers, so a layout that collapses is a red line and not a critic's
// report three releases later. Three claims, each measured on the live page at every size in the list:
//
//   TEXT   the question text's computed font-size is at least 20 px where the CSS drives it, and never under 16 px
//          for a question long enough that shrinkText() engages (its floor is 16, written as an inline !important that
//          the CSS floor cannot override). Two floors, each with its own number.
//   PICTURE the image is drawn whole and unstretched (object-fit contain, measured on the drawn picture, because the
//          box letterboxes) and, where the screen has room for one, the drawn picture is at least 120 px on its
//          smaller side. Where the room cannot hold a picture the app shows a chip that opens it: then the chip must
//          be visible, at least 44x44, and the top element at its own centre, so the picture is still reachable.
//   BAR    the action bar's box is inside the card: bar bottom <= card bottom + 1 and bar top >= card top.
//
// What this proves: the geometry at these sizes, with this test's own text and picture (a 4:3 svg). What it cannot
// prove: how a real phone's font lays the text out, a real bank picture's file size, whether a long text that still
// overflows after the shrink reads well, or any size not in the list. The 120 px floor is the promise the CSS makes
// only where the screen has room (900 px wide or more, or 1000 px tall or more, and never under 600 px tall); on a
// phone held sideways the floor asserted is the picture row's own 48 px.
//
// Every assertion has a plant that injects the defect it guards, so it can be seen failing:
//   FQ_PLANT=picshrink   forces the picture into a 48 px box            -> PICTURE fails
//   FQ_PLANT=fs15        sets the text to 15 px with a stronger rule     -> TEXT fails
//   FQ_PLANT=fs12        sets the text to 12 px with a stronger rule     -> TEXT and the 16 px floor fail
//   FQ_PLANT=onecard     hides the fastest-answer card on the winner screen -> the winner assertions fail
//   FQ_PLANT=barout      paints the action bar 120 px below its own box   -> BAR fails
// A run without FQ_PLANT is the contract; a planted run is the proof that the contract can fail.
//
//   node t571.js <dist/index.html> [sizes-json]
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const { settle } = require('./settle');
const CARD_SIG=`(() => {const c=document.querySelector('.q.q2');if(!c)return '__NOTREADY__';const t=c.querySelector('.qtext');const p=c.querySelector('.pics .pic')||c.querySelector('.pics');return [document.fonts?document.fonts.status:'-',Math.round(c.getBoundingClientRect().height),t?(t.textContent||'').length:0,t?getComputedStyle(t).fontSize:'-',p?Math.round(p.getBoundingClientRect().height):0].join('|')})()`;
const {launch:launch0}=require('./cdp.js');
// a browser that is slow to start must not look like a geometry failure: retry the launch, never the measurement
const launch=async(...a)=>{for(let i=0;i<4;i++){try{return await launch0(...a)}catch(e){await new Promise(r=>setTimeout(r,1500))}}return launch0(...a)};
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const SIZES=process.argv[3]?JSON.parse(process.argv[3]):[[320,568],[360,440],[360,640],[390,844],[412,915],[820,1180],[1056,660],[915,412],[1920,1080]];
const PLANT=process.env.FQ_PLANT||'';
const PG=require('./plantguard.js');
PG.guardEnv('FQ_PLANT',PLANT);
const TXT='ما هي عاصمة الدولة التي فيها نهر النيل وما اسمها القديم عند المصريين القدامى؟';
// 151 characters: long enough that fitCard's shrinkText() engages at the short sizes, which is the only way to reach
// the 16 px floor that the CSS floor cannot hold (shrinkText writes an inline !important).
const LONG='في أي سنة وقعت معاهدة السلام التي أنهت الحرب العالمية الأولى وما اسم المدينة التي وقعت فيها هذه المعاهدة ومن كان يحكمها في ذلك الوقت بالضبط قبل أن تتغير الحدود؟';
const SVG="data:image/svg+xml,"+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'><rect width='800' height='600' fill='#c9a227'/></svg>");
const plant=PLANT==='picshrink'
  ? ".q.q2 .pics,.q.q2 .pics .pic{height:48px!important;min-height:0!important;max-height:48px!important;flex:0 0 48px!important;width:48px!important}"
  // a stronger rule than the floor: this is what a future rule could do to the size, and it is the only way to get
  // under the floor once the floor is in place. The variable path is guarded by the 360x440 size in the list.
  : PLANT==='fs15' ? ".q.q2 .qtext{font-size:15px!important}"
  : PLANT==='fs12' ? ".q.q2 .qtext{font-size:12px!important}"
  // a paint-only shift: no layout change, so the measured fit cannot compensate for it, and the bar is drawn outside
  // the card the way a fixed-height card or a stray absolute bar would leave it
  : PLANT==='barout' ? ".q.q2 > .btns.act{transform:translateY(120px)!important}"
  // 9.95 build 1021: the 44 px floor on the four controls a player touches. The plant puts them back to the 36/40 the
  // 1020 page shipped, which is the defect the assertion exists for.
  : PLANT==='smalltarget' ? "html.fq-lay[data-view='q'] .q.q2 .lfp .lfk{min-height:36px!important;height:36px!important}html.fq-lay[data-view='q'] .q.q2 .btns.ansrow .ans2{min-height:36px!important;height:36px!important}"
  : '';
(async()=>{
 for(const [W,H] of SIZES){
  const b=await launch(W,H,process.argv[2],false);const J=b.ev;await sl(1800);
  await J("window.__skipCount=1;S.names=['فريق النجوم','فريق الصقور'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");
  // the turn splash is a 2300 ms overlay at z-index 100 that removes itself; measuring through it measured the splash,
  // not the card (the first chip hit test came back DIV.splash). Wait for it to leave and fail if it never does.
  let splashGone=false;
  for(let i=0;i<40;i++){if(!(await J("!!document.querySelector('.splash')"))){splashGone=true;break}await sl(100)}
  ok(W+'x'+H+': the turn splash leaves the screen',splashGone);
  await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();0");await settle(J,CARD_SIG,W+'x'+H+' the dealt question card',{timeout:6000});
  if(plant){
    // 10.3 (1068): the plant proves it landed before any assertion reads the card - each names the element it must reach
    // and the computed value it must now produce. A CSS plant that applies to nothing reports ALL PASSED.
    const P=JSON.stringify(PLANT);
    const got=await J("(()=>{const st=document.createElement('style');st.id='plant';st.textContent="+JSON.stringify(plant)+";document.head.appendChild(st);"
      +"const pick=(s)=>document.querySelector(s);"
      +"if("+P+"==='picshrink'){const e=pick('.q.q2 .pics .pic')||pick('.q.q2 .pics');return e?Math.round(e.getBoundingClientRect().height):-1}"
      +"if("+P+"==='fs15'||"+P+"==='fs12'){const e=pick('.q.q2 .qtext');return e?String(getComputedStyle(e).fontSize):'no qtext'}"
      +"if("+P+"==='barout'){const e=pick('.q.q2 > .btns.act');return e?String(getComputedStyle(e).transform):'no act'}"
      +"if("+P+"==='smalltarget'){const e=pick('.q.q2 .lfp .lfk')||pick('.q.q2 .btns.ansrow .ans2');return e?Math.round(e.getBoundingClientRect().height):-1}"
      +"return 'unknown plant'})()");
    await sl(300);
    const okp = PLANT==='barout' ? /matrix|translate/.test(String(got))
      : PLANT==='picshrink' ? (got===48||got===-1)
      : PLANT==='smalltarget' ? got===36
      : PLANT==='fs15' ? String(got)==='15px'
      : PLANT==='fs12' ? String(got)==='12px'
      : false;
    PG.assertApplied(okp, PLANT, {probe: got});
  }
  // TEXT: a plain question, the text at its computed size
  const T=JSON.parse(await J("(()=>{const t=document.querySelector('.q.q2 .qtext');if(!t)return JSON.stringify({n:0});const cs=getComputedStyle(t);return JSON.stringify({n:1,fs:parseFloat(cs.fontSize),txt:(t.textContent||'').trim().length})})()"));
  // this reads the size the CSS drives, which is what the 20 px floor protects. It is not a promise that every
  // question is 20 px: the next assertion covers the size a long question is shrunk to.
  // 1110s: THE CSS SETS 20, SO THE MARGIN IS ZERO BY DEFINITION, NOT BY LUCK. A computed 19.98 px is the same promise
  // as 20.0 and a runner's rounding should not redden a gate; 0.5 px is small enough that a real change to 18 or 19 is
  // still caught, which is what this assertion exists for.
  ok(W+'x'+H+': the question text is at least 20 px where the CSS sets it ('+(T.n?T.fs+'px':'no text element')+')',T.n===1&&T.fs>=20-0.5);
  await J("(()=>{S.bank[S.turn][0][0].q="+JSON.stringify(LONG)+";render();if(typeof fitCard==='function')fitCard();return 0})()");await settle(J,CARD_SIG,W+'x'+H+' the long question',{timeout:6000});
  const T2=JSON.parse(await J("(()=>{const t=document.querySelector('.q.q2 .qtext');if(!t)return JSON.stringify({n:0});const cs=getComputedStyle(t);return JSON.stringify({n:1,fs:parseFloat(cs.fontSize),inline:t.style.fontSize||''})})()"));
  ok(W+'x'+H+': a question long enough to shrink never goes under 16 px ('+(T2.n?T2.fs+'px'+(T2.inline?', set inline':', CSS size'):'no text element')+')',T2.n===1&&T2.fs>=16);
  await J("(()=>{S.bank[S.turn][0][0].q="+JSON.stringify(TXT)+";render();if(typeof fitCard==='function')fitCard();return 0})()");await settle(J,CARD_SIG,W+'x'+H+' the three line question',{timeout:6000});
  // the picture question
  await J("(()=>{PIC.urls['t/g']="+JSON.stringify(SVG)+";const q=S.bank[S.turn][0][0];q.imgs=['t/g'];q.ialt=[];render();if(typeof fitCard==='function')fitCard();return 0})()");await settle(J,CARD_SIG,W+'x'+H+' the picture question',{timeout:6000});
  const P=JSON.parse(await J(`(()=>{const c=document.querySelector('.q.q2');if(!c)return JSON.stringify({n:0});
    const row=c.querySelector('.pics.one');const img=c.querySelector('.pics.one img.pic');
    const chip=c.querySelector('.pictap');
    const rr=row?row.getBoundingClientRect():null;const ir=img?img.getBoundingClientRect():null;
    const nw=img?img.naturalWidth:0,nh=img?img.naturalHeight:0;
    const fit=img?getComputedStyle(img).objectFit:'';
    const chipR=chip?chip.getBoundingClientRect():null;
    const shown=!!(chip&&getComputedStyle(chip).display!=='none'&&chipR.width>0&&chipR.height>0);
    const hit=shown?document.elementFromPoint(Math.round(chipR.left+chipR.width/2),Math.round(chipR.top+chipR.height/2)):null;
    return JSON.stringify({n:1,rowH:rr?Math.round(rr.height):0,iw:ir?Math.round(ir.width):0,ih:ir?Math.round(ir.height):0,
      nw:nw,nh:nh,fit:fit,
      chip:shown,chipW:chipR?Math.round(chipR.width):0,chipH:chipR?Math.round(chipR.height):0,
      chipWr:chipR?chipR.width:0,chipHr:chipR?chipR.height:0,
      chipHit:!!(hit&&chip&&(hit===chip||chip.contains(hit)))})})()`));
  // the drawn picture: object-fit contain lays the whole image inside the box at its own ratio, so the drawn size is
  // the natural size scaled by whichever side runs out first. The box's own ratio says nothing (a short box
  // letterboxes), so the ratio claim is measured on the drawn picture, not on the box.
  const drawn=P.iw>0&&P.ih>0&&P.nw>0&&P.nh>0;
  // the CSS promises 120 px of picture only where the screen has room (900 px wide or more, or 1000 px tall or more,
  // and never under 600 px tall). Elsewhere the promise is the picture drawn whole or the chip, and the flex floor.
  const PROMISE=(W>=900||H>=1000)&&H>=600;
  const FLOOR=PROMISE?120:48;
  if(drawn){
    const s=Math.min(P.iw/P.nw,P.ih/P.nh),cw=P.nw*s,chh=P.nh*s,small=Math.round(Math.min(cw,chh));
    ok(W+'x'+H+': the picture is drawn whole, not stretched ('+P.fit+', box '+P.iw+'x'+P.ih+', picture '+Math.round(cw)+'x'+Math.round(chh)+')',P.fit==='contain');
    ok(W+'x'+H+': the drawn picture is at least '+FLOOR+' px on its smaller side ('+small+' px)',small>=FLOOR);
  } else {
    // 1110s: THE CHIP IS 44 px BY CSS, SO ITS MARGIN IS ZERO BY CONSTRUCTION. Measured on 1109 it is 64x44, 328x44,
    // 342x44 and 64x44 - exactly on the floor. The old test rounded the box to whole pixels and then demanded 44, so a
    // 43.6 px box rounded to 44 and passed, and a 43.4 rounded to 43 and failed, on the same design. Compared unrounded
    // with a 0.5 px tolerance: a chip that really shrank is still caught, and sub-pixel rounding is not a red gate.
    const chipOK = P.chip && P.chipWr >= 44-0.5 && P.chipHr >= 44-0.5 && P.chipHit;
    ok(W+'x'+H+': with no room for a picture, the chip opens it ('+(P.chip?'chip '+P.chipW+'x'+P.chipH+' ('+Math.round(P.chipWr*10)/10+'x'+Math.round(P.chipHr*10)/10+'), top element '+(P.chipHit?'yes':'no'):'no chip')+')',chipOK);
  }
  // BAR: the action bar inside the card
  const B=JSON.parse(await J("(()=>{const c=document.querySelector('.q.q2'),a=document.querySelector('.q.q2 .btns.act');if(!c||!a)return JSON.stringify({n:0});const cr=c.getBoundingClientRect(),ar=a.getBoundingClientRect();return JSON.stringify({n:1,cardT:cr.top,cardB:cr.bottom,barT:ar.top,barB:ar.bottom,barH:ar.height})})()"));
  // 1110s: THE BAR IS FLUSH BY DESIGN, SO THE ASSERTION SAYS SO INSTEAD OF HIDING IT BEHIND A ROUNDED 0. The action bar's
  // bottom edge is meant to sit ON the card's bottom edge - measured on 1109 at 562/562, 434/434, 607/607, 827/827,
  // 909/909, 1174/1174 and 1074/1074 - so a margin of zero is the promise, not a miss. What must never happen is the bar
  // leaving the card, and the old test rounded both edges to whole pixels first, which turned a 0.4 px difference into a
  // whole pixel of apparent error and made the result depend on a runner's font metrics. The edges are now compared
  // unrounded with a 1.5 px tolerance: enough for sub-pixel layout, far too small to hide a bar that has left the card.
  const barOK = B.n===1 && B.barH>0 && B.barB<=B.cardB+1.5 && B.barT>=B.cardT-1.5;
  ok(W+'x'+H+': the action bar sits inside the card ('+JSON.stringify({cardT:Math.round(B.cardT*10)/10,cardB:Math.round(B.cardB*10)/10,barT:Math.round(B.barT*10)/10,barB:Math.round(B.barB*10)/10,flush:Math.round((B.cardB-B.barB)*10)/10})+')',barOK);
  // TAP: the four controls a player touches on every question, at least 44 px at every phone width (<=420), because a
  // family leaning over a table misses a 36 px target on a 360 screen as easily as on a 320 one. The floor is the
  // same at every height: measured at 320x568, 360x440, 360x640 and 390x844, all four controls are 44 and the page
  // still ends at the viewport height in every case. The desktop card is a different design and is asserted above.
  if(W<=420){
   const T=JSON.parse(await J("(()=>{const a=document.querySelector('.q.q2 .btns.ansrow .ans2');const l=[...document.querySelectorAll('.q.q2 .lfp .lfk')];const h=e=>e?Math.round(e.getBoundingClientRect().height):0;return JSON.stringify({n:(a?1:0)+l.length,ans:h(a),lfk:l.map(h)})})()"));
   const allT=[T.ans,...T.lfk];
   ok(W+'x'+H+': the four controls are at least 44 px tall ('+JSON.stringify({ans:T.ans,lfk:T.lfk})+')',T.n===4&&allT.every(x=>x>=44));
  }
  b.close();await sl(200);
 }
 // the winner screen: the page is exactly the viewport when both tiebreak cards are drawn. A log that renders one
 // card measures 568/568 and hides a 4.2 px page scroll, so the card count is asserted before the height.
 for(const [W,H] of [[320,568],[360,640]]){
  const b=await launch(W,H,process.argv[2],false);const J=b.ev;await sl(1200);
  await J("window.__skipCount=1;S.names=['فريق النجوم','فريق الصقور'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");
  let splashGone=false;
  for(let i=0;i<40;i++){if(!(await J("!!document.querySelector('.splash')"))){splashGone=true;break}await sl(100)}
  ok(W+'x'+H+': the turn splash leaves the screen',splashGone);
  await J("S.score=[5,2];S.log=[{t:0,p:'أحمد',c:0,d:0,ok:true,pts:12,x:null,s:9},{t:1,p:'سارة',c:1,d:1,ok:true,pts:0,x:null,s:4}];S.view='over';render();0");await sl(700);
  if(PLANT==='onecard'){
    // 10.3 (1068): this plant is applied on the winner screen, so its guard belongs here and not with the CSS block above
    const hid=await J("(()=>{const st=document.createElement('style');st.id='fqplant-onecard';st.textContent='.over.res .hl > div:nth-child(2){display:none!important}';document.head.appendChild(st);const e=document.querySelector('.over.res .hl > div:nth-child(2)');return e?String(getComputedStyle(e).display):'no card'})()");
    await sl(300);
    PG.assertApplied(String(hid)==='none','onecard',{cardDisplay:hid});
  }
  const R=JSON.parse(await J(`(()=>{const o=document.querySelector('.over.res');if(!o)return JSON.stringify({n:0});
    // only cards that are actually drawn: querySelectorAll still returns a card hidden with display:none, and a card
    // that is hidden makes the page fit, so counting hidden ones let a plant that drops a card pass (it did, first run)
    const cards=[...o.querySelectorAll('.hl > div')].filter(e=>e.getBoundingClientRect().height>0);const doc=document.documentElement;
    const w=document.querySelector('#app')||document.querySelector('.wrap')||o;
    return JSON.stringify({n:1,cards:cards.length,pageH:doc.scrollHeight,vh:innerHeight,
      wrapH:Math.round(w.getBoundingClientRect().height),overB:Math.round(o.getBoundingClientRect().bottom)})})()`));
  ok(W+'x'+H+': the winner screen has both tiebreak cards drawn ('+(R.n?R.cards+' cards':'no winner screen')+')',R.n===1&&R.cards===2);
  ok(W+'x'+H+': the winner page is exactly the viewport with both cards drawn (page '+R.pageH+' in '+R.vh+', wrap '+R.wrapH+', winner bottom '+R.overB+')',R.n===1&&R.pageH<=R.vh);
  b.close();await sl(200);
 }
 console.log((PLANT?'PLANT '+PLANT+': ':'')+(fails?'GEOMETRY FAILED '+fails:'GEOMETRY ALL PASSED'));
 process.exit(fails?1:0)})();
