// Picture questions never put the answer into the alt text (9.55). What this proves: for one picture and for
// two pictures, whatever the bank holds in ialt, every img of the question carries only a neutral label, and
// the ialt text appears nowhere in the question markup.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(820,1180,process.argv[2],true);await sl(3000);
 const r=await b.ev(`(()=>{const out={};
  const m=[{imgs:['fl/eg'],ialt:['ZZANSWERONE']},{imgs:['fl/eg','fl/fr'],ialt:['ZZANSWERA','ZZANSWERB'],ops:['+']}];
  m.forEach((q,k)=>{const h=qPics(q);const d=document.createElement('div');d.innerHTML=h;
   out['q'+k]={alts:[...d.querySelectorAll('img')].map(i=>i.getAttribute('alt')),leak:/ZZANSWER/.test(h)}});
  return JSON.stringify(out)})()`);
 const o=JSON.parse(r);
 ok('one picture: alt is the neutral label ('+JSON.stringify(o.q0.alts)+')',o.q0.alts.length===1&&o.q0.alts[0]==='صورة السؤال');
 ok('two pictures: alts are صورة 1 and صورة 2 ('+JSON.stringify(o.q1.alts)+')',o.q1.alts[0]==='صورة 1'&&o.q1.alts[1]==='صورة 2');
 ok('the ialt text is nowhere in the markup',!o.q0.leak&&!o.q1.leak);
 console.log(fails?'PICTURE ALT FAILED':'PICTURE ALT ALL PASSED');b.close();process.exit(fails?1:0)})();
