// No picture repeats within one board (9.55). What this proves: dealing many boards from the embedded bank
// with only picture topics (flags 175 questions on 86 pictures, landmarks 115 on 45, word pictures 18 on 31),
// no picture appears twice among a board's questions or among its alternates, for several topic mixes, and
// the number of boards that would have repeated one is printed so a regression is visible. PIC.idx is faked
// to list every picture so that every question is eligible, as it is on the live site.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const N=+(process.env.T549_N||300);
(async()=>{
 const b=await launch(820,1180,process.argv[2],false);await sl(3000);
 const sim=`(()=>{
  const ids=new Set();BB.snap.cats.forEach(c=>['easy','medium','hard'].forEach(k=>(c[k]||[]).forEach(q=>(q.imgs||[]).forEach(i=>ids.add(i)))));
  PIC.idx={};ids.forEach(i=>PIC.idx[i]='x');
  const A=n=>{const i=CATS.findIndex(x=>x===n);return i};
  const fl=A('أعلام'),lm=A('معالم حول العالم'),pw=A('صور وكلمة');
  if(fl<0||lm<0||pw<0)return JSON.stringify({err:[fl,lm,pw]});
  const mixes={flags:[fl],landmarks:[lm],all3:[fl,lm,pw]};const out={};
  const orig=window.render;window.render=()=>{};
  for(const k in mixes){let rep=0,repAlt=0,boards=0,cells=0,alts=0;
   for(let n=0;n<${N};n++){S.names=['a','b'];S.cfg=normCfg({cats:mixes[k],rows:3});S.bank=[0,1].map(()=>CATS.map(()=>[]));
    const empty=[0,1].map(()=>CATS.map(()=>Array(NR()).fill(null)));S.bank=empty;bbApply();
    const main={},alt={};let r=0,ra=0;
    [0,1].forEach(t=>mixes[k].forEach(c=>S.bank[t][c].forEach(q=>{if(!q)return;cells++;
      (q.imgs||[]).forEach(i=>{if(main[i])r++;main[i]=1});
      if(q.alt)alts++;if(q.alt)(q.alt.imgs||[]).forEach(i=>{if(alt[i])ra++;alt[i]=1})})));
    boards++;if(r)rep++;if(ra)repAlt++}
   out[k]={boards,boardsWithRepeat:rep,boardsWithAltRepeat:repAlt,cells,alts}}
  window.render=orig;return JSON.stringify(out)})()`;
 const r=JSON.parse(await b.ev(sim));
 console.log('RESULT '+JSON.stringify(r));
 if(r.err){ok('picture topics found',false)}
 else for(const k in r){ok(k+': no board repeats a picture among its questions ('+r[k].boardsWithRepeat+' of '+r[k].boards+')',r[k].boardsWithRepeat===0);
  ok(k+': no board repeats a picture among its alternates ('+r[k].boardsWithAltRepeat+' of '+r[k].boards+')',r[k].boardsWithAltRepeat===0);
  ok(k+': boards are still filled ('+r[k].cells+' cells, '+r[k].alts+' alternates)',r[k].cells===r[k].boards*(k==='all3'?18:6)&&r[k].alts>=r[k].cells*0.9)}
 console.log(fails?'PICTURE REPEAT FAILED':'PICTURE REPEAT ALL PASSED');b.close();process.exit(fails?1:0)})();
