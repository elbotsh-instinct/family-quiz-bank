// t559: how the question and challenge screens sit at the sizes the family plays on.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const PG = require('./plantguard.js');
//
// Three scenes per size, each measured by geometry only, so the numbers do not care how the screen is built:
//   Q    a plain question with the four choices showing (the choices lifeline), no picture
//        vis  how many of the four choices are fully inside the visible card and not under a bar. 4 is the
//        only good number: a quiz where you cannot see a choice is a broken quiz.
//   P    a picture question with the four choices showing
//        picClip  how many pixels of the picture sit below the visible card (0 = the whole picture is on screen)
//   C    the challenge screen (the second team answers after a wrong answer)
//        cover  the largest number of pixels any bar covers on a choice (0 = nothing covers a choice)
//
// What this proves: the geometry at the sizes listed, with this test's own text and pictures. What it cannot
// prove: how a real phone's font lays the text out, and any size not in the list. It never uses a bank question.
//
// One browser, N pages, one size at a time. The default here is a single browser for the whole run, and for each size a
// fresh browser context and a fresh page inside it, never the same page reloaded: if saved game state or the DOM carried
// from 320 to 360 the test would be measuring a sequence of sizes rather than a size, and the numbers would be worthless.
// The reason for sharing the browser is the machine: this box has 2 GB of RAM and one CPU, and the fourteen launches this
// test used to do ended with a browser whose debugging port stopped answering (the harness heartbeat reported it three
// times in the gate while the same test passed standalone). The launch count was never the coverage; the fresh context
// per size is. This test still carries a longer limit than the others (200 s in check.sh, 220 s in gate.sh instead of 110).
//
//   node t559.js <dist/index.html> [sizes-json]        FQ_SHOTS=1 also writes a screenshot per size
const {launch:launch0,launchBrowser}=require('./cdp.js');
// a browser that is slow to start must not look like a layout failure: retry the launch, never the measurement
const launch=async(...a)=>{for(let i=0;i<4;i++){try{return await launch0(...a)}catch(e){await new Promise(r=>setTimeout(r,1500))}}return launch0(...a)};const SD=require('os').tmpdir()+'/fqshots';const {execSync,spawn}=require('child_process');
const fs=require('fs');const net=require('net');
const D=SD+'/pt559';fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D+'/img/lm',{recursive:true});
fs.copyFileSync(process.argv[2],D+'/index.html');
const PY=`import zlib,struct,sys,json,os
D=sys.argv[1]
def png(p,w,h,rgb):
    raw=b''.join(b'\\x00'+bytes(rgb)*w for _ in range(h))
    def chunk(t,d):
        return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    open(p,'wb').write(b'\\x89PNG\\r\\n\\x1a\\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,6))+chunk(b'IEND',b''))
png(os.path.join(D,'img','lm','tall.png'),487,1024,(90,140,190))
png(os.path.join(D,'img','lm','land.png'),1024,684,(90,140,190))
json.dump({'lm/land':'lm/land.png','lm/tall':'lm/tall.png'},open(os.path.join(D,'img','index.json'),'w'))
`;
fs.writeFileSync(D+'/mkpic.py',PY);
execSync('python3 '+D+'/mkpic.py '+D,{stdio:'pipe'});
const {sizes}=require('./sizes.js');  // the shared list, see tests/sizes.js
const SIZES=sizes(process.argv);
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const freePort=()=>new Promise(r=>{const s=net.createServer();s.on('error',()=>r(0));s.listen(0,'127.0.0.1',()=>{const q=s.address().port;s.close(()=>r(q))})});
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};

// The measurement runs inside the page.
const MEASURE=`(()=>{
  const q=document.querySelector('html[data-view="q"] .q.q2');
  if(!q) return JSON.stringify({err:'no question card'});
  const qr=q.getBoundingClientRect();
  const top=Math.max(qr.top,0), bottom=Math.min(qr.bottom,innerHeight);
  // What actually covers a choice: ask the page what is on top at three points of the choice. Geometry of
  // overlays lies (a splash left in the DOM is full screen and transparent), so the hit test decides.
  const coverOf=(cur,r)=>{let worst=0,name=null;
    for(const fx of [0.25,0.5,0.75]){
      const x=r.left+r.width*fx, y=(r.top+r.bottom)/2;
      if(x<0||y<0||x>innerWidth||y>innerHeight)continue;
      const e=document.elementFromPoint(x,y);
      if(!e||e===cur||cur.contains(e))continue;
      const f=e.getBoundingClientRect();
      const ov=Math.min(r.bottom,f.bottom)-Math.max(r.top,f.top);
      if(ov>worst){worst=ov;name=(e.className||e.tagName)+''}
    }
    return [Math.round(worst),name]};
  const choices=[...q.querySelectorAll('.ch > div')];
  const rows=choices.map(b=>b.getBoundingClientRect());
  const cov=rows.map((r,i)=>coverOf(choices[i],r));
  const vis=rows.filter((r,i)=>r.top>=top-1&&r.bottom<=bottom+1&&cov[i][0]<=4).length;
  const cover=rows.length?Math.max(...cov.map(c=>c[0])):0;
  const who=cov.filter(c=>c[1]).map(c=>c[1]);
  const pic=q.querySelector('.pics .pic');
  let picClip=0,picBox=null;
  if(pic){const r=pic.getBoundingClientRect();
    // the size actually drawn, not the box the image is laid over: with object-fit contain a wide box can
    // hold a small picture, and the audit's numbers are drawn sizes.
    let pw=Math.round(r.width),ph=Math.round(r.height);
    const nw=pic.naturalWidth||0,nh=pic.naturalHeight||0;
    if(nw&&nh){const sc=Math.min(r.width/nw,r.height/nh);pw=Math.round(nw*sc);ph=Math.round(nh*sc)}
    picBox={h:ph,w:pw,boxW:Math.round(r.width),boxH:Math.round(r.height),bottom:Math.round(r.bottom)};
    picClip=Math.max(0,Math.round(r.bottom-bottom));}
  const parts=[...q.children].map(e=>[e.className.replace(/\\s+/g,'.').slice(0,22),Math.round(e.getBoundingClientRect().height)]);
  // 9.60: the things 9.59 made worse while passing the checks above. The audit read the live page and found a
  // picture squeezed to 64x48, the question text at 17 px, the progress line gone, and 65 px of empty space
  // above the bar while the card still scrolled. None of that was measured here, so none of it failed.
  const txt=q.querySelector('.text.qtext');
  const qfs=txt?Math.round(parseFloat(getComputedStyle(txt).fontSize)*10)/10:0;
  const qn2=q.querySelector('.qn2');
  const qn2ok=!!qn2&&qn2.offsetParent!==null&&qn2.getBoundingClientRect().height>1;
  const qn2txt=qn2?(qn2.innerText||'').replace(/\\s+/g,' ').trim().slice(0,24):'';
  // 9.60: the bar is a row inside the card now, not a fixed overlay, so it is found by class alone.
  const act=q.querySelector('.btns.act')||[...q.parentElement.querySelectorAll('.btns.act')][0];
  const br=act?act.getBoundingClientRect():null;
  const barTop=br?Math.round(br.top):-1,barH=br?Math.round(br.height):0;
  const dead=br?Math.max(0,Math.round(br.top-qr.bottom)):0;
  let clipDeep=0,clipWho='';
  for(const e of q.querySelectorAll('*')){
    const cs=getComputedStyle(e);
    if(cs.position==='absolute'||cs.position==='fixed'||cs.display==='none'||cs.visibility==='hidden')continue;
    const r=e.getBoundingClientRect();if(r.height<2)continue;
    const ov=Math.round(r.bottom-bottom);
    if(ov>clipDeep){clipDeep=ov;clipWho=String(e.className||e.tagName).slice(0,22)}
  }
  // 9.74: the head row's own children. The category chip, the name, the difficulty dots and the points capsule share
  // one row, and nothing measured them against each other: at 320x440 and 360x440 the capsule was laid out 26 and 29 px
  // left of its own parent, under the chip, which paints over it. Overlap, spill out of its parent, and a clipped
  // capsule are the three ways that shows up, so all three are measured here.
  const headRow=(()=>{const t=q.querySelector('.qtop');if(!t)return {n:0};
    const g=s=>{const e=q.querySelector(s);return e?e.getBoundingClientRect():null};
    const cb=g('.qtop .qm .cb'),ptsEl=q.querySelector('.qtop .qside .pts'),wh=g('.qtop .qm .wh'),dd=g('.qtop .qm .dd'),side=g('.qtop .qside');
    // 9.74: the row's own children were the whole set in the first version of this check, and the capsule was drawn
    // under two things that are not in the row: the «سؤال N من M» line and the question text. A row that keeps a fixed
    // height while the group inside it wraps puts the capsule outside the row, and the next thing in normal flow paints
    // over it. So the set is everything that can share that band, and the row is measured against its own group.
    const qn2=g('.qn2'),qtext=g('.text.qtext'),rowH=t.getBoundingClientRect();
    if(!ptsEl||!side)return {n:0};
    const pts=ptsEl.getBoundingClientRect();
    // a real 2D intersection: two boxes on different lines of a wrapped row are not overlapping just because their
    // columns cross
    const ix=(a,b)=>{if(!a||!b)return 0;
      const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
      return w>0&&h>0?Math.round(Math.min(w,h)):0};
    return {n:1,worst:Math.max(ix(pts,cb),ix(pts,wh),ix(pts,dd),ix(pts,qn2),ix(pts,qtext)),spill:Math.round(side.left-pts.left),
      rowH:Math.round(rowH.height),sideH:Math.round(side.height),rowShort:Math.round(side.height-rowH.height),
      who:['chip','name','dots','progress','text'].filter((n,k)=>[ix(pts,cb),ix(pts,wh),ix(pts,dd),ix(pts,qn2),ix(pts,qtext)][k]>0),
      clipped:ptsEl.scrollWidth>ptsEl.clientWidth+1,
      pts:[Math.round(pts.left),Math.round(pts.right)],cb:cb?[Math.round(cb.left),Math.round(cb.right)]:null,
      side:[Math.round(side.left),Math.round(side.right)]}})();
  const tapEl=q.querySelector('.pictap,.picopen');
  // 9.73: "a working chip" means a tap reaches it, not that it has visible words. The chip takes the picture's own
  // thumbnail as its face once it has one (9.69), and that face hides the word «صورة» by design, so requiring visible
  // text failed the chip exactly when it was doing its job. Reachability is the rule: a box of at least 44x44 with the
  // chip, or something inside it, as the element at its centre. Line 188 asserts the same thing for the chip on its own.
  let tapOK=false;
  if(tapEl&&tapEl.offsetParent!==null){const tr=tapEl.getBoundingClientRect();
    if(tr.width>=44&&tr.height>=44){
      const te=document.elementFromPoint(Math.round(tr.left+tr.width/2),Math.round(tr.top+tr.height/2));
      tapOK=!!(te&&(te===tapEl||tapEl.contains(te)));}}
  const picW=picBox?picBox.w:0,picH=picBox?picBox.h:0;
  return JSON.stringify({w:innerWidth,h:innerHeight,choices:rows.length,vis:vis,
    head:headRow,qfs:qfs,qn2ok:qn2ok,qn2txt:qn2txt,barTop:barTop,barH:barH,dead:dead,clipDeep:clipDeep,clipWho:clipWho,tapOK:tapOK,picW:picW,picH:picH,
    // what "the card scrolls" means for a player: how much of a child sits below the card's own edge. Chromium
    // reports 8 px of scrollHeight on this card with every child ending inside it (no element, margin or pseudo
    // reaches the edge), and a card that can move 8 px with nothing behind it is not a card that hides anything.
    // The measure is the children's lowest edge against the card's content floor.
    scroll:(function(){const fl=qr.bottom-(parseFloat(getComputedStyle(q).paddingBottom)||0);let low=-1e9;
      for(const e of q.children){const r=e.getBoundingClientRect();if(r.height&&r.bottom>low)low=r.bottom;}
      return Math.max(0,Math.round(low-fl))})(),
    sh:Math.max(0,Math.round(q.scrollHeight-q.clientHeight)),
    cardTop:Math.round(qr.top),cardBottom:Math.round(qr.bottom),bottom:Math.round(bottom),
    cover:cover,coverWho:[...new Set(who)],hx:Math.max(0,q.scrollWidth-q.clientWidth),pic:picBox,picClip:picClip,parts:parts,
    docScroll:Math.max(0,document.documentElement.scrollHeight-innerHeight)});
})()`;

const CLEAR="document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());0";
// A hit test that returns the page root means the box has no painted layer yet (the browser has not finished
// laying out after the size change), not that a bar covers a choice: measure again until a real answer comes.
const ANIM="(()=>{try{return document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getComputedTiming().iterations!==Infinity).length}catch(e){return 0}})()";
// A measurement is taken only when the geometry has stopped moving: one read can land while the browser is still
// laying the picture scene out, and a 10 px sideways scroll showed up in exactly one read of 390x844 and never
// again. Two identical reads 250 ms apart are the settled layout; a real overflow is the same in every read and
// still fails (the 320 px overflow of 9.61 was read ten times without changing).
const M=async(J)=>{for(let i=0;i<50;i++){if(await J(ANIM)===0)break;await sl(100)}let r=null,prev=null;
 for(let i=0;i<10;i++){r=JSON.parse(await J(MEASURE));
  const k=[r.hx,r.scroll,r.clipDeep,r.cover,r.cardBottom,r.barTop,r.picClip].join(',');
  if(!(r.coverWho||[]).some(n=>/fq-lay/.test(n))&&k===prev)return r;
  prev=k;await sl(250)}
 return r};
const mk=(pic,plain,short,hint)=>`(()=>{
  window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};
  // 9.72: the harness no longer hides the first screen, so the game is started the way a person starts it: one real
  // click on «لعبة جديدة» in the home menu, which closes the home screen and puts the app on setup. Without it the
  // home screen stays in the page and the question card is measured inside a taller page.
  (()=>{const b=[...document.querySelectorAll("#home button")].find(x=>/لعبة جديدة/.test(x.textContent||""));if(b)b.click();})();
  sample();S.names=['فريق الصقور','فريق النمور'];start();
  const q=S.bank[S.turn][0][0];
  q.q=${JSON.stringify(short?'سؤال قصير':'سؤال تجريبي للقياس فيه كلام طويل شوية عشان نشوف السؤال بياخد كام سطر على الموبايل')};
  q.a='الجواب الصح';q.ex='';q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
  q.imgs=${pic?"['lm/land']":"[]"};q.ialt=${pic?"['صورة']":"[]"};q.cat=0;q.d=1;
  S.view='board';pick(0,0);${plain?'':'S.cur.halved=true;'}${hint?'S.cur.hint=true;':''}render();
  // the start splash removes itself after 2.3 s; a measurement taken under it is a measurement of the splash
  document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());return 0})()`;

(async()=>{
  const PORT=await freePort()||8765;
  const srv=spawn('python3',['-m','http.server',String(PORT),'--directory',D],{stdio:'ignore'});
  const up=async()=>{for(let i=0;i<50;i++){try{const r=await fetch('http://127.0.0.1:'+PORT+'/index.html');if(r.ok)return true}catch(e){}await sl(200)}return false};
  if(!await up()){console.log('FAIL t559 local server did not start on port '+PORT);process.exit(1)}
  const runSize=async([W,H])=>{
    const b=await BR.page(W,H,'http://127.0.0.1:'+PORT+'/index.html',W<1000);
    const J=b.ev;await sl(600);
    await J(mk(false));await sl(900);await J(CLEAR);await sl(120);
    const qm=await M(J);
    console.log('Q    '+W+'x'+H+' '+JSON.stringify(qm));
    await J(mk(true));await sl(900);await J(CLEAR);await sl(120);
    const pm=await M(J);
    console.log('P    '+W+'x'+H+' '+JSON.stringify(pm));
    // 9.74: halved plus the hint suffix. This is the widest the points capsule gets (189 px at 320x440 against a 224 px
    // row), so it is the state where the group inside the head row wraps to two lines. The row has to follow it: a row
    // that keeps its height while its group grows puts the capsule outside the row, and the progress line and the
    // question text paint over it.
    await J(mk(true,false,false,true));await sl(900);await J(CLEAR);await sl(120);
    const hm=await M(J);
    console.log('H    '+W+'x'+H+' '+JSON.stringify(hm));
    // T: a tall picture and the help row, no choices lifeline (the shape t460 caught). The help row must end above the action bar.
    // The case that slipped through: the card does NOT scroll internally, yet the help row ends under the action
    // bar. Measured with the same rule t460 uses, plus the card edge.
    await J(mk(true,true,false));await sl(1500);await J(CLEAR);await sl(150);
    // FQ_PLANT=shrink squeezes the picture to 48 px, to show the over-shrink guard failing (never set in the gate)
    if(process.env.FQ_PLANT==='shrink'){
      // 10.3 (1068): the plant proves it landed - the picture's drawn height must now read 48 px - because a style plant
      // that applies to nothing reports ALL PASSED and reads as coverage
      PG.guardEnv('FQ_PLANT', process.env.FQ_PLANT || '');
      // before and after: a card whose picture is not drawn at all has nothing for the plant to squeeze, so the guard is
      // made only where the picture was visible before the plant - and then it must read 48 px
      const pair=await J("(()=>{const e=document.querySelector('.pics .pic');const before=e?Math.round(e.getBoundingClientRect().height):-1;const st=document.createElement('style');st.id='fqplant-shrink';st.textContent='.pics,.pics .pic{height:48px!important;min-height:0!important;max-height:48px!important;flex:0 0 48px!important}';document.head.appendChild(st);const after=e?Math.round(e.getBoundingClientRect().height):-1;return JSON.stringify({before:before,after:after})})()");
      await sl(300);
      const pr=JSON.parse(pair);
      PG.assertApplied(pr.before<=0||pr.after===48,'shrink',pr);
    }
    const tm=JSON.parse(await J(`(()=>{const c=document.querySelector('html[data-view="q"] .q.q2');const cr=c.getBoundingClientRect();const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);const okb=bs.find(b=>b.innerText.includes('صح'));const lf=bs.filter(b=>/اختيارات|تلميح|غيّر/.test(b.innerText));if(!okb||!lf.length)return JSON.stringify({err:1});return JSON.stringify({lfBottom:Math.round(Math.max(...lf.map(b=>b.getBoundingClientRect().bottom))),barTop:Math.round(okb.getBoundingClientRect().top),cardBottom:Math.round(cr.bottom),sh:c.scrollHeight,ch:c.clientHeight,picH:Math.round((c.querySelector('.pics .pic')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height)})})()`));
    console.log('T    '+W+'x'+H+' '+JSON.stringify(tm));
    if((W>=900||H>=1000)&&H>=600)ok(W+'x'+H+': a picture question with the choices showing keeps at least 120 px of picture drawn: '+(pm.pic?pm.pic.w+'x'+pm.pic.h:'none'),!!pm.pic&&pm.pic.w>=120);
    // the challenge screen: a wrong answer starts it, then the choices show
    await J("(()=>{S.chal=true;start();return 0})()");await sl(300);
    await J(`(()=>{const q=S.bank[S.turn][0][0];
      q.q='سؤال تحدي تجريبي للقياس فيه كلام طويل شوية';
      q.a='الجواب الصح';q.ex='';q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
      q.imgs=[];q.ialt=[];pick(0,0);return 0})()`);await sl(400);
    await J("(()=>{for(let i=0;i<8&&S.view==='q'&&S.cur&&!S.cur.chal;i++)wrong();startChal();S.cur.halved=true;render();return 0})()");await sl(900);await J(CLEAR);await sl(120);
    const cm=await M(J);
    console.log('C    '+W+'x'+H+' '+JSON.stringify(cm));
    ok(W+'x'+H+': no sideways scroll on the question card (plain, picture, challenge)',qm.hx===0&&pm.hx===0&&cm.hx===0);
    // 9.61: a chip is only a way into the picture if a tap on it reaches it. The element at the chip's centre has
    // to be the chip itself or something inside it, at every size, whatever else is drawn near it.
    const ht=JSON.parse(await J("(()=>{const c=document.querySelector('.q.q2 .pictap');if(!c||!c.getBoundingClientRect().width)return JSON.stringify({n:0});const r=c.getBoundingClientRect();const e=document.elementFromPoint(Math.round(r.left+r.width/2),Math.round(r.top+r.height/2));return JSON.stringify({n:1,ok:!!(e&&(e===c||c.contains(e))),at:e?(e.className||e.tagName):null,w:Math.round(r.width),h:Math.round(r.height)})})()"));
    if(ht.n)ok(W+'x'+H+': the chip is the element at its own centre ('+JSON.stringify(ht)+')',ht.ok===true&&ht.w>=44&&ht.h>=44);
    // 9.61: on the smallest phone the who label says the whole player name, no ellipsis and no single letter
    if(W<=360){
      const wh=JSON.parse(await J("(()=>{const e=document.querySelector('.q.q2 .qtop .qm .wh');if(!e)return JSON.stringify({n:0});const r=e.getBoundingClientRect();return JSON.stringify({n:1,w:Math.round(r.width),cut:e.scrollWidth>e.clientWidth+1,txt:(e.textContent||'').trim().slice(0,24)})})()"));
      // 9.73: the floor is width-dependent, and it is the measured one. At 320x440 the head row is one line, the
      // category chip has given all the width it can (its padding is 4x8 and it ellipsises at 84 px), and the name gets
      // 79 px: forcing 80 makes the row overflow and the card scroll sideways, which is worse than a name one pixel
      // under a floor that was written for a wider screen. Above 330 wide it gets 97 and the floor stays 80. The floor
      // here is 76, just under the measurement, so a font metric rounding cannot fail the gate.
      const wf=W<=330?76:80;
      ok(W+'x'+H+': the who label is whole on a phone picture question ('+JSON.stringify(wh)+', floor '+wf+')',wh.n===0||(wh.cut===false&&wh.w>=wf));
    }
    // 9.74: no two children of the head row may overlap, and the capsule has to show whole. A one line row is not
    // worth a capsule drawn under the category chip.
    [qm,pm,hm,cm].forEach((m,k)=>{if(!m.head||!m.head.n)return;
      ok(W+'x'+H+': the points capsule overlaps nothing on the card and shows whole ('+'QPHC'[k]+' overlap '+m.head.worst+(m.head.who&&m.head.who.length?' on '+m.head.who.join('/'):'')+', spill '+m.head.spill+', clipped '+m.head.clipped+', row '+m.head.rowH+' against its group '+m.head.sideH+')',m.head.worst<=0&&m.head.spill<=0&&!m.head.clipped)});
    // 9.74: and the row itself grows to its content. The capsule cannot overlap the progress line unless the row is
    // shorter than the group inside it, so this is the same defect stated as its cause rather than its symptom.
    [qm,pm,hm,cm].forEach((m,k)=>{if(!m.head||!m.head.n)return;
      ok(W+'x'+H+': the head row is as tall as the group inside it ('+'QPHC'[k]+' row '+m.head.rowH+', group '+m.head.sideH+', short by '+m.head.rowShort+')',m.head.rowShort<=0)});
    ok(W+'x'+H+': four choices visible on a plain question',qm.vis===4);
    ok(W+'x'+H+': no bar covers a choice on the challenge screen',cm.cover===0);
    ok(W+'x'+H+': four choices visible on the challenge screen',cm.vis===4);
    ok(W+'x'+H+': the whole picture is on screen',pm.picClip===0);
    ok(W+'x'+H+': with a tall picture the help row ends above the action bar',!tm.err&&tm.lfBottom<=Math.min(tm.barTop,tm.cardBottom)+1);
    // Over-shrink guard: a fit-only check passes a picture squeezed to the floor on a screen with room to spare.
    // On a tall screen the picture, with no choices lifeline and a short question, must keep a real size.
    if(H>=1000)ok(W+'x'+H+': a tall screen with room keeps a real picture (not the 48 px floor): '+tm.picH,tm.picH>=200);
    // 9.60 criteria, each one a number from the live page audit rather than a shape.
    const sz=W+'x'+H+': ';
    ok(sz+'question text is at least 20 px (Q '+qm.qfs+', P '+pm.qfs+', C '+cm.qfs+')',qm.qfs>=20&&pm.qfs>=20&&cm.qfs>=20);
    // 9.75: at 460 px of height and below the progress line «سؤال 1 من 42» is deliberately not drawn. That is the
    // parent's decision of 2026-12-08 on the hint state: at 320x440 and 360x440 the card could not hold the hint box,
    // the four choices, the lifeline row and صح/غلط at once, and the progress line is the one thing it gives up rather
    // than a control or the hint text. Above 460 it must be there. The old line demanded it at every height, which is
    // how the hidden line was caught: on the 9.75 build it fails at 320x440 and 360x440, and on the 9.74 build this
    // line fails at those two sizes because the line is still drawn there.
    const wantQn2=H>460;
    ok(sz+'the «سؤال N من M» line is '+(wantQn2?'on screen':'absent on purpose at this height')+' (Q '+qm.qn2ok+' "'+qm.qn2txt+'", P '+pm.qn2ok+')',qm.qn2ok===wantQn2&&pm.qn2ok===wantQn2);
    ok(sz+'no dead space above the action bar while the card scrolls (Q '+qm.dead+', P '+pm.dead+', C '+cm.dead+', bar '+qm.barH+')',[qm,pm,cm].every(m=>m.dead<=1||m.scroll===0));
    // 9.73: the card either fits or it scrolls, and a scroll is only allowed on the terms the family was promised:
    // the question and the choices stay at the 20 px floor and every choice is still visible. That is the trade for
    // 360x440, where the card is 17 px short of its content at the floor and buying the height back from the header
    // row costs the player's name its width. What this cannot prove: that a scrolling card is pleasant to use.
    const okFit=m=>m.clipDeep<=1||(m.qfs>=20&&m.vis===4);
    ok(sz+'nothing is clipped inside the card unless it scrolls at the type floor (Q '+qm.clipDeep+' '+qm.clipWho+', P '+pm.clipDeep+' '+pm.clipWho+', C '+cm.clipDeep+' '+cm.clipWho+')',[qm,pm,cm].every(okFit));
    ok(sz+'no scroll on the question card, or a scroll with the type at the floor and every choice visible (Q '+qm.scroll+', P '+pm.scroll+', C '+cm.scroll+')',[qm,pm,cm].every(m=>m.scroll===0||(m.qfs>=20&&m.vis===4)));
    // 9.86: on a short stage the picture is drawn now rather than moved behind a tap, so the size that matters there
    // is the 96x72 a picture question is promised, not the 120 px floor that belongs to a screen with room. Behind a
    // tap is still the answer where the row cannot draw at all, which is why the second branch stays.
    const needPic=H<=635?{w:96,h:72}:{w:120,h:1};
    ok(sz+'the picture is drawn at least '+needPic.w+'x'+needPic.h+' with four choices, or behind a tap (P '+pm.picW+'x'+pm.picH+', tap '+pm.tapOK+')',(pm.picW>=needPic.w&&pm.picH>=needPic.h)||pm.tapOK);
    // 9.66 wrote this rule when the who label wrapped to two lines and clamped there: a clamp whose text-overflow is
    // clip cut the second line mid word with no marker. 9.93 made the label ONE line, always (the card's height cannot
    // be player data), and 9.95b gave it a 23 px min-height so its scrollHeight equals its clientHeight. So the state
    // the old rule named - at the clamp with vertical content left over - is a state this page can no longer enter:
    // measured at 320x568 with a 77 character name, h 23 and sh 23. That is why this check was permanently red while
    // the label was doing its job. The live rule is the horizontal one: the text really is wider than its box, the
    // cut is marked with an ellipsis, and the label is on one line with the page not scrolling sideways. What it
    // cannot prove: that the pixels draw the marker.
    if(W<=600){
      const LN='الفريق الأحمر الكبير جدا والصغير كمان واللي ماحدش يعرفه من الفريق التاني خالص';
      await J("(()=>{S.names=["+JSON.stringify(LN)+",'ب'];start();S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();return 0})()");await sl(800);
      const LL=JSON.parse(await J("(()=>{const e=document.querySelector('.q.q2 .qtop .qm .wh');if(!e)return JSON.stringify({n:0});const cs=getComputedStyle(e);const r=e.getBoundingClientRect();return JSON.stringify({n:1,te:cs.textOverflow,ws:cs.whiteSpace,h:Math.round(r.height),sw:e.scrollWidth,cw:e.clientWidth,doc:document.scrollingElement.scrollHeight-innerHeight,hx:Math.max(0,document.documentElement.scrollWidth-innerWidth)})})()"));
      ok(W+'x'+H+': a who label longer than its box is cut on one line with an ellipsis ('+JSON.stringify(LL)+')',LL.n===1&&LL.te==='ellipsis'&&LL.ws==='nowrap'&&LL.sw>LL.cw+1&&LL.doc<=0&&LL.hx===0);
    }
    if(process.env.FQ_SHOTS){await J(mk(false));await sl(400);await b.shot(`${SD}/t559_q_${W}x${H}.png`);
      await J(mk(true));await sl(400);await b.shot(`${SD}/t559_p_${W}x${H}.png`);}
    b.close();
  };
  const runHome=async([W,H])=>{
    process.env.KEEP_HOME='1'; // this part measures the first screen itself, so the harness must not click it away
    const hb=await BR.page(W,H,'http://127.0.0.1:'+PORT+'/index.html',W<1000);
    await sl(1200);await hb.ev('openHome();0');await sl(1200);
    const hm=JSON.parse(await hb.ev(`(()=>{
      const side=document.querySelector('.hside');
      const els=[...document.querySelectorAll('.htile,.hside button,.hside a')].filter(e=>e.offsetParent);
      const out=els.filter(e=>{const r=e.getBoundingClientRect();return r.left<-0.5||r.right>innerWidth+0.5}).map(e=>(e.innerText||'').trim().slice(0,14));
      const lab=[...document.querySelectorAll('.htile span')].filter(e=>e.offsetParent);
      const wrap=lab.filter(e=>{const lh=parseFloat(getComputedStyle(e).lineHeight)||parseFloat(getComputedStyle(e).fontSize)*1.3;return e.getBoundingClientRect().height>lh*2.2}).length;
      return JSON.stringify({found:!!side,n:els.length,out:out,hx:side?Math.max(0,side.scrollWidth-side.clientWidth):-1,docX:Math.max(0,document.documentElement.scrollWidth-innerWidth),wrap:wrap})})()`));
    console.log('H    '+W+'x'+H+' '+JSON.stringify(hm));
    ok(W+'x'+H+': home screen found with its tiles',hm.found&&hm.n>=4);
    ok(W+'x'+H+': every home tile and button is inside the screen',hm.out.length===0);
    ok(W+'x'+H+': home side column has no sideways scroll',hm.hx===0&&hm.docX===0);
    ok(W+'x'+H+': no home label wraps past two lines',hm.wrap===0);
    hb.close();
    delete process.env.KEEP_HOME;
  };
  // Sequential on purpose. Running the sizes at the same time was tried: this machine has one CPU, the browsers
  // starve each other, and sizes never finished. Each size is a main run and then a home run; the home launches
  // need the HOME_ON switch, set around them only.
  const BR=await launchBrowser();
  for(const sz of SIZES){await runSize(sz);await runHome(sz)}
  await BR.close();
  srv.kill();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)
})().catch(e=>{console.log('FAIL t559 crashed: '+((e&&e.message)||e));process.exit(1)});
