// t600: the choices lifeline cannot be sold on a question that has no options.
//
// The hole the code auditor found: the tile was gated only on the lifeline count and on halved (19-board-and-turns),
// and useCh() charged on ch > 0 && !halved && cat !== WHO. So a question outside «من أنا» whose options list is empty
// let a player spend half the points to reveal nothing. The auditor checked v564 and v592 and found no such row, so
// this was latent rather than live - the kind that bites the first time new content lands with an empty list.
//
// The rule now, and it is the hint tile's rule applied to options: the tile is NOT DRAWN when the question has nothing
// to reveal, and the charge cannot happen even if the tap path is reached anyway.
//
// 10.3 (1068): THE TILE IS ABSENT, NOT GREYED. Until 1068 this test held the tile to a disabled «مش متاح» corner on a
// row with nothing to sell. The ruling of Dec 24 retired that state: a row the lifeline cannot help does not offer it,
// because the bar is where a team reads its budget and a dead tile there buys an argument at the table. The assertion
// below reads the tile BY NAME and holds it to being gone.
//
// What it proves: on a normal question the tile reads on and is enabled; with the options emptied there is no choices
// tile at all; calling useCh() directly charges nothing and does not mark the card halved; putting the options back
// makes the tile live again, so the gate follows the question and not some one-way state. And a row with exactly two
// options - the 357-row «صح أم خطأ» class - is held to the same absence, so that class has a guard here as well as in
// t613.
//
// 10.0 (1035) and 10.3 (1068), in order, because the second retired the first. 1035 gave "this row has nothing to sell"
// its own state ('na'), so the assertion was written on what the player saw - disabled, corner «مش متاح» - rather than on
// the class name 'off', which had already gone stale once. 1068 then retired the state itself: the tile is not drawn on
// such a row, so there is no corner to read and the assertion is the absence. The lesson survived both changes and is
// the reason it is written down: assert what the player meets, not how the page spells it internally.
// What it cannot prove: a real player's tap (this calls useCh() directly), or a row the bank itself ships with an empty
// list - there are none in v607.
//
//   node t600.js <index.html>
//   FQ_PLANT=oldgate   makes the tile read live whatever the question has, the way the page behaved before this guard,
//                      and the two off/charge assertions fail.
//   FQ_PLANT=tileback  draws the choices tile again on every row that is not «من أنا», which is the tree this file's
//                      absence assertions exist for -> the no-options and the two-option assertions must both fail.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const PLANT=process.env.FQ_PLANT||'';
const PG=require('./plantguard.js');
PG.guardEnv('FQ_PLANT',PLANT);
let fails=0;
const ok=(n,c,extra)=>{console.log((c?'PASS ':'FAIL ')+n+(extra?' :: '+extra:''));if(!c)fails++};
const TILE="(()=>{const t=document.querySelector('.lfp .lfk');const em=t?t.querySelector('em'):null;return JSON.stringify({cls:t?t.className:null,dis:t?t.disabled:null,em:em?em.textContent.trim():null})})()";
// the plant writes its own copy of the page and launches that: t600 takes a file path, not a served directory
let PAGEPATH=require('path').resolve(process.argv[2]||'index.html');
if(PLANT==='tileback'){
  const fs=require('fs'),path=require('path');
  const src=fs.readFileSync(PAGEPATH,'utf8');
  const from="who || !(Array.isArray(q.ch) && q.ch.length > 2)";
  if(src.indexOf(from)<0){console.log('FAIL t600: the plant could not find the render condition, so it planted nothing');process.exit(1)}
  PAGEPATH=path.join(path.dirname(PAGEPATH),'t600-plant-tileback.html');
  const patched=src.split(from).join('who');
  PG.assertPlanted(src,patched,'tileback');
  fs.writeFileSync(PAGEPATH,patched);
  console.log('PLANT tileback: the choices tile is drawn again on every row that is not «من أنا»');
}
(async()=>{
  const b=await launch(390,844,PAGEPATH,false);const J=b.ev;await sl(1800);
  await J("window.__skipCount=1;S.names=['فريق النجوم','فريق الصقور'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");
  await sl(600);
  for(let i=0;i<40;i++){if(!(await J("!!document.querySelector('.splash')")))break;await sl(100)}
  await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();0");
  await sl(400);
  const on=JSON.parse(await J(TILE));
  ok('a question with options keeps the choices tile live ('+JSON.stringify(on)+')',!!on.cls&&/\bon\b/.test(on.cls)&&on.dis===false);
  // the same card with an empty options list, which is the state the auditor described
  await J("(()=>{const q=curItem();q.__ch=q.ch;q.ch=[];render();return 0})()");
  await sl(300);
  if(PLANT==='oldgate'){
    // the tile the page drew before 1068: back on the bar, live, on a row with nothing to sell
    await J("(()=>{const r=document.querySelector('.lfp .lfrow');if(!r)return 0;const b=document.createElement('button');b.type='button';b.className='lfk on fqplant';b.innerHTML='<b>اختيارات</b><em>×1</em>';r.insertBefore(b,r.firstChild);return 1})()");
    await sl(100);
    PG.assertApplied(await J("!!document.querySelector('.lfp .lfk.fqplant')"),'oldgate',{found:await J("!!document.querySelector('.lfp .lfk.fqplant')")});
  }
  // 10.3 (1068): the ruling of Dec 24 is that a row the choices lifeline cannot help does not offer it at all - absent,
  // not greyed - so this reads the tile BY NAME and holds it to being gone. The old assertion held it to a disabled
  // «مش متاح» corner, which was right while every row drew the tile.
  const off=await J("(()=>{const t=[...document.querySelectorAll('.lfp .lfk')].find((b)=>{const nm=b.querySelector('b');return nm&&/اختيارات/.test(nm.textContent)});return t?'present':'absent'})()");
  ok('a question with no options does not draw the choices tile at all ('+off+')',off==='absent');
  // the 357-row class: two options are drawn with the question, so there is nothing left to sell either
  // the row's own options are put aside in __ch by the step above and are restored at the end of the file: this step
  // must NOT touch __ch, or the restore brings back the emptied list instead of the row's four options
  await J("(()=>{const q=curItem();q.ch=['صح','خطأ'];render();return 0})()");
  await sl(250);
  const two=await J("(()=>{const t=[...document.querySelectorAll('.lfp .lfk')].find((b)=>{const nm=b.querySelector('b');return nm&&/اختيارات/.test(nm.textContent)});return t?'present':'absent'})()");
  const drawn2=await J("(()=>{const q=document.querySelector('.q.q2');return q?q.querySelectorAll('.ch > div').length:-1})()");
  ok('a row with two options does not draw the choices tile either, and draws both options free ('+two+', '+drawn2+' drawn)',two==='absent'&&drawn2===2);
  await J("(()=>{const q=curItem();q.ch=[];render();return 0})()");
  await sl(250);
  const before=JSON.parse(await J("JSON.stringify({ch:S.lf[S.cur.team].ch,halved:!!S.cur.halved})"));
  await J("useCh();0");
  await sl(200);
  const after=JSON.parse(await J("JSON.stringify({ch:S.lf[S.cur.team].ch,halved:!!S.cur.halved})"));
  ok('the lifeline cannot charge for nothing (before '+JSON.stringify(before)+', after '+JSON.stringify(after)+')',
     after.ch===before.ch&&after.halved===false);
  await J("(()=>{const q=curItem();q.ch=q.__ch;delete q.__ch;render();return 0})()");
  await sl(300);
  const back=JSON.parse(await J(TILE));
  ok('putting the options back makes the tile live again ('+JSON.stringify(back)+')',!!back.cls&&/\bon\b/.test(back.cls));
  console.log((PLANT?'PLANT '+PLANT+': ':'')+(fails?'CHOICES GUARD FAILED '+fails:'CHOICES GUARD ALL PASSED'));
  process.exit(fails?1:0);
})();
