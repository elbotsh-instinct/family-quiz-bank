// t603: when the question clock reaches zero the face says so, and it says it inside the ring.
//
// THE DEFECT, measured on the served 1034 at 320x568: at zero the face still read «0» - a number, which reads as a
// measurement rather than as "this is over" - and the only sentence that said so, «خلص الوقت!», sat in the flow under
// the question counter where a host watching the ring will not see it. Same fault class as the award button: a control
// that looks like it has a value when it is finished.
//
// What it proves, at 320x568 and 360x640, on the built page:
//   (1) at zero the face reads «خلص» and not a number;
//   (2) the word's ink is inside the ring's inner circle - every corner of the text's own box within the circle the
//       stroke draws, with a margin - so it is not clipped by, and does not sit on, the ring;
//   (3) the flow line is unchanged: «خلص الوقت!» shown, same string, same place;
//   (4) nothing else moved: the card is still open, the score is unchanged, and both action buttons keep their labels
//       and stay enabled - the clock is a display truth, not a rule change;
//   (5) the circular arrow still restarts from the full question time and clears the expired state, which is the host
//       tool it was and which this change does not touch.
//
//   node t603.js <index.html>
//   FQ_T603_PLANT=number   puts the number back in the face at zero -> (1) must fail. (2) stays green under it, and
//                          that is stated rather than implied: a lone «0» also fits inside the ring, so (2) measures
//                          that the WORD fits, and (1) is the one that says the face carries the expiry.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs=require('fs');
const path=require('path');
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const PLANT=process.env.FQ_T603_PLANT||'';
const PG=require('./plantguard.js');
PG.guardEnv('FQ_T603_PLANT',PLANT);
let fails=0;
const ok=(n,c,extra)=>{console.log((c?'PASS ':'FAIL ')+n+(extra?' :: '+extra:''));if(!c)fails++};
const PAGE=path.resolve(process.argv[2]||'index.html');
let FILE=PAGE;
if(PLANT==='number'){
  const src=fs.readFileSync(PAGE,'utf8');
  const from="t.textContent = tmr.left === 0 ? STR('board.time_zero') : String(tmr.left);";
  if(src.indexOf(from)<0){console.log('FAIL t603: the plant could not find the face assignment, so it planted nothing');process.exit(1);}
  FILE=path.join(path.dirname(PAGE),'t603-plant.html');
  const patched=src.split(from).join('t.textContent = String(tmr.left);');
  PG.assertPlanted(src,patched,'number');
  fs.writeFileSync(FILE,patched);
  console.log('PLANT number: the face reads the number again at zero');
}
const FACE=`(()=>{const r=document.getElementById('tw'),n=document.getElementById('tm');if(!r||!n)return 'null';
const rb=r.getBoundingClientRect();const rg=document.createRange();rg.selectNodeContents(n);const nb=rg.getBoundingClientRect();
const cx=rb.x+rb.width/2,cy=rb.y+rb.height/2;const rad=rb.width/2*(54/60)-4.5;
const cs=[[nb.x,nb.y],[nb.right,nb.y],[nb.x,nb.bottom],[nb.right,nb.bottom]].map(([x,y])=>Math.hypot(x-cx,y-cy));
return JSON.stringify({txt:n.textContent.trim(),fs:getComputedStyle(n).fontSize,inkW:+nb.width.toFixed(1),inkH:+nb.height.toFixed(1),ring:+rb.width.toFixed(1),rad:+rad.toFixed(1),maxCorner:+Math.max(...cs).toFixed(1)})})()`;
const STATE="JSON.stringify({left:tmr.left,run:tmr.run,view:S.view,cur:!!S.cur,score:S.score.slice(),okTxt:document.querySelector('.btns.act .ok').textContent.trim(),okDis:document.querySelector('.btns.act .ok').disabled,noTxt:document.querySelector('.btns.act .no').textContent.trim(),noDis:document.querySelector('.btns.act .no').disabled,tz:(()=>{const z=document.getElementById('tz');return {disp:getComputedStyle(z).display,txt:z.textContent.trim()}})()})";
(async()=>{
  for(const [w,h] of [[320,568],[360,640]]){
    const tag=w+'x'+h;
    const b=await launch(w,h,FILE,false);const J=b.ev;await sl(1200);
    await J("window.__noSave=1;window.__skipCount=1;S.names=['فريق أ','فريق ب'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");
    await sl(500);
    await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);0");await sl(400);
    const before=JSON.parse(await J(STATE));
    await J("tmr.end=Date.now()-500;tick();0");await sl(300);
    const face=JSON.parse(await J(FACE));
    const at=JSON.parse(await J(STATE));
    ok(tag+' at zero the face reads the word and not a number - '+JSON.stringify(face),!!face&&face.txt==='خلص');
    ok(tag+' and the word sits inside the ring: furthest corner '+face.maxCorner+' against the inner radius '+face.rad+' at a '+face.ring+' px ring',!!face&&face.maxCorner<=face.rad-0.5);
    ok(tag+' the flow line is unchanged - '+JSON.stringify(at.tz),at.tz.disp==='block'&&at.tz.txt==='خلص الوقت!');
    ok(tag+' and nothing else moved: card open, score unchanged, both buttons as they were - '+JSON.stringify({ok:at.okTxt,okDis:at.okDis,no:at.noTxt,noDis:at.noDis,score:at.score}),
       at.view==='q'&&at.cur===true&&JSON.stringify(at.score)===JSON.stringify(before.score)&&at.okTxt===before.okTxt&&at.okDis===before.okDis&&at.noTxt===before.noTxt&&at.noDis===before.noDis);
    await J("tStart();paintTimer();0");await sl(300);
    const after=JSON.parse(await J(STATE));
    ok(tag+' the circular arrow still restarts from the full time and clears the expired state - '+JSON.stringify({left:after.left,run:after.run,tz:after.tz.disp}),
       after.left>0&&after.run===true&&after.tz.disp==='none');
    await b.close();
  }
  console.log(fails?'TIME FACE FAILED '+fails:'TIME FACE ALL PASSED');
  process.exit(fails?1:0);
})().catch((e)=>{console.log('FAIL t603 crashed: '+((e&&e.message)||e));process.exit(1)});
