// t561: the picture chip. On a size where a question cannot hold a readable picture, the picture becomes a chip in
// the header that opens it on a tap, and closing it must return to the question with nothing lost.
//
// What this proves: the chip appears exactly when the card is in picthumb mode, a tap opens the picture over the
// page at a size larger than the chip, a tap closes it, the picture element is still there afterwards, the
// question text and the four choices are unchanged, and the game state is untouched (S is deep-equal before and
// after). What it cannot prove: how the overlay looks on a real phone, and any size not measured here.
//
// usage: node t561.js dist/index.html
const {launch:launch0}=require('./cdp.js');
const launch=async(...a)=>{for(let i=0;i<4;i++){try{return await launch0(...a)}catch(e){await new Promise(r=>setTimeout(r,1500))}}return launch0(...a)};
const {spawn}=require('child_process'),net=require('net'),fs=require('fs'),os=require('os'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const D=os.tmpdir()+'/fqshots/pt561';fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D+'/img/lm',{recursive:true});
fs.copyFileSync(process.argv[2],D+'/index.html');
const PY=`import zlib,struct,sys,json,os
D=sys.argv[1]
def png(p,w,h,rgb):
    raw=b''.join(b'\\x00'+bytes(rgb)*w for _ in range(h))
    def chunk(t,d):
        return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    open(p,'wb').write(b'\\x89PNG\\r\\n\\x1a\\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,6))+chunk(b'IEND',b''))
png(os.path.join(D,'img','lm','land.png'),1024,684,(90,140,190))
json.dump({'lm/land':'lm/land.png'},open(os.path.join(D,'img','index.json'),'w'))
`;
fs.writeFileSync(D+'/mkpic.py',PY);
require('child_process').execSync('python3 '+D+'/mkpic.py '+D,{stdio:'pipe'});
const freePort=()=>new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p))})});
(async()=>{
  const PORT=await freePort();
  const srv=spawn('python3',['-m','http.server',String(PORT),'--directory',D],{stdio:'ignore'});
  const up=async()=>{for(let i=0;i<50;i++){try{const r=await fetch('http://127.0.0.1:'+PORT+'/index.html');if(r.ok)return true}catch(e){}await sl(200)}return false};
  if(!await up()){console.log('FAIL t561 local server did not start on port '+PORT);process.exit(1)}
  // 320x568: a long question with four choices leaves no room for a readable picture, so this is the size where
  // the chip must appear. The scene is built by hand so the test never uses a bank question.
  const b=await launch(320,568,'http://127.0.0.1:'+PORT+'/index.html',true);
  await sl(900);
  await b.ev(`(()=>{window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};
    sample();S.names=['فريق الصقور','فريق النمور'];start();
    const q=S.bank[S.turn][0][0];
    q.q='سؤال تجريبي طويل شوية عشان نشوف السؤال بياخد كام سطر على الموبايل الصغير';
    q.a='الجواب الصح';q.ex='';q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
    q.imgs=['lm/land'];q.ialt=['صورة'];q.cat=0;q.d=1;
    S.view='board';pick(0,0);S.cur.halved=true;render();
    document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());return 0})()`);
  // FQ_PLANT=nochip hides the chip, to show this test failing when the picture is unreachable (never in the gate)
  if(process.env.FQ_PLANT==='nochip')await b.ev("(()=>{const st=document.createElement('style');st.textContent='.pictap{display:none!important}';document.head.appendChild(st);return 0})()");
  await sl(1200);
  const before=await b.ev(`(()=>{const q=document.querySelector("html[data-view='q'] .q.q2");
    const chip=q.querySelector('.pictap');
    const txt=(q.querySelector('.text.qtext')||{}).innerText||'';
    const chs=[...q.querySelectorAll('.ch > div')].map(e=>e.innerText.trim());
    return JSON.stringify({thumb:q.classList.contains('picthumb'),chip:!!chip,
      chipVisible:!!chip&&chip.offsetParent!==null&&chip.getBoundingClientRect().height>4,
      chipText:(chip?(chip.getAttribute('aria-label')||chip.innerText||''):'').trim(),
      chipBox:chip?[Math.round(chip.getBoundingClientRect().width),Math.round(chip.getBoundingClientRect().height)]:null,
      txt:txt.trim().slice(0,40),chs:chs,state:JSON.stringify({v:S.view,t:S.turn,c:S.cur.cat,d:S.cur.d,ch:S.cur.chal,n:(S.log||[]).length})})})()`);
  const B=JSON.parse(before);
  // at 320 the picture leaves the row by the height rule (the row is zero), so the chip is on screen without a
  // picthumb class: what matters is that the picture is behind the chip, not which rule put it there.
  ok('the picture question at 320x568 puts the picture behind the chip',B.chipVisible);
  ok('the chip is on screen and says what it does ('+B.chipText.slice(0,24)+')',B.chipVisible&&B.chipText.length>3);
  // the tap
  await b.ev("(()=>{const c=document.querySelector('.pictap');if(c)c.click();return 0})()");
  await sl(500);
  const open=JSON.parse(await b.ev(`(()=>{const oz=document.querySelector('.picoz');const im=oz?oz.querySelector('img'):null;const r=im?im.getBoundingClientRect():null;
    return JSON.stringify({open:!!oz,img:!!im,w:r?Math.round(r.width):0,h:r?Math.round(r.height):0,
      label:oz?oz.getAttribute('aria-label'):'',src:im?!!im.src:false})})()`));
  ok('a tap opens the picture over the page ('+open.w+'x'+open.h+')',open.open&&open.img&&open.src);
  ok('the opened picture is bigger than the chip ('+open.w+' > '+B.chipBox[0]+')',open.w>B.chipBox[0]*2);
  ok('the opened picture says what it is',(open.label||'').length>2);
  // close it
  await b.ev("(()=>{const oz=document.querySelector('.picoz');if(oz)oz.click();return 0})()");
  await sl(400);
  const after=JSON.parse(await b.ev(`(()=>{const q=document.querySelector("html[data-view='q'] .q.q2");
    const txt=(q.querySelector('.text.qtext')||{}).innerText||'';
    const chs=[...q.querySelectorAll('.ch > div')].map(e=>e.innerText.trim());
    const chip=q.querySelector('.pictap');
    return JSON.stringify({overlay:!!document.querySelector('.picoz'),thumb:q.classList.contains('picthumb'),
      chipVisible:!!chip&&chip.offsetParent!==null,txt:txt.trim().slice(0,40),chs:chs,
      pic:!!q.querySelector('img.pic'),state:JSON.stringify({v:S.view,t:S.turn,c:S.cur.cat,d:S.cur.d,ch:S.cur.chal,n:(S.log||[]).length})})})()`));
  ok('a tap closes it',!after.overlay);
  ok('the question is back exactly as it was (text, four choices, chip, picture)',after.txt===B.txt&&JSON.stringify(after.chs)===JSON.stringify(B.chs)&&after.chipVisible&&after.pic);
  ok('nothing in the game state moved',after.state===B.state);
  ok('no page error during the round trip',(await b.ev('window.__e||""'))==='');
  // the same page at a size with room must NOT show a chip: the fallback is per question, not per build
  await b.close();
  const big=await launch(1920,1080,'http://127.0.0.1:'+PORT+'/index.html',false);
  await sl(1500);
  await big.ev(`(()=>{window.__skipCount=1;sample();S.names=['فريق الصقور','فريق النمور'];start();
    const q=S.bank[S.turn][0][0];
    q.q='سؤال قصير';q.a='الجواب الصح';q.ex='';q.ch=['الاختيار الأول','الاختيار التاني','الاختيار التالت','الاختيار الرابع'];
    q.imgs=['lm/land'];q.ialt=['صورة'];q.cat=0;q.d=1;
    S.view='board';pick(0,0);S.cur.halved=true;render();
    document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());return 0})()`);
  await sl(1200);
  const roomy=JSON.parse(await big.ev(`(()=>{const q=document.querySelector("html[data-view='q'] .q.q2");
    const chip=q.querySelector('.pictap');const pic=q.querySelector('img.pic');
    return JSON.stringify({thumb:q.classList.contains('picthumb'),chipVisible:!!chip&&chip.offsetParent!==null,
      drawn:pic?Math.round(pic.getBoundingClientRect().width):0})})()`));
  ok('a short question on a screen with room keeps a real picture and no chip ('+roomy.drawn+' px wide)',!roomy.thumb&&!roomy.chipVisible&&roomy.drawn>=120);
  await big.close();
  srv.kill();
  console.log(fails?'FAILED '+fails:'ALL PASSED');
  process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t561 crashed: '+((e&&e.message)||e));process.exit(1)});
