// t565: the two end screens fit and wear the game's own colours.
// The tie screen is terminal: its two team buttons are the only thing a family can do on it, and on 9.61 they were off
// the screen at 915x412 (642..712 in a 412 viewport), at 1056x660 (665..740 in 660) and mostly off at 320x568. The
// buttons were also painted in Tailwind cyan and orange, not in the terracotta and mint the scoreboard uses for the
// two teams. On the winner screen the title wrapped to three lines with a 24 character team name at 412x915 while
// fitCard scaled the whole block down by 31 percent, which is shrinking the wrong thing.
// The game is reached by playing: every cell is opened and awarded until the board is empty, which is what puts the
// app on its end screen. Then the score is set and the screen is measured.
// What it cannot prove: a real device, and the confetti or the toast layers.
const {launch}=require('./cdp.js');
// 9.75: the page under test comes from argv[2], the way every other test in this suite takes it, and this test proves
// which page it measured. Before this, the path was a hardcoded absolute path into the author's working tree, so on a box where that
// file existed the test measured whatever happened to be there, and on a clean box it opened an error page and died with
// a ReferenceError instead of a verdict. The md5 of the file it was handed is printed with the verdict, and when
// FQ_PAGE_MD5 is set (check.sh sets it) the run must match it or the test fails before it opens a browser.
const fs=require('fs'),crypto=require('crypto');
// 9.75: this is the one test in the six that also takes flags (--size, --full), so the page is the argument that ends
// in .html rather than strictly argv[2]. check.sh passes it on every call now; before that it passed only --size, which
// is why this test silently measured the hardcoded path for its whole life.
const PAGE=(process.argv.slice(2).find(a=>/\.html?$/i.test(a))||'');
if(!PAGE||!fs.existsSync(PAGE)){console.log('FAIL t565: no page argument ('+(process.argv.slice(2).join(' ')||'none')+')');process.exit(1)}
const PAGE_MD5=crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
if(process.env.FQ_PAGE_MD5&&process.env.FQ_PAGE_MD5!==PAGE_MD5){console.log('FAIL t565: measured page md5 '+PAGE_MD5+' but the run declared '+process.env.FQ_PAGE_MD5);process.exit(1)}
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const SIZES0=[[412,915],[412,934],[390,844],[360,640],[320,568],[820,1180],[1920,1080],[1056,660],[915,412]];
// --size WxH runs one size and exits, appending its verdict to FQ_RESULTS (default /tmp/t565.results), so nine short
// processes can finish inside a run cap and a killed run still leaves the verdicts of the sizes that finished
const _a=process.argv.indexOf('--size');
const SIZES=_a>0?SIZES0.filter(x=>x.join('x')===process.argv[_a+1]):SIZES0;
if(_a>0&&!SIZES.length){console.log('FAIL unknown size '+process.argv[_a+1]);process.exit(1)}
const LONG='الفريق الأحمر الكبير جدا'; // the auditor's name on live 9.63: 24 characters, the longest the setup allows
let WHERE='start',CUR=null;
process.on('uncaughtException',async(e)=>{console.log('FAIL uncaught at '+WHERE+': '+e.message);process.exit(1)});
(async()=>{
 const b=await launch(412,915,PAGE,true);const J=b.ev;CUR=b;await sl(1600);
 await J("document.fonts&&document.fonts.ready?document.fonts.ready.then(()=>1):1");await sl(120);
 await J("window.__skipCount=1;S.names=['"+LONG+"','فريق النجوم'];S.pl=[['"+LONG+"','لاعب 2'],['لاعب 3','لاعب 4']];S.cfg=normCfg({cats:[0,1,2,3,4,5,6],rows:3});bbApply();S.view='setup';start();0");await sl(300);
 // the turn changes after every award, so the next cell is the first unused one for whoever is on turn now
 // seam: with --size and no --full the board is emptied by marking every cell used and calling resume(), the app's own
 // route to its end screen. The full play-through (pick and award every cell) runs when no --size is given, or with
 // --full, and is the proof that the seam reaches the same screen.
 if(_a>0&&process.argv.indexOf('--full')<0){await J("S.used.forEach(t=>t.forEach(c=>{for(let d=0;d<c.length;d++)c[d]=1}));S.log=[{t:0,p:'"+LONG+"',c:0,d:0,ok:true,pts:3,x:null,s:4},{t:1,p:'لاعب 4',c:1,d:1,ok:true,pts:2,x:null,s:7}];resume();0");await sl(200)}
 for(let k=0;k<80&&(await J("rem(0)+rem(1)"))>0;k++){
   // the used map is indexed the same way pick() indexes it: [team][category][difficulty]
   const got=await J("(()=>{const t=S.turn;for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[t][c][d]){pick(c,d);return 1}return 0})()");
   if(!got)break;
   for(let i=0;i<12;i++){if(await J("S.view==='q'&&inQ()"))break;await sl(25)}
   await J("award()");
   // resume() is the app's own way back to the board (what a reload or the browser back runs), and it puts the game on
   // its end screen when the last cell is gone. Waiting out the reveal animation instead costs 2 s per cell.
   await J("resume()");await sl(60)
 }
 ok('the board emptied and the app is on its end screen ('+await J("S.view+' rem '+rem(0)+'/'+rem(1)")+')',(await J("S.view"))==='over');
 for(const [w,h] of SIZES){
  WHERE=w+'x'+h;
  await b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await sl(260);
  await J("dispatchEvent(new Event('resize'));0");await sl(220);
  await J("S.score=[5,5];S.tiebreak=null;render();0");await sl(520);
  // the tie screen: equal scores
  await J("S.score=[5,5];S.tiebreak=null;render();0");await sl(420);
  for(let i=0;i<25;i++){if(await J("(document.getAnimations?document.getAnimations().filter(a=>a.playState==='running'&&!(a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('svg'))).length:0)===0"))break;await sl(80)}
  const tie=JSON.parse(await J(`(()=>{const o=document.querySelector('.over');if(!o)return JSON.stringify({none:1});const bs=Array.prototype.slice.call(o.querySelectorAll('.btns button'));
   const out=bs.map(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);const m=(cs.backgroundImage||'').match(/rgb\\([^)]*\\)/g)||[cs.backgroundColor];
    return {t:(e.textContent||'').trim().slice(0,12),top:Math.round(r.top),bot:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),col:(m[0]||'').replace(/\\s/g,'')}});
   return JSON.stringify({vh:innerHeight,vw:innerWidth,n:bs.length,btns:out,overBot:Math.round(o.getBoundingClientRect().bottom),note:(()=>{const t=o.querySelector('.tie');return t?Math.round(t.getBoundingClientRect().height):0})()})})()`));
  ok(w+'x'+h+' the tie screen shows two team buttons',!tie.none&&tie.n===2);
  if(!tie.none&&tie.n===2){
   const inside=tie.btns.every(x=>x.top>=0&&x.bot<=tie.vh&&x.left>=0&&x.right<=tie.vw);
   ok(w+'x'+h+' both tie buttons are fully on screen ('+tie.btns.map(x=>x.top+'..'+x.bot).join(' , ')+' in '+tie.vh+')',inside);
   // nothing may be scaled: the block's own transform and every ancestor's, read as drawn height over layout height
   // 9.82: the tie title animates in from a small scale, and a read that lands inside that animation sees the start
   // state (title drawn at 0.30) and calls the screen scaled. It failed about one attempt in three at 320x568 and not
   // at the other sizes, which is what a timing read looks like. The ratio is polled until it settles, and only a
   // title that never settles fails.
   let sc={tr:'none',k:0};
   for(let i=0;i<25;i++){
     sc=JSON.parse(await J(`(()=>{const o=document.querySelector('.over');const b=o.querySelector('.big');return JSON.stringify({tr:getComputedStyle(o).transform,k:b.offsetHeight?b.getBoundingClientRect().height/b.offsetHeight:1})})()`));
     if((sc.tr==='none'||sc.tr==='')&&sc.k>0.97)break;
     await sl(80);
   }
   ok(w+'x'+h+' the tie block is not scaled ('+sc.tr+', title drawn at '+sc.k.toFixed(2)+')',(sc.tr==='none'||sc.tr==='')&&sc.k>0.97);
   ok(w+'x'+h+' the tie buttons keep full size and the note is not empty ('+tie.btns.map(x=>(x.bot-x.top)).join(',')+')',tie.btns.every(x=>x.bot-x.top>=44)&&tie.note>0);
   const want=['rgb(224,138,106)','rgb(121,183,171)'];
   ok(w+'x'+h+' the tie buttons use the team colours ('+tie.btns.map(x=>x.col).join(' , ')+')',tie.btns[0].col===want[0]&&tie.btns[1].col===want[1]);
  }
  // the winner screen: a 24 character team name must stay on one line, unscaled
  await J("S.score=[9,7];render();0");await sl(420);
  // the title carries a one second pop animation, so a transform read too early is the animation, not a fit
  for(let i=0;i<20;i++){if(await J("(document.getAnimations?document.getAnimations().filter(a=>a.playState==='running').length:0)===0"))break;await sl(80)}
  const win=JSON.parse(await J(`(()=>{const o=document.querySelector('.over.res');if(!o)return JSON.stringify({none:1});const big=o.querySelector('.big');if(!big)return JSON.stringify({none:1});
   const cs=getComputedStyle(big);const r=big.getBoundingClientRect();const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2;
   return JSON.stringify({txt:(big.textContent||'').trim(),h:Math.round(r.height),lh:Math.round(lh),lines:Math.round(r.height/lh),textW:big.scrollWidth,boxW:big.clientWidth,tr:cs.transform,fs:cs.fontSize})})()`));
  ok(w+'x'+h+' the winner screen renders a title',!win.none);
  // 9.63: the label and the name are two lines. The prefix used to share the line and ate about 60 px of a 274 px
  // line at 320, so the name was ellipsised and the title lost the one thing it exists to say. This check fails on
  // the 8631081 tree, where the big line reads «الفايز: <name>» and there is no label element at all.
  const lab=JSON.parse(await J(`(()=>{const o=document.querySelector('.over.res');const b=o.querySelector('.big');const l=o.querySelector('.wlab');
    const wv=S.score[0]>=S.score[1]?0:1;
    return JSON.stringify({big:b?(b.textContent||'').trim():null,name:String(S.names[wv]).trim(),lab:l?(l.textContent||'').trim():null,
      labB:l?Math.round(l.getBoundingClientRect().bottom):null,bigT:b?Math.round(b.getBoundingClientRect().top):null})})()`));
  ok(w+'x'+h+' the big line is the team name alone with «الفايز» on its own label above it ('+JSON.stringify(lab)+')',
    !!lab.lab && lab.big===lab.name && lab.labB!==null && lab.bigT!==null && lab.labB<=lab.bigT+1);
  if(!win.none){
   ok(w+'x'+h+' the winner title is one line or two with a 24 character name ('+win.lines+' lines, '+win.h+'px at '+win.lh+'px, "'+win.txt+'" )',win.lines<=2);
   // 9.63b: the whole name, always. This check used to accept an ellipsis at the floor, and that is exactly the defect
   // the auditor found on live 9.63: at 320 a 24 character name needed 356 px in a 274 px box and 82 px was cut. The
   // rule now is shrink to a 20 px floor, then wrap to a second line, and never truncate: a winner title that cuts
   // the name has failed at its only job. Fails on the 809af5c tree, where the floor is 36 px and the ellipsis takes
   // over (textW > boxW with the name cut).
   ok(w+'x'+h+' the winner title shows the whole name, shrunk and wrapped, never ellipsised ('+win.textW+' <= '+win.boxW+' at '+win.fs+', '+win.lines+' lines)',win.textW<=win.boxW+1&&win.lines<=2);
   ok(w+'x'+h+' the winner title is not scaled by a transform ('+win.tr+')',win.tr==='none'||win.tr==='');
   const ws=JSON.parse(await J(`(()=>{const o=document.querySelector('.over.res');const b=o.querySelector('.big');return JSON.stringify({tr:getComputedStyle(o).transform,k:b.offsetHeight?b.getBoundingClientRect().height/b.offsetHeight:1})})()`));
   ok(w+'x'+h+' the winner block is not scaled ('+ws.tr+', title drawn at '+ws.k.toFixed(2)+')',(ws.tr==='none'||ws.tr==='')&&ws.k>0.97);
   // the same 24 character name sits in the best player line under the podium, and it wrapped there too
   const mvp=JSON.parse(await J(`(()=>{const b=document.querySelector('.over.res small + b');if(!b)return JSON.stringify({none:1});const cs=getComputedStyle(b);const r=b.getBoundingClientRect();const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2;return JSON.stringify({txt:(b.textContent||'').trim(),lines:Math.round(r.height/lh),w:b.scrollWidth,cw:b.clientWidth,fs:cs.fontSize})})()`));
   if(mvp.none)ok(w+'x'+h+' the best player line is on the winner screen',false);
   else ok(w+'x'+h+' the best player name is one line with a 24 character name ('+mvp.lines+' lines, "'+mvp.txt.slice(0,26)+'", '+mvp.w+' in '+mvp.cw+' at '+mvp.fs+')',mvp.lines<=1);
   // 9.67: the winner screen is a result sheet, not a page. On 9.66 it was 1221 px tall at 320x568 and 1353 at 390x844
   // and the footer was stuck to the bottom of the screen on top of the bottom team card. Three rules now: the footer
   // is the page's last row, the page ends at the screen edge, and the per-player detail is folded behind one row,
   // closed by default. Opening it draws a panel over the screen, so the page must not grow and the panel scrolls
   // inside itself when its content is taller than it.
   // What this cannot prove: that the panel's own scrolling feels right on a real phone, and any size not in the list.
   // Every size in the list asserts that the closed sheet fits. 915x412 (a landscape phone) was 476 against 412 before
   // the short-height rules in 61-result-foot-phone.css, and is 412 against 412 with them.
   const sheet=JSON.parse(await J(`(()=>{const o=document.querySelector('.over.res');const f=o.querySelector('.foot');const d=o.querySelector('.detbody');const btn=o.querySelector('.detbtn');
     const r=e=>e?Math.round(e.getBoundingClientRect().height):0;
     const covered=f?[].slice.call(o.querySelectorAll('.pd,.st,.hl>div,.big,.wlab,.trophy')).filter(e=>{const x=e.getBoundingClientRect(),y=f.getBoundingClientRect();return x.height>0&&x.bottom>y.top+0.5&&x.top<y.bottom}).length:-1;
     return JSON.stringify({doc:document.scrollingElement.scrollHeight,ih:innerHeight,fpos:f?getComputedStyle(f).position:null,btn:r(btn),det:r(d),closed:!o.classList.contains('detopen'),covered:covered})})()`));
   ok(w+'x'+h+' the winner footer is the page\'s last row, not an overlay ('+sheet.fpos+', page '+sheet.doc+' of '+sheet.ih+', '+sheet.covered+' blocks under it)',sheet.fpos==='static'&&sheet.covered===0);
   ok(w+'x'+h+' the winner screen fits the screen with the details closed (page '+sheet.doc+' of '+sheet.ih+')',sheet.doc<=sheet.ih);
   ok(w+'x'+h+' the details are folded behind one row by default ('+sheet.btn+' px, body '+sheet.det+')',sheet.btn>=36&&sheet.btn<=60&&sheet.det===0&&sheet.closed);
   await J("detToggle(true);0");await sl(350);
   const sheetO=JSON.parse(await J(`(()=>{const o=document.querySelector('.over.res');const d=o.querySelector('.detbody');const r=d.getBoundingClientRect();return JSON.stringify({doc:document.scrollingElement.scrollHeight,ih:innerHeight,h:Math.round(r.height),scroll:d.scrollHeight-d.clientHeight,top:Math.round(r.top),bot:Math.round(r.bottom),vp:innerHeight})})()`));
   ok(w+'x'+h+' opening the details does not grow the page and the panel stays on the screen ('+JSON.stringify(sheetO)+')',sheetO.doc<=sheetO.ih&&sheetO.top>=0&&sheetO.bot<=sheetO.vp+1&&sheetO.h>120);
   await J("detToggle(false);0");await sl(200);
  }
 }
 const verdict=fails?'FAILED '+fails:'END SCREENS ALL PASSED (page md5 '+PAGE_MD5+')';console.log(verdict);
 if(_a>0)require('fs').appendFileSync(process.env.FQ_RESULTS||'/tmp/t565.results',process.argv[_a+1]+' '+verdict+'\n');
 process.exit(fails?1:0)})();
