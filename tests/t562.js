// t562: the answer label on the question header. The playtesters read «جاوب::» with two colons: the label in the
// strings table already ends with its own colon and the header added a second one. This test renders the header
// in both of the states that draw that label and reads the text the player actually sees.
//
// What it proves: the plain header says «جاوب:» exactly once and never «::», and the challenge header does the
// same. What it cannot prove: the size of the text, or a state not rendered here.
//
// It fails on the tree before the fix: the two branches in 19-board-and-turns.js appended a colon of their own.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
  const b=await launch(1056,660,process.argv[2],false);const J=b.ev;await sl(2500);
  await J("window.__skipCount=1;S.names=['a','b'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");await sl(700);
  await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();0");await sl(500);
  const read=async()=>JSON.parse(await J("(()=>{const w=document.querySelector('.q.q2 .qtop .wh');return JSON.stringify({txt:w?w.textContent.trim():'',n:(w?w.textContent:'').split('جاوب:').length-1,dbl:(w?w.textContent:'').indexOf('::')>=0})})()"));
  const A=await read();
  ok('plain header: the label carries one colon ('+JSON.stringify(A)+')',A.n===1&&!A.dbl);
  await J("S.cur.chal=2;render();0");await sl(400);
  const B=await read();
  ok('challenge header: the label carries one colon ('+JSON.stringify(B)+')',B.n===1&&!B.dbl);
  await J("S.cur.chal=1;render();0");await sl(400);
  const C=await read();
  ok('wrong-answer header draws no double colon ('+JSON.stringify(C)+')',!C.dbl);
  b.close();
  console.log(fails?'ANSWER LABEL FAILED':'ANSWER LABEL ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t562 crashed: '+((e&&e.message)||e));process.exit(1)});
