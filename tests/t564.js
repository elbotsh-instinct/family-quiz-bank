// t564: the question card never covers the teams bar. 9.61 centered the card on the screen while the bar is drawn
// over the screen, so any card taller than vh minus twice the bar's offset climbed over the bar: 18px at 320x568
// with a 376px card, 37px at 915x412, and 15px at 390x844 on a 647px card (a three line question or a picture
// question). The 9.62 fix anchors the centering to the bar's bottom edge. This test drives the game the way a
// player does: it starts a round, opens cells, presses the «حذف إجابتين» lifeline button and confirms it in the
// dialog (that is the only path that draws the four choice boxes, so a state built by setting c.halved by hand
// would not be the state a player reaches). For each state it asserts the card's top is at or below the bar's
// bottom, no card descendant's rect intersects the bar's rect, and the card does not scroll inside itself.
// States: plain, four choice boxes after the lifeline, a picture question, a three line question, and a picture
// question after the lifeline (the tallest card). For the tallest state it also reports whether anything is cut.
// What it cannot prove: a real device, and any state the scan cannot reach from the dealt board (it says so instead
// of passing quietly).
// Known trap, twice over: a sticky box (the action bar, and before it the «more» cue) inflates scrollHeight by its own
// offset even when every child sits inside the card, so a scroll measured from scrollHeight is a fake defect. The
// scroll here is measured as the lowest child edge against the card's content floor, with 2px of rounding allowed.
// Wired into check.sh after ten consecutive passes on the same tree. It flipped twice before that, and the cause was
// a blind click on the lifeline button, which is not on every question: the click threw and the test printed nothing.
// Its fail-proof is recorded: on the pre-fix tree (3296036) it fails 8 assertions, including 320x568 four choices
// with the card top at 97 against a bar bottom of 144.
const {launch}=require('./cdp.js');
// 9.75: the page under test comes from argv[2], the way every other test in this suite takes it, and this test proves
// which page it measured. Before this, the path was a hardcoded absolute path into the author's working tree, so on a box where that
// file existed the test measured whatever happened to be there, and on a clean box it opened an error page and died with
// a ReferenceError instead of a verdict. The md5 of the file it was handed is printed with the verdict, and when
// FQ_PAGE_MD5 is set (check.sh sets it) the run must match it or the test fails before it opens a browser.
const fs=require('fs'),crypto=require('crypto');
const PAGE=process.argv[2]||'';
if(!PAGE||!fs.existsSync(PAGE)){console.log('FAIL t564: no page at argv[2] ('+(PAGE||'missing')+')');process.exit(1)}
const PAGE_MD5=crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
if(process.env.FQ_PAGE_MD5&&process.env.FQ_PAGE_MD5!==PAGE_MD5){console.log('FAIL t564: measured page md5 '+PAGE_MD5+' but the run declared '+process.env.FQ_PAGE_MD5);process.exit(1)}
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const SIZES=[[390,844],[360,640],[320,568],[820,1180],[1920,1080],[1056,660],[915,412]];
const METRICS=`(()=>{const q=document.querySelector('.q.q2')||document.querySelector('.q');if(!q)return JSON.stringify({cardTop:null,error:'no card'});const sb=document.querySelector('.sbar');
 const qr=q.getBoundingClientRect();const sr=sb?sb.getBoundingClientRect():null;let hits=0,who='';
 if(sr)q.querySelectorAll('*').forEach(e=>{const r=e.getBoundingClientRect();if(r.height>0&&r.width>0&&r.top<sr.bottom-1&&r.bottom>sr.top+1){hits++;if(!who)who=(e.className||e.tagName)+''}});
 let clip=0,cw='';q.querySelectorAll('*').forEach(e=>{if(e.children.length===0&&e.scrollWidth>e.clientWidth+1&&e.clientWidth>0){clip++;if(!cw)cw=(e.className||e.tagName)+''}});
 // the scroll is measured as content past the card's content floor, not as scrollHeight: the action bar is sticky,
 // and a sticky box's normal-flow position inflates scrollHeight by its own offset even when every child is inside
 // (the same trap the cue hit in 9.60). shRaw is kept for the log.
 const cs=getComputedStyle(q);const floor=qr.bottom-(parseFloat(cs.paddingBottom)||0);let low=-1e9;
 q.querySelectorAll('*').forEach(e=>{const r=e.getBoundingClientRect();if(r.height>0&&r.bottom>low)low=r.bottom});
 return JSON.stringify({cardTop:Math.round(qr.top),cardBot:Math.round(qr.bottom),cardH:Math.round(qr.height),barBot:sr?Math.round(sr.bottom):null,
  above:sr?Math.round(qr.top-sr.bottom):null,hits:hits,who:who.slice(0,24),innerScroll:Math.max(0,Math.round(low-floor)-2),shRaw:Math.max(0,q.scrollHeight-q.clientHeight),clip:clip,clipWho:cw.slice(0,24),
  ch:document.querySelectorAll('.ch').length,chBoxes:document.querySelectorAll('.ch > div').length,picH:q.querySelector('.pics.one')?Math.round(q.querySelector('.pics.one').getBoundingClientRect().height):0})})()`;
// A test that crashes silently costs more than one that fails: this one crashed on a null lifeline button and printed
// nothing, which cost a whole hunt. Any uncaught error now prints where it was and the game state it was in.
let WHERE='start',CUR=null;
const dump=async(tag)=>{let st='(no page)';try{st=await CUR.ev("(()=>{try{return JSON.stringify({view:S.view,turn:S.turn,cur:S.cur?S.cur.cat+','+S.cur.d+','+S.cur.stage:'none',lf:S.lf,names:S.names,used:S.used?S.used.map(r=>r.map(c=>+!!c)):null})}catch(e){return 'state unreadable: '+e.message}})()")}catch(e){st='(dump failed: '+e.message+')'}console.log('CRASH at '+tag+': '+st)};
process.on('uncaughtException',async(e)=>{console.log('FAIL uncaught error at '+WHERE+': '+e.message);await dump(WHERE);process.exit(1)});
process.on('unhandledRejection',async(e)=>{console.log('FAIL unhandled rejection at '+WHERE+': '+(e&&e.message));await dump(WHERE);process.exit(1)});
(async()=>{
 for(const [w,h] of SIZES){
  WHERE=w+'x'+h;
  const b=await launch(w,h,PAGE,true);const J=b.ev;CUR=b;await sl(1700);
  // fonts land after the first paint and a swap changes line counts, which changes every height by a few pixels
  await J("document.fonts&&document.fonts.ready?document.fonts.ready.then(()=>1):1");await sl(150);
  await J("window.__skipCount=1;S.names=['فريق أ','فريق ب'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();S.turn=1;S.view='board';S.cur=null;0");await sl(250);
  // 9.75: wait for the card instead of sampling a fixed 320 ms after the pick. On a slow box the draw landed after that
  // and every metric came back null (card top null, bar bottom undefined), which read as a defect at 320x568 and
  // 360x640. The test now polls for a drawn card before it measures anything.
  // 1110s: THE DRIVE MAKES SURE A GAME EXISTS BEFORE IT DEALS FROM IT. pick() reads S.used[S.turn][c][d], and S.used
  // exists only after doStart(); a pick that landed before the board was ready threw "Cannot read properties of
  // undefined" as an unhandled rejection and reddened the whole run with no layout defect behind it. The state is put
  // back the same way the test established it the first time, and the pick is then a real one.
  // the state check rides in the same call as the pick, so the drive costs one round trip per cell, not two
  const cell=async(c,d)=>{await J("(()=>{window.scrollTo(0,0);const q=document.querySelector('.q.q2');if(q)q.scrollTop=0;return 0})()");
   const r=await J("(()=>{if(!(typeof S!=='undefined'&&S&&S.used&&S.used[S.turn]&&S.view==='board'))return 'notready';pick("+c+","+d+");return 'ok'})()");
   if(r!=='ok'){await J("(()=>{S.names=['فريق أ','فريق ب'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();S.turn=1;S.view='board';S.cur=null;return 1})()");await sl(250);await J("pick("+c+","+d+")");}
   for(let i=0;i<40;i++){const r=await J("(()=>{const q=document.querySelector('.q.q2');return q&&q.getBoundingClientRect().height>10?'ok':'no'})()");if(r==='ok')break;await sl(120)}};
  // 1113: A NULL CARD IS NOT A VERDICT. In the gate this test failed at 915x412 with "card top null vs bar bottom
  // undefined (above undefined), hits undefined" - the card had not been drawn, so there was no geometry to judge, and
  // the line read as a layout defect when it was a state that was never reached. The drive now polls for the card
  // before anything is measured, and when it cannot be drawn the test says exactly that and fails on that ground. The
  // geometry assertion itself is unchanged: card top at or below the bar bottom, no descendant intersecting the bar,
  // no inner scroll.
  const noCard=(label)=>ok(w+'x'+h+' '+label+': the card was not drawn, so the state was not reached and there is no geometry to judge',false);
  const check=(label,m)=>{if(!m||m.cardTop==null){noCard(label);return}const good=m.above>=0&&m.hits===0&&m.innerScroll===0;
   ok(w+'x'+h+' '+label+': card top '+m.cardTop+' vs bar bottom '+m.barBot+' (above '+m.above+'), hits '+m.hits+(m.who?' '+m.who:'')+', inner scroll '+m.innerScroll+', clip '+m.clip+(m.clipWho?' '+m.clipWho:'')+(m.ch?' ch='+m.chBoxes:''),good)};
  // plain
  await cell(0,0);await sl(320);let m=JSON.parse(await J(METRICS));check('plain',m);
  // four choice boxes, reached by pressing the lifeline and confirming it
  const lfPress=async()=>{const pressed=await J("(()=>{const e=document.querySelector('[onclick=\"askLf(0)\"]');if(!e||e.classList.contains('off')||e.disabled)return 0;e.click();return 1})()");
   await sl(220);if(!pressed)return 0;
   const conf=await J("(()=>{const e=document.querySelector('#md .btns .ok');if(!e)return 0;e.click();return 1})()");
   await sl(320);return conf};
  let conf=0,fourM=null;
  for(let c=0;c<3&&!fourM;c++)for(let d=0;d<3;d++){if(c||d){await cell(c,d);await sl(260)}
   conf=await lfPress();const mm=JSON.parse(await J(METRICS));if(conf===1&&mm.chBoxes===4){fourM=mm;break}}
  ok(w+'x'+h+' the lifeline dialog confirmed and drew the choice row'+(fourM?'':', the state was not reached so there is no geometry to judge'),!!fourM);
  if(fourM)check('four choices',fourM);
  // picture question: scan the board until a picture row is live
  let picM=null;
  for(let c=0;c<3&&!picM;c++)for(let d=0;d<3;d++){await cell(c,d);await sl(260);const mm=JSON.parse(await J(METRICS));if(mm.picH>40){picM=mm;break}}
  if(picM)check('picture',picM);else console.log('INFO '+w+'x'+h+' no picture question in the cells this scan reached, so the picture state is not measured here');
  // three line question: scan until the question text needs three lines
  let longM=null;
  for(let c=0;c<3&&!longM;c++)for(let d=0;d<3;d++){await cell(c,d);await sl(260);
   const mm=JSON.parse(await J(METRICS));const lines=await J("(()=>{const e=document.querySelector('.q .qt, .q .qtext, .q p');if(!e)return 0;const cs=getComputedStyle(e);const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.4;return Math.round(e.getBoundingClientRect().height/lh)})()");
   if(lines>=3){longM=mm;break}}
  if(longM)check('three lines',longM);else console.log('INFO '+w+'x'+h+' no long question in the cells this scan reached, so the three line state is not measured here');
  // the tallest state: a picture question with the lifeline pressed on it
  let tallM=null;
  for(let c=0;c<3&&!tallM;c++)for(let d=0;d<3;d++){await cell(c,d);await sl(260);
   const mm=JSON.parse(await J(METRICS));if(mm.picH>40){
     await J("document.querySelector('[onclick=\"askLf(0)\"]').click();0");await sl(200);
     await J("(()=>{const e=document.querySelector('#md .btns .ok');if(e)e.click();return 1})()");await sl(320);
     tallM=JSON.parse(await J(METRICS));break}}
  if(tallM){check('picture + four choices (the tallest)',tallM);
   console.log('INFO '+w+'x'+h+' tallest card '+tallM.cardH+'px, inner scroll '+tallM.innerScroll+', clip '+tallM.clip+(tallM.clipWho?' on '+tallM.clipWho:'')+', above '+tallM.above);}
  else console.log('INFO '+w+'x'+h+' no picture question for the tallest state in the cells this scan reached');
  b.close();
 }
 console.log(fails?'FAILED '+fails:'HEADER OVERLAP ALL PASSED (page md5 '+PAGE_MD5+')');process.exit(fails?1:0)})();
