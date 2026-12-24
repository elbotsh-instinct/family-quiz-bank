// t602: the card's award buttons are disabled while the card cannot be judged, and live the moment it can.
//
// THE DEFECT, measured on the served 1034 at 320x568: after a tile is tapped the award card is on screen and its button
// is topmost, opacity 1, pointer-events auto and NOT disabled from about 0.47 s. A press in that window is received -
// the page logs the click and the press animation plays - and nothing happens, because award() returns while
// countLocked() (the category splash, then the 3-2-1 count) is up. The first press that worked was at about 2.87 s.
// The overlay is meant to stop the mouse by itself, and it does not once it has faded while the lock is still up, so
// the player saw a live-looking control with a dead window of about three seconds on the one button they press on
// every question.
//
// What it proves, at 320x568 and 360x640, on the real path (no __skipCount, so the splash and the count really run):
//   (1) DURING THE LOCK both buttons of the action row - the award and «غلط» - are disabled and drawn disabled
//       (computed opacity below 0.9);
//   (2) a press inside the lock changes nothing: same card, same score;
//   (3) THE MOMENT THE LOCK CLEARS the button is enabled and drawn live again (opacity 1);
//   (4) a press then scores the card and moves it on;
//   (5) NO SINGLE DROPPED PATH LEAVES THE ROW DEAD: with the lock cleared on purpose without lockCard(), the row is
//       left locked and comes back live within six seconds on its own. What frees it is not one mechanism - the splash
//       callback, the end of either count and a 6 s one-shot all read the same lock, and any re-render re-reads it - so
//       this assertion is the property, not a test of the one-shot. Stated because a plant that removed only the
//       one-shot still came back green, and an assertion that cannot say which mechanism saved it should not pretend to.
// The plant removes the lock from the control (the render-time `disabled` and lockCard's own test) and leaves the
// page's behaviour otherwise identical, so (1) and (2) fail and (3) and (4) still pass.
//
//   node t602.js <index.html>
//   FQ_T602_PLANT=nolock
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs=require('fs');
const path=require('path');
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const PLANT=process.env.FQ_T602_PLANT||'';
const PG=require('./plantguard.js');
PG.guardEnv('FQ_T602_PLANT',PLANT);
let fails=0;
const ok=(n,c,extra)=>{console.log((c?'PASS ':'FAIL ')+n+(extra?' :: '+extra:''));if(!c)fails++};
const PAGE=path.resolve(process.argv[2]||'index.html');
let FILE=PAGE;
if(PLANT==='nolock'){
  const src=fs.readFileSync(PAGE,'utf8');
  const a="countLocked() ? ' disabled' : ''";
  const b="const on = countLocked();";
  if(src.indexOf(a)<0||src.indexOf(b)<0){console.log('FAIL t602: the plant could not find the lock, so it planted nothing');process.exit(1);}
  FILE=path.join(path.dirname(PAGE),'t602-plant.html');
  const patched=src.split(a).join("''").split(b).join('const on = false;');
  PG.assertPlanted(src,patched,'nolock');
  fs.writeFileSync(FILE,patched);
}
const BTN="(()=>{const b=document.querySelector('.btns.act .ok');if(!b)return 'null';const cs=getComputedStyle(b);return JSON.stringify({dis:b.disabled,op:+cs.opacity,pe:cs.pointerEvents,txt:b.textContent.trim().slice(0,24)})})()";
const BTN_NO="(()=>{const b=document.querySelector('.btns.act .no');if(!b)return 'null';const cs=getComputedStyle(b);return JSON.stringify({dis:b.disabled,op:+cs.opacity,txt:b.textContent.trim().slice(0,24)})})()";
const STATE="JSON.stringify({view:S.view,cur:S.cur?S.cur.cat+':'+S.cur.d:null,score:S.score.slice(),spl:SPL,beat:window.__beat})";
const PRESS="(()=>{const b=document.querySelector('.btns.act .ok');if(!b)return 0;b.click();return 1})()";
(async()=>{
  for(const [w,h] of [[320,568],[360,640]]){
    const tag=w+'x'+h;
    const b=await launch(w,h,FILE,false);const J=b.ev;await sl(1200);
    await J("window.__noSave=1;window.__fqPulse='';S.names=['فريق أ','فريق ب'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");
    // WAIT FOR THE INTRO TO HAPPEN, not merely to be absent: at t=0 both SPL and __beat are 0, so a loop that waits for
    // them to be 0 succeeds before the splash has even started - a check that cannot fail, and it left the round's own
    // count queued to fire in the middle of the assertions. So: wait for the splash to appear, then for the whole intro
    // (splash + count) to finish.
    let started=false;
    for(let i=0;i<40;i++){if(await J("SPL>0||!!document.querySelector('.csp')")){started=true;break}await sl(100)}
    let cleared=false;
    for(let i=0;i<90;i++){if(await J("(!SPL)&&(!window.__beat)")){cleared=true;break}await sl(200)}
    ok(tag+' no intro lock is pending before the card is dealt - '+await J("JSON.stringify({spl:SPL,beat:window.__beat||0,splashSeen:"+started+"})"),cleared);
    ok(tag+' the round intro clears before the card is dealt ('+await J("JSON.stringify({spl:SPL,beat:window.__beat})")+')',cleared);
    const before=JSON.parse(await J(STATE));
    await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);0");
    await sl(180);
    const early=JSON.parse(await J(BTN));
    const earlyNo=JSON.parse(await J(BTN_NO));
    ok(tag+' during the lock the award button is disabled and drawn disabled - '+JSON.stringify(early),!!early&&early.dis===true&&early.op<0.9);
    ok(tag+' and so is «غلط» on the same row, same card, same press path - '+JSON.stringify(earlyNo),!!earlyNo&&earlyNo.dis===true&&earlyNo.op<0.9);
    await sl(320);                                   // a press at about 0.5 s, inside the lock
    await J(PRESS);
    await sl(250);
    const mid=JSON.parse(await J(STATE));
    ok(tag+' a press inside the lock changes nothing - '+JSON.stringify(mid),mid.view==='q'&&!!mid.cur&&JSON.stringify(mid.score)===JSON.stringify(before.score));
    // wait for the LOCK to clear, not for the button: in the plant the button is never disabled, and a loop that
    // waited on the button would press while the lock was still up and turn (4) red for the wrong reason.
    let live=false;
    for(let i=0;i<30;i++){if(await J("(!SPL)&&(!window.__beat)")){live=true;break}await sl(150)}
    await sl(120);
    const late=JSON.parse(await J(BTN));
    ok(tag+' the moment the lock clears the button is enabled and drawn live - '+JSON.stringify(late),live&&!!late&&late.dis===false&&late.op===1);
    if(!PLANT && w===320){
      // (7)(8) THE NET UNDER THE LOCK, and it is made where no other path can free the row: the splash has already
      // finished, so the only thing that can enable it is the net itself. A dropped re-enable path is worse than the
      // bug this commit fixes - a swallowed press costs a press, a row stuck disabled costs the round - so the stuck
      // state is forced on purpose: lock the row, then clear the lock WITHOUT calling lockCard.
      await J("SPL=1;lockCard();SPL=0;0");
      await sl(150);
      const stuck=JSON.parse(await J(BTN));
      ok(tag+' with the re-enable path dropped the row is left locked - '+JSON.stringify(stuck),!!stuck&&stuck.dis===true);
      let freed=false;
      for(let i=0;i<50;i++){await sl(200);const t=JSON.parse(await J(BTN));if(t&&t.dis===false){freed=true;break}}
      ok(tag+' and nothing else needed to run: it is live again within 6 s - '+JSON.stringify(JSON.parse(await J(BTN))),freed);
    }
    await J(PRESS);
    await sl(500);
    const after=JSON.parse(await J(STATE));
    const scored=JSON.stringify(after.score)!==JSON.stringify(before.score);
    ok(tag+' a press after the lock scores and moves the card on - '+JSON.stringify(after),scored&&(after.view!=='q'||!after.cur));
    await b.close();
  }
  console.log(fails?'CARD LOCK FAILED '+fails:'CARD LOCK ALL PASSED');
  process.exit(fails?1:0);
})().catch((e)=>{console.log('FAIL t601 crashed: '+((e&&e.message)||e));process.exit(1)});
