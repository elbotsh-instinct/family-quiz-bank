// t559: how the question and challenge screens sit at the sizes the family plays on.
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
// This test carries a longer limit than the others (200 s in check.sh, 220 s in gate.sh instead of 110): it opens a browser
// for each of seven screen sizes, twice, and the sizes cannot run at the same time on a one-CPU machine (tried; they starve).
//
//   node t559.js <dist/index.html> [sizes-json]        FQ_SHOTS=1 also writes a screenshot per size
const {launch:launch0}=require('./cdp.js');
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
const SIZES=process.argv[3]?JSON.parse(process.argv[3]):[[390,844],[360,640],[320,568],[820,1180],[1920,1080],[1056,660],[915,412]];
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
    picBox={h:Math.round(r.height),w:Math.round(r.width),bottom:Math.round(r.bottom)};
    picClip=Math.max(0,Math.round(r.bottom-bottom));}
  const parts=[...q.children].map(e=>[e.className.replace(/\\s+/g,'.').slice(0,22),Math.round(e.getBoundingClientRect().height)]);
  return JSON.stringify({w:innerWidth,h:innerHeight,choices:rows.length,vis:vis,
    scroll:Math.max(0,Math.round(q.scrollHeight-q.clientHeight)),
    cardTop:Math.round(qr.top),cardBottom:Math.round(qr.bottom),bottom:Math.round(bottom),
    cover:cover,coverWho:[...new Set(who)],hx:Math.max(0,q.scrollWidth-q.clientWidth),pic:picBox,picClip:picClip,parts:parts,
    docScroll:Math.max(0,document.documentElement.scrollHeight-innerHeight)});
})()`;

const CLEAR="document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());0";
// A hit test that returns the page root means the box has no painted layer yet (the browser has not finished
// laying out after the size change), not that a bar covers a choice: measure again until a real answer comes.
const ANIM="(()=>{try{return document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getComputedTiming().iterations!==Infinity).length}catch(e){return 0}})()";
const M=async(J)=>{for(let i=0;i<50;i++){if(await J(ANIM)===0)break;await sl(100)}let r;for(let i=0;i<8;i++){r=JSON.parse(await J(MEASURE));if(!(r.coverWho||[]).some(n=>/fq-lay/.test(n)))return r;await sl(300)}return r};
const mk=(pic,plain,short)=>`(()=>{
  window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};
  sample();S.names=['فريق الصقور','فريق النمور'];start();
  const q=S.bank[S.turn][0][0];
  q.q=${JSON.stringify(short?'سؤال قصير':'سؤال تجريبي للقياس فيه كلام طويل شوية عشان نشوف السؤال بياخد كام سطر على الموبايل')};
  q.a='الجواب الصح';q.ex='';q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
  q.imgs=${pic?"['lm/tall']":"[]"};q.ialt=${pic?"['صورة']":"[]"};q.cat=0;q.d=1;
  S.view='board';pick(0,0);${plain?'':'S.cur.halved=true;'}render();
  // the start splash removes itself after 2.3 s; a measurement taken under it is a measurement of the splash
  document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());return 0})()`;

(async()=>{
  const PORT=await freePort()||8765;
  const srv=spawn('python3',['-m','http.server',String(PORT),'--directory',D],{stdio:'ignore'});
  const up=async()=>{for(let i=0;i<50;i++){try{const r=await fetch('http://127.0.0.1:'+PORT+'/index.html');if(r.ok)return true}catch(e){}await sl(200)}return false};
  if(!await up()){console.log('FAIL t559 local server did not start on port '+PORT);process.exit(1)}
  const runSize=async([W,H])=>{
    const b=await launch(W,H,'http://127.0.0.1:'+PORT+'/index.html',W<1000);
    const J=b.ev;await sl(600);
    await J(mk(false));await sl(900);await J(CLEAR);await sl(120);
    const qm=await M(J);
    console.log('Q    '+W+'x'+H+' '+JSON.stringify(qm));
    await J(mk(true));await sl(900);await J(CLEAR);await sl(120);
    const pm=await M(J);
    console.log('P    '+W+'x'+H+' '+JSON.stringify(pm));
    // T: a tall picture and the help row, no choices lifeline (the shape t460 caught). The help row must end above the action bar.
    // The case that slipped through: the card does NOT scroll internally, yet the help row ends under the action
    // bar. Measured with the same rule t460 uses, plus the card edge.
    await J(mk(true,true,false));await sl(1500);await J(CLEAR);await sl(150);
    // FQ_PLANT=shrink squeezes the picture to 48 px, to show the over-shrink guard failing (never set in the gate)
    if(process.env.FQ_PLANT==='shrink'){await J("(()=>{const st=document.createElement('style');st.textContent='.pics,.pics .pic{height:48px!important;min-height:0!important;max-height:48px!important;flex:0 0 48px!important}';document.head.appendChild(st);0})()");await sl(300)}
    const tm=JSON.parse(await J(`(()=>{const c=document.querySelector('html[data-view="q"] .q.q2');const cr=c.getBoundingClientRect();const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);const okb=bs.find(b=>b.innerText.includes('صح'));const lf=bs.filter(b=>/اختيارات|تلميح|غيّر/.test(b.innerText));if(!okb||!lf.length)return JSON.stringify({err:1});return JSON.stringify({lfBottom:Math.round(Math.max(...lf.map(b=>b.getBoundingClientRect().bottom))),barTop:Math.round(okb.getBoundingClientRect().top),cardBottom:Math.round(cr.bottom),sh:c.scrollHeight,ch:c.clientHeight,picH:Math.round((c.querySelector('.pics .pic')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height)})})()`));
    console.log('T    '+W+'x'+H+' '+JSON.stringify(tm));
    if((W>=900||H>=1000)&&H>=600)ok(W+'x'+H+': a picture question with the choices showing keeps at least 120 px of picture: '+(pm.pic?pm.pic.h:0),!!pm.pic&&pm.pic.h>=120);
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
    ok(W+'x'+H+': four choices visible on a plain question',qm.vis===4);
    ok(W+'x'+H+': no bar covers a choice on the challenge screen',cm.cover===0);
    ok(W+'x'+H+': four choices visible on the challenge screen',cm.vis===4);
    ok(W+'x'+H+': the whole picture is on screen',pm.picClip===0);
    ok(W+'x'+H+': with a tall picture the help row ends above the action bar',!tm.err&&tm.lfBottom<=Math.min(tm.barTop,tm.cardBottom)+1);
    // Over-shrink guard: a fit-only check passes a picture squeezed to the floor on a screen with room to spare.
    // On a tall screen the picture, with no choices lifeline and a short question, must keep a real size.
    if(H>=1000)ok(W+'x'+H+': a tall screen with room keeps a real picture (not the 48 px floor): '+tm.picH,tm.picH>=200);
    if(process.env.FQ_SHOTS){await J(mk(false));await sl(400);await b.shot(`${SD}/t559_q_${W}x${H}.png`);
      await J(mk(true));await sl(400);await b.shot(`${SD}/t559_p_${W}x${H}.png`);}
    b.close();
  };
  const runHome=async([W,H])=>{
    const hb=await launch(W,H,'http://127.0.0.1:'+PORT+'/index.html',W<1000);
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
  };
  // Sequential on purpose. Running the sizes at the same time was tried: this machine has one CPU, the browsers
  // starve each other, and sizes never finished. Each size is a main run and then a home run; the home launches
  // need the HOME_ON switch, set around them only.
  for(const sz of SIZES){await runSize(sz);process.env.HOME_ON='1';try{await runHome(sz)}finally{delete process.env.HOME_ON}}
  srv.kill();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)
})().catch(e=>{console.log('FAIL t559 crashed: '+((e&&e.message)||e));process.exit(1)});
