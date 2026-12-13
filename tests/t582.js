// t582: the chip must never go back to its waiting state once its picture is known (9.78).
//
// The defect: the category splash draws the question card, then draws it again about a second later. The second draw
// made the chip with no src and let a timer copy the picture's url in afterwards, so one painted frame showed the
// thumbnail present, hidden (no src, display:none) and the chip back to the word «صورة». The playtester saw it in 6 of
// 20 quiet runs on 9.77 as one frame at 1042 to 1078 ms. t576 looks once, 1200 ms after the picture arrives, so it
// could not see a one-frame state.
//
// What this proves, at 320x568 in a headless browser with a picture that is already known (the warmed path, which is
// the normal one): a sampler that runs on EVERY animation frame from the tile tap to 2400 ms reads the chip each
// frame. It does not require a src to be present (HARNESS-HOLES H4). The rules: the chip is there on the first frame
// the card is drawn with its thumbnail src and a drawn box wider than 0; after the first frame that has one, no later
// frame has the chip without a src, with the thumbnail at display:none, or with a 0 box; the card really was drawn
// twice (the splash path ran), so the test is looking at the case it is about; the question text is this test's own,
// pinned before anything is read.
// The second half of the test reads the chip in the same task as a repeated draw, before any timer runs: that is the
// worst frame a machine can paint, and it does not depend on timing.
// What it cannot prove: how long a real device takes to decode a picture, the cold path where the picture has not
// arrived (t576 owns that), or the playtester's arrival medians, which are measured on its own twenty runs. It counts
// frames, not milliseconds, because milliseconds on a shared box are not reproducible.
//
// The plant: build the tree with the chipSrc change taken out of 19-board-and-turns.js and run this against that
// page: the same-task line goes red (the frame sampler alone may stay green on a quiet box, which is why it is not the only line).
//
// usage: node t582.js dist/index.html
const {launch:launch0}=require('./cdp.js');
const launch=async(...a)=>{for(let i=0;i<4;i++){try{return await launch0(...a)}catch(e){await new Promise(r=>setTimeout(r,1500))}}return launch0(...a)};
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const SVG="data:image/svg+xml,"+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='#c9a227'/></svg>");
(async()=>{
  const b=await launch(320,568,process.argv[2],false);const J=b.ev;await sl(1800);
  await J(`(()=>{window.__e='';window.onerror=(m)=>{window.__e+=m+';'};
    sample();S.names=['فريق الصقور','فريق النمور'];start();
    const q=S.bank[S.turn][0][0];
    q.q='ما اسم المعلم اللي في الصورة؟';q.a='الجواب الصح';q.ex='';
    q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
    q.imgs=['t/warm','t/warm2'];q.ialt=['صورة','صورة'];q.cat=0;q.d=1;
    PIC.urls['t/warm']=${JSON.stringify(SVG)};
    window.__draws=0;window.__nodes=new Set();
    window.__log=[];const t0=performance.now();
    (function loop(){
      const t=document.querySelector("html[data-view='q'] .q.q2 .pictap .pthmb");
      if(t){window.__nodes.add(t);const r=t.getBoundingClientRect();
        window.__log.push({t:Math.round(performance.now()-t0),src:t.hasAttribute('src'),disp:getComputedStyle(t).display,w:Math.round(r.width)});}
      if(performance.now()-t0<2400)requestAnimationFrame(loop);
    })();
    S.view='board';pick(0,0);return 0})()`);
  await sl(2700);
  const R=JSON.parse(await J('JSON.stringify({log:window.__log,nodes:window.__nodes.size,e:window.__e})'));
  const L=R.log;
  const first=L.findIndex(s=>s.src&&s.disp!=='none'&&s.w>0);
  const after=first<0?[]:L.slice(first);
  const bad=after.filter(s=>!s.src||s.disp==='none'||s.w===0);
  ok('the chip thumbnail was sampled ('+L.length+' frames)',L.length>20);
  ok('a frame with the thumbnail src, shown, with a box wider than 0 exists (first at frame '+first+', '+(L[first]?L[first].t:'-')+' ms)',first>=0);
  ok('the card was drawn more than once, so the splash re-draw was in the sample ('+R.nodes+' thumbnail elements)',R.nodes>=2);
  ok('no frame after the first good one has the chip without a src, hidden or with a 0 box ('+bad.length+' of '+after.length+' frames bad'+(bad[0]?', first at '+bad[0].t+' ms':'')+')',first>=0&&bad.length===0);
  ok('the first frame that shows the chip already has its thumbnail (frame 0: src '+(L[0]&&L[0].src)+')',!!L[0]&&L[0].src&&L[0].disp!=='none'&&L[0].w>0);
  // The deterministic half. A frame can fall between a draw and the timer that follows it (the playtester's 6 of 20),
  // so whether it does depends on the machine. What does not depend on it is the state the draw itself leaves: draw
  // the card again and read the chip in the same task, before any timer can run. That is the worst frame there can be.
  const D=JSON.parse(await J(`(()=>{render();const t=document.querySelector("html[data-view='q'] .q.q2 .pictap .pthmb");
    const r=t?t.getBoundingClientRect():null;return JSON.stringify({has:!!t,src:!!t&&t.hasAttribute('src'),disp:t?getComputedStyle(t).display:'',w:r?Math.round(r.width):0})})()`));
  ok('the same task that draws the card again already has the thumbnail src, shown, wider than 0 (src '+D.src+', display '+D.disp+', '+D.w+' px)',D.has&&D.src&&D.disp!=='none'&&D.w>0);
  ok('no page error',R.e==='');
  b.close();
  console.log(fails?'CHIP FRAMES FAILED '+fails:'CHIP FRAMES ALL PASSED');
  process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t582 crashed: '+((e&&e.message)||e));process.exit(1)});
