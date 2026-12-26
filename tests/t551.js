// Pictures of the dealt board are fetched when the board is dealt (9.55), not when the question opens. What this
// proves: after dealing a board with the picture topics, every picture that any of its questions or alternates
// uses has been asked for (picGet is replaced here by a recorder, so no network is needed), main questions
// before alternates, and the first requests are exactly the board pictures, once each (the later keep-everything pass is allowed to repeat, the real picGet shares in-flight fetches). Without the preload, the recorder stays empty until a
// question is opened.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(820,1180,process.argv[2],false);await sl(3000);
 const r=JSON.parse(await b.ev(`(async()=>{
  const ids=new Set();BB.snap.cats.forEach(c=>['easy','medium','hard'].forEach(k=>(c[k]||[]).forEach(q=>(q.imgs||[]).forEach(i=>ids.add(i)))));
  PIC.idx={};ids.forEach(i=>PIC.idx[i]='x');
  // 1085: the recorder shares in-flight fetches exactly as the real picGet does (the header says so). Without this
  // the recorder could report the same picture twice whenever two callers raced, and the test called that a page
  // defect: it is the one assertion that reddened main at c17e2f3 while three gates on the same tree passed.
  const asked=[],flight={};
  window.picGet=id=>{if(!flight[id]){asked.push(id);flight[id]=new Promise(r=>setTimeout(()=>r('u'),5));}return flight[id]};
  const fl=CATS.findIndex(x=>x==='أعلام'),lm=CATS.findIndex(x=>x==='معالم حول العالم');
  S.names=['a','b'];S.cfg=normCfg({cats:[fl,lm],rows:3});bbApply();
  const need=new Set(),mainNeed=new Set();
  [0,1].forEach(t=>[fl,lm].forEach(c=>S.bank[t][c].forEach(q=>{if(!q)return;(q.imgs||[]).forEach(i=>{need.add(i);mainNeed.add(i)});if(q.alt)(q.alt.imgs||[]).forEach(i=>need.add(i))})));
  // 1085: a fixed 800 ms window samples a list that is still filling, and the number it samples moves with the machine
  // (279 to 377 on identical local runs). Wait for the list to stop growing instead, with a bound; if the bound is the
  // thing that ended the wait, say so with the count it actually saw, so the failure names a number and not a window.
  const T0=Date.now(); let lastLen=-1, quietSince=Date.now();
  while(Date.now()-T0<4000){
    await new Promise(r=>setTimeout(r,100));
    if(asked.length!==lastLen){lastLen=asked.length;quietSince=Date.now();}
    else if(asked.length>0 && Date.now()-quietSince>=250) break;
  }
  const bounded=(Date.now()-T0)>=4000;
  const missing=[...need].filter(i=>!asked.includes(i));
  // 1085: ORDER OF FIRST ASKS is what the preload promises, not "no repeats". A sharing recorder cannot report an
  // in-flight duplicate at all, so counting repeats inside a fixed slice measured the keep-everything pass catching up
  // mid-preload instead: under three suites at once that reddened 3 of 30 loaded runs on identical trees. The repeats
  // are still reported, as a number, because they say how much the two passes overlap.
  const firstSeen=[],seenIds=new Set();
  for(const id of asked){if(!seenIds.has(id)){seenIds.add(id);firstSeen.push(id);}}
  const earlyNonBoard=firstSeen.slice(0,need.size).filter(i=>!need.has(i)).length;
  const firstN=asked.slice(0,need.size);
  const dup=firstN.filter(i=>!need.has(i)).length+(firstN.length-new Set(firstN).size);
  const repeatBeforeAll=asked.slice(0,asked.lastIndexOf(firstSeen[need.size-1])+1).length-need.size;
  const lastMain=Math.max(...[...mainNeed].map(i=>asked.indexOf(i)));
  const firstAlt=Math.min(...[...need].filter(i=>!mainNeed.has(i)).map(i=>asked.indexOf(i)).concat([1e9]));
  return JSON.stringify({need:need.size,asked:asked.length,missing:missing.length,dup,earlyNonBoard,repeatBeforeAll,mainBeforeAlt:lastMain<firstAlt,bounded,waited:Date.now()-T0})})()`));
 console.log('RESULT '+JSON.stringify(r));
 ok('the request list settled before the bound (saw '+r.asked+' requests in '+r.waited+'ms)',r.bounded===false);
 ok('the board has pictures ('+r.need+')',r.need>=10);
 ok('every picture of the board was asked for ('+r.missing+' missing)',r.missing===0);
 ok('the first requests are the board pictures, once each ('+r.dup+')',r.dup===0);
 ok('the first asks are the board pictures, before any other picture (early non-board '+r.earlyNonBoard+', repeats before the preload finished '+r.repeatBeforeAll+')',r.earlyNonBoard===0);
 ok('main questions first, alternates after',r.mainBeforeAlt===true);
 console.log(fails?'WARM FAILED':'WARM ALL PASSED');b.close();process.exit(fails?1:0)})();
