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
//   node t559.js <dist/index.html> [sizes-json]        FQ_SHOTS=1 also writes a screenshot per size
const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const {execSync,spawn}=require('child_process');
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
const SIZES=process.argv[3]?JSON.parse(process.argv[3]):[[320,568],[360,640],[375,667],[390,844],[414,896],[768,1024],[1920,1080]];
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
    cover:cover,coverWho:[...new Set(who)],pic:picBox,picClip:picClip,parts:parts,
    docScroll:Math.max(0,document.documentElement.scrollHeight-innerHeight)});
})()`;

const CLEAR="document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());0";
const mk=(pic)=>`(()=>{
  window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};
  sample();S.names=['فريق الصقور','فريق النمور'];start();
  const q=S.bank[S.turn][0][0];
  q.q='سؤال تجريبي للقياس فيه كلام طويل شوية عشان نشوف السؤال بياخد كام سطر على الموبايل';
  q.a='الجواب الصح';q.ex='';q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
  q.imgs=${pic?"['lm/tall']":"[]"};q.ialt=${pic?"['صورة']":"[]"};q.cat=0;q.d=1;
  S.view='board';pick(0,0);S.cur.halved=true;render();
  // the start splash removes itself after 2.3 s; a measurement taken under it is a measurement of the splash
  document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());return 0})()`;

(async()=>{
  const PORT=await freePort()||8765;
  const srv=spawn('python3',['-m','http.server',String(PORT),'--directory',D],{stdio:'ignore'});
  const up=async()=>{for(let i=0;i<50;i++){try{const r=await fetch('http://127.0.0.1:'+PORT+'/index.html');if(r.ok)return true}catch(e){}await sl(200)}return false};
  if(!await up()){console.log('FAIL t559 local server did not start on port '+PORT);process.exit(1)}
  for(const [W,H] of SIZES){
    const b=await launch(W,H,'http://127.0.0.1:'+PORT+'/index.html',W<1000);
    const J=b.ev;await sl(600);
    await J(mk(false));await sl(900);await J(CLEAR);await sl(120);
    const qm=JSON.parse(await J(MEASURE));
    console.log('Q    '+W+'x'+H+' '+JSON.stringify(qm));
    await J(mk(true));await sl(900);await J(CLEAR);await sl(120);
    const pm=JSON.parse(await J(MEASURE));
    console.log('P    '+W+'x'+H+' '+JSON.stringify(pm));
    // the challenge screen: a wrong answer starts it, then the choices show
    await J("(()=>{S.chal=true;start();return 0})()");await sl(300);
    await J(`(()=>{const q=S.bank[S.turn][0][0];
      q.q='سؤال تحدي تجريبي للقياس فيه كلام طويل شوية';
      q.a='الجواب الصح';q.ex='';q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
      q.imgs=[];q.ialt=[];pick(0,0);return 0})()`);await sl(400);
    await J("(()=>{for(let i=0;i<8&&S.view==='q'&&S.cur&&!S.cur.chal;i++)wrong();startChal();S.cur.halved=true;render();return 0})()");await sl(900);await J(CLEAR);await sl(120);
    const cm=JSON.parse(await J(MEASURE));
    console.log('C    '+W+'x'+H+' '+JSON.stringify(cm));
    ok(W+'x'+H+': four choices visible on a plain question',qm.vis===4);
    ok(W+'x'+H+': no bar covers a choice on the challenge screen',cm.cover===0);
    ok(W+'x'+H+': four choices visible on the challenge screen',cm.vis===4);
    ok(W+'x'+H+': the whole picture is on screen',pm.picClip===0);
    if(process.env.FQ_SHOTS){await J(mk(false));await sl(400);await b.shot(`${SD}/t559_q_${W}x${H}.png`);
      await J(mk(true));await sl(400);await b.shot(`${SD}/t559_p_${W}x${H}.png`);}
    b.close();
  }
  srv.kill();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)
})().catch(e=>{console.log('FAIL t559 crashed: '+((e&&e.message)||e));process.exit(1)});
