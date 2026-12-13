// t576: the chip's thumbnail must arrive with the picture, not only at the moment the card is drawn (9.72).
//
// The defect this test was written for: chipThumb() copies the picture's url into the chip's thumbnail, and it was
// called once, in the setTimeout after the card was drawn. On a cold start or a slow link the picture is not there
// yet at that moment, so the copy found nothing and nothing ever tried again: the chip stayed a button with no
// thumbnail and no magnifier for the rest of the question, even after the picture itself had finished loading.
//
// What this proves, at 320x568 with two pictures, which is where a picture question still becomes a chip (9.86: one
// picture is drawn at 96x72 there and the chip stands down): with the picture deliberately held back past
// the draw, the chip is on screen with an empty thumbnail and no magnifier, and once the picture arrives the
// thumbnail carries it (src set, drawn with a non-zero box), the word and the plain icon give way to it, the
// magnifier appears, the chip stays 64x44, and no page error was raised.
// 9.74: the waiting state is measured too: a dashed frame and a picture glyph beside the word, both gone once the
// thumbnail lands. That is the assertion that the "coming" look is deliberate rather than a broken image.
// What it cannot prove: the exact moment a real network delivers a picture, how a real device's decode time affects
// the gap, or the case where the picture never arrives at all (that is the chip's fallback state, a separate item).
//
// The plant that shows this test failing when the defect is present: take the chipThumb() call out of picFit() in
// 23-pictures.js and run it again. The four "after the picture arrives" lines go red; the four "before" lines stay
// green, which is what makes this a test of the arrival and not of the chip.
//
// Wired into check.sh in 9.73 (line 230). It was parked during 9.72 for a real reason, kept here so it is not lost:
// chipThumb() called from picFit() made the picture 52x35 at 360x640 and 390x844 and 0x0 at 320x568 in t559 with the
// chip hidden, because setting the thumbnail's src flipped the chip into its thumbnail box and the picture row was
// squeezed. 9.73 fixed that by letting the card take its decision again after the chip changes size.
//
// What it cannot see, and the reason 9.75 adds a frame-sampled assertion: this test looks once, 1200 ms after the
// picture arrives, so a state that lasts one frame is over before it looks. The playtester's probe measured exactly
// such a frame at about 1035 ms from the cell click (the chip re-drawn in its waiting state, thumbnail with no src,
// display:none) on 9.73 where this file's arrival line was green. A green here says the settled state is right; it
// says nothing about the frames between the draw and the settle.
//
// usage: node t576.js dist/index.html
const {launch:launch0}=require('./cdp.js');
const launch=async(...a)=>{for(let i=0;i<4;i++){try{return await launch0(...a)}catch(e){await new Promise(r=>setTimeout(r,1500))}}return launch0(...a)};
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const SVG="data:image/svg+xml,"+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='#c9a227'/></svg>");
const MEASURE=`(()=>{const q=document.querySelector("html[data-view='q'] .q.q2");
  const chip=q?q.querySelector('.pictap'):null, th=chip?chip.querySelector('.pthmb'):null, tx=chip?chip.querySelector('.ptx'):null;
  const cs=chip?getComputedStyle(chip,'::after'):null, r=th?th.getBoundingClientRect():null, c=chip?chip.getBoundingClientRect():null;
  const pic=q?q.querySelector('img.pic'):null;
  return JSON.stringify({chip:!!chip,chipVis:!!chip&&chip.offsetParent!==null,
    box:c?[Math.round(c.width),Math.round(c.height)]:null,
    thumbSrc:th?th.getAttribute('src'):null,thumbW:r?Math.round(r.width):0,thumbH:r?Math.round(r.height):0,
    thumbDisp:th?getComputedStyle(th).display:null,txtVis:!!tx&&tx.offsetParent!==null,
    after:cs?cs.content:null,picSrc:(pic&&pic.src)||'',nopic:!!q.querySelector('.nopic'),
    // 9.74: the state the chip is in before its picture arrives has to be deliberate, so the frame and the glyph are
    // measured, not just the absence of a thumbnail.
    border:chip?getComputedStyle(chip).borderTopStyle:null,
    glyph:chip?getComputedStyle(chip,'::before').content:null,
    glyphW:chip?Math.round(parseFloat(getComputedStyle(chip,'::before').width)||0):0})})()`;
(async()=>{
  const b=await launch(320,568,process.argv[2],false);const J=b.ev;await sl(1800);
  // A picture question built by hand, with the picture held back: PIC.urls has no entry, so the card is drawn with
  // an <img> that has no src, and picGet is replaced by a promise the test resolves when it wants the picture to
  // arrive. Nothing here touches the bank or the warmed path.
  await J(`(()=>{window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};
    sample();S.names=['فريق الصقور','فريق النمور'];start();
    const q=S.bank[S.turn][0][0];
    q.q='ما اسم المعلم اللي في الصورة؟';q.a='الجواب الصح';q.ex='';
    q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
    q.imgs=['t/delay','t/delay2'];q.ialt=['صورة','صورة'];q.cat=0;q.d=1;
    delete PIC.urls['t/delay'];
    window.__pend=[];window.__stub=0;
    window.picGet=function(id){window.__stub++;return new Promise(function(res){window.__pend.push(function(){res(${JSON.stringify(SVG)})})})};
    S.view='board';pick(0,0);S.cur.halved=true;render();
    document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());return 0})()`);
  await sl(700);
  const A=JSON.parse(await J(MEASURE));
  ok('the chip is on screen before the picture arrives',A.chipVis);
  ok('the picture really was held back (the picture element has no src)',!A.picSrc);
  ok('the thumbnail is empty before the picture arrives (src '+(A.thumbSrc||'none')+', drawn '+A.thumbW+'x'+A.thumbH+')',!A.thumbSrc);
  ok('no magnifier before the picture arrives (::after '+A.after+')',A.after==='none'||A.after==='normal'||A.after==='');
  ok('the chip says «صورة» in words while it has no thumbnail',A.txtVis);
  // 9.74: and the waiting state is drawn on purpose: a dashed frame and the picture glyph beside the word. Before this,
  // the chip was a solid rectangle with a word on it and no glyph at all, which reads as a button that lost its picture.
  ok('the chip frame is dashed while the picture is on its way (border-style '+A.border+')',A.border==='dashed');
  ok('the chip shows a picture glyph beside the word while it waits (::before '+A.glyph+', '+A.glyphW+' px)',!!A.glyph&&A.glyph!=='none'&&A.glyphW>=12);
  const n=await J('(window.__pend||[]).length');
  ok('the card asked for the picture and is waiting for it ('+n+' pending)',n>0);
  // the picture arrives now
  await J("(()=>{window.__pend.splice(0).forEach(f=>f());return 0})()");
  await sl(1200);
  const B=JSON.parse(await J(MEASURE));
  ok('the picture arrived (the picture element has a src)',!!B.picSrc);
  ok('the thumbnail carries the picture that arrived',!!B.thumbSrc);
  ok('the thumbnail is drawn with a non-zero box ('+B.thumbW+'x'+B.thumbH+')',B.thumbW>0&&B.thumbH>0);
  ok('the magnifier appears once the thumbnail is there (::after '+B.after+')',!!B.after&&B.after!=='none'&&B.after!=='normal');
  ok('the word «صورة» gives way to the thumbnail',!B.txtVis);
  ok('the frame goes solid once the thumbnail takes the face (border-style '+B.border+')',B.border==='solid');
  ok('the chip is still 64x44 ('+(B.box?B.box[0]+'x'+B.box[1]:'gone')+')',!!B.box&&Math.abs(B.box[0]-64)<=2&&Math.abs(B.box[1]-44)<=2);
  ok('the picture did not fall back to the unavailable placeholder',!B.nopic);
  ok('no page error during the wait',(await J('window.__e||""'))==='');
  b.close();
  console.log(fails?'CHIP THUMB FAILED '+fails:'CHIP THUMB ALL PASSED');
  process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t576 crashed: '+((e&&e.message)||e));process.exit(1)});
