// t599: the true/false speed game's score never goes below zero.
//
// The playtester ended a round on «النتيجة 6 : -2». A team that was already at zero kept losing points it did not
// have, because the wrong-answer branch did t.s[p]-- with nothing under it. A negative total is not a score anyone
// reads as a score, and it made the winner rule say something it does not mean: with both teams below zero the less
// negative one won.
//
// The rule now: a wrong answer costs a point where the team has one, and the total floors at zero. When both teams
// floor, the round is a draw - nobody wins by being less bad.
//
// What it proves: three wrong answers leave a team at 0 and the tile says 0; both teams wrong leaves 0 : 0 and the end
// card says draw. What it cannot prove: a real player's taps (this drives MF.fans directly), or the timers.
//
// FQ_PLANT=negscore puts the old branch back (t.s[p]-- with no floor) and the two assertions fail, which is how this
// test is known to be able to fail.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const PLANT=process.env.FQ_PLANT||'';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT',PLANT);
// the old wrong-answer branch, verbatim in behaviour: no floor, and the same advance when both sides are locked
const OLD_BRANCH="MF.fans=(p,a)=>{const t=M.t;if(t.phase!=='play'||t.locked[p])return;const ok=TFS[t.idx[t.i]][1]===a;if(ok){t.s[p]++;t.phase='show';t.res='';mRender();M.to=setTimeout(mTfNext,1500)}else{t.s[p]--;t.locked[p]=true;if(t.locked[0]&&t.locked[1]){t.phase='show';t.res='';mRender();M.to=setTimeout(mTfNext,1500)}else mRender()}}";
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
  const b=await launch(412,915,process.argv[2],false);const J=b.ev;await sl(2000);
  await J("window.__skipCount=1;S.names=['فريق النجوم','فريق الصقور'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");await sl(600);
  for(let i=0;i<40;i++){if(!(await J("!!document.querySelector('.splash')")))break;await sl(100)}
  await J("miniOpen();M.g='tf';mTfNew();MF.fstart();0");await sl(250);
  if(PLANT==='negscore'){
    // 10.3 (1068): the old branch must be the function the page now runs, or the plant has planted nothing
    const put=await J("(()=>{"+OLD_BRANCH+";return String(MF.fans).indexOf('t.s[p]--')>=0})()");
    await sl(100);
    PG.assertApplied(put===true,'negscore',{oldBranchInstalled:put});
  }
  // three wrong answers for team 0, advancing the round each time the way the app does after its reveal
  const wrong=async p=>{await J("(()=>{const t=M.t;const w=TFS[t.idx[t.i]][1]?0:1;MF.fans("+p+",w);clearTimeout(M.to);t.phase='play';t.locked=[false,false];t.res='';mRender();return 0})()");await sl(120)};
  for(let k=0;k<3;k++)await wrong(0);
  const A=JSON.parse(await J("JSON.stringify({s:M.t.s.slice(),tile:(document.querySelector('.mb .ml.sc')||{}).textContent})"));
  ok('three wrong answers leave the team at 0, not -3 (scores '+JSON.stringify(A.s)+', the tile says "'+A.tile+'")',A.s[0]===0&&A.s[1]===0&&String(A.tile).trim()==='0');
  for(let k=0;k<3;k++)await wrong(1);
  const B=JSON.parse(await J("JSON.stringify({s:M.t.s.slice()})"));
  ok('both teams three wrong is 0 : 0, not -3 : -3 ('+JSON.stringify(B.s)+')',B.s[0]===0&&B.s[1]===0);
  // finish the round: ten sentences answered, so the end card is drawn
  await J("(()=>{const t=M.t;t.i=10;mTfNext();return 0})()");await sl(400);
  const C=JSON.parse(await J("JSON.stringify({end:(document.querySelector('.bign.win')||{}).textContent,line:(document.querySelector('.ml')||{}).textContent})"));
  const endTxt=String(C.end||'').trim(),lineTxt=String(C.line||'').trim();
  ok('a round where both teams floored is a draw, not a win for the less negative team (end "'+endTxt+'", line "'+lineTxt+'")',endTxt.length>0&&/تعادل/.test(endTxt)&&!/-\d/.test(lineTxt));
  console.log((PLANT?'PLANT '+PLANT+': ':'')+(fails?'TF FLOOR FAILED '+fails:'TF FLOOR ALL PASSED'));
  process.exit(fails?1:0);
})();
