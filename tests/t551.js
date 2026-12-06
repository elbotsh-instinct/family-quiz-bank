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
  const asked=[];window.picGet=async id=>{asked.push(id);await new Promise(r=>setTimeout(r,5));return 'u'};
  const fl=CATS.findIndex(x=>x==='أعلام'),lm=CATS.findIndex(x=>x==='معالم حول العالم');
  S.names=['a','b'];S.cfg=normCfg({cats:[fl,lm],rows:3});bbApply();
  await new Promise(r=>setTimeout(r,800));
  const need=new Set(),mainNeed=new Set();
  [0,1].forEach(t=>[fl,lm].forEach(c=>S.bank[t][c].forEach(q=>{if(!q)return;(q.imgs||[]).forEach(i=>{need.add(i);mainNeed.add(i)});if(q.alt)(q.alt.imgs||[]).forEach(i=>need.add(i))})));
  const missing=[...need].filter(i=>!asked.includes(i));
  const firstN=asked.slice(0,need.size);const dup=firstN.filter(i=>!need.has(i)).length+(firstN.length-new Set(firstN).size);
  const lastMain=Math.max(...[...mainNeed].map(i=>asked.indexOf(i)));
  const firstAlt=Math.min(...[...need].filter(i=>!mainNeed.has(i)).map(i=>asked.indexOf(i)).concat([1e9]));
  return JSON.stringify({need:need.size,asked:asked.length,missing:missing.length,dup,mainBeforeAlt:lastMain<firstAlt})})()`));
 console.log('RESULT '+JSON.stringify(r));
 ok('the board has pictures ('+r.need+')',r.need>=10);
 ok('every picture of the board was asked for ('+r.missing+' missing)',r.missing===0);
 ok('the first requests are the board pictures, once each ('+r.dup+')',r.dup===0);
 ok('main questions first, alternates after',r.mainBeforeAlt===true);
 console.log(fails?'WARM FAILED':'WARM ALL PASSED');b.close();process.exit(fails?1:0)})();
