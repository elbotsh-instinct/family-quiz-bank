// Picture questions never put the answer into the alt text (9.55). What this proves: for one picture and for
// two pictures, whatever the bank holds in ialt, every picture cell carries only a neutral label, and the ialt text
// appears nowhere in the question markup.
//
// 9.96: this test used to look for an <img> in qPics' output and found none. That was not the page leaking an answer,
// it was the page not drawing an image it does not have yet: since build 1000 a cell whose picture has no url is a
// div with role="img" and an aria-label, never an <img> with no src (23-pictures.js, "NO SRC, NO <img>"), so the old
// assertion could never pass and never had anything to say. Both states are measured now, because the label has to be
// neutral in both: the alt once the picture is in hand, the aria-label before it is. The proof that this test can
// fail is a planted ialt: make qPics use the bank's text and every neutral-label line below goes red.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(820,1180,process.argv[2],true);await sl(3000);
 const r=await b.ev(`(()=>{const out={};
  const m=[{imgs:['fl/eg'],ialt:['ZZANSWERONE']},{imgs:['fl/eg','fl/fr'],ialt:['ZZANSWERA','ZZANSWERB'],ops:['+']}];
  const one='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
  const saved=Object.assign({},PIC.urls);
  const read=(q,k)=>{const h=qPics(q);const d=document.createElement('div');d.innerHTML=h;
    out[k]={imgs:[...d.querySelectorAll('img')].map(i=>i.getAttribute('alt')),
      cells:[...d.querySelectorAll('.pic')].map(e=>({tag:e.tagName,role:e.getAttribute('role'),
        label:e.getAttribute('aria-label')||e.getAttribute('alt')||''})),
      leak:/ZZANSWER/.test(h)}};
  try{
   // the picture in hand: an img, labelled by its alt
   PIC.urls['fl/eg']=one;PIC.urls['fl/fr']=one;
   m.forEach((q,k)=>read(q,'with'+k));
   // the picture not fetched yet: a div, and its aria-label is the only label there is
   delete PIC.urls['fl/eg'];delete PIC.urls['fl/fr'];
   m.forEach((q,k)=>read(q,'waiting'+k));
  }finally{for(const k of Object.keys(PIC.urls))delete PIC.urls[k];Object.assign(PIC.urls,saved)}
  return JSON.stringify(out)})()`);
 const o=JSON.parse(r);
 ok('one picture, in hand: the img alt is the neutral label ('+JSON.stringify(o.with0.imgs)+')',
   o.with0.imgs.length===1&&o.with0.imgs[0]==='صورة السؤال');
 ok('two pictures, in hand: the alts are صورة 1 and صورة 2 ('+JSON.stringify(o.with1.imgs)+')',
   o.with1.imgs.length===2&&o.with1.imgs[0]==='صورة 1'&&o.with1.imgs[1]==='صورة 2');
 ok('one picture, not fetched yet: no img, one role="img" cell labelled neutrally ('+JSON.stringify(o.waiting0.cells)+')',
   o.waiting0.imgs.length===0&&o.waiting0.cells.length===1&&o.waiting0.cells[0].tag==='DIV'&&
   o.waiting0.cells[0].role==='img'&&o.waiting0.cells[0].label==='صورة السؤال');
 ok('two pictures, not fetched yet: both cells are labelled صورة 1 and صورة 2 ('+JSON.stringify(o.waiting1.cells.map(c=>c.label))+')',
   o.waiting1.cells.length===2&&o.waiting1.cells[0].label==='صورة 1'&&o.waiting1.cells[1].label==='صورة 2');
 ok('the ialt text is nowhere in the markup, in either state',
   !o.with0.leak&&!o.with1.leak&&!o.waiting0.leak&&!o.waiting1.leak);
 console.log(fails?'PICTURE ALT FAILED':'PICTURE ALT ALL PASSED');b.close();process.exit(fails?1:0)})();
