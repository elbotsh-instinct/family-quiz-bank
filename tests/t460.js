const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const {execSync,spawn}=require('child_process');const fs=require('fs');
const D=SD+'/pt460';fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D+'/img/lm',{recursive:true});
fs.copyFileSync(process.argv[2],D+'/index.html');
// Two real PNGs with no pillow: a CI runner does not have it, and a missing module killed this test
// before its first line of output. zlib and struct are in the standard library everywhere.
const PY=`import zlib,struct,sys,json,os
D=sys.argv[1]
def png(p,w,h,rgb):
    raw=b''.join(b'\\x00'+bytes(rgb)*w for _ in range(h))
    def chunk(t,d):
        return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    open(p,'wb').write(b'\\x89PNG\\r\\n\\x1a\\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,6))+chunk(b'IEND',b''))
png(os.path.join(D,'img','lm','land.png'),1024,684,(90,140,190))
png(os.path.join(D,'img','lm','tall.png'),487,1024,(90,140,190))
json.dump({'lm/land':'lm/land.png','lm/tall':'lm/tall.png'},open(os.path.join(D,'img','index.json'),'w'))
print('pics ok')
`;
fs.writeFileSync(D+'/mkpic.py',PY);
try{console.log(execSync('python3 '+D+'/mkpic.py '+D,{stdio:'pipe'}).toString().trim())}
catch(e){console.log('FAIL t460 picture step: '+(e.message||e));console.log(String(e.stderr||'').split('\n').slice(0,8).join('\n'));process.exit(1)}
const sl=ms=>new Promise(r=>setTimeout(r,ms));
// A free port, chosen at run time: a fixed one can already be taken on a shared runner, and then this test
// talks to somebody else's server and reports a 404 as if the app were broken.
const net=require('net');
const freePort=()=>new Promise(r=>{const s=net.createServer();s.on('error',()=>r(0));s.listen(0,'127.0.0.1',()=>{const q=s.address().port;s.close(()=>r(q))})});
let PORT=0,srv=null;
// Wait for the server to answer, the same way cdp.js waits for the app: a fixed sleep is a race on a cold runner.
const up=async()=>{for(let i=0;i<50;i++){try{const r=await fetch('http://127.0.0.1:'+PORT+'/index.html');if(r.ok)return true}catch(e){}await sl(200)}return false};
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{const tag=process.argv[3]||'x',W=+process.argv[4]||820,H=+process.argv[5]||1180;
 PORT=await freePort()||(8000+Math.floor(Math.random()*900));srv=spawn('python3',['-m','http.server',String(PORT),'--directory',D],{stdio:'ignore'});
 if(!await up()){console.log('FAIL t460 local server did not start on port '+PORT);process.exit(1)}
 const b=await launch(W,H,'http://127.0.0.1:'+PORT+'/index.html',true);const J=b.ev;await sl(2500);
 ok('index loaded',await J("!!PIC.idx&&!!PIC.idx['lm/tall']"));
 ok('listed picture ready',await J("picReady({imgs:['lm/land']})"));
 ok('unlisted picture not ready',await J("!picReady({imgs:['lm/nope']})&&!picReady({imgs:['lm/land','lm/nope']})"));
 ok('no pictures always ready',await J("picReady({imgs:[]})&&picReady({})"));
 await J("window.__skipCount=1;sample();start();0");await sl(300);
 for(const [id,nm] of [['lm/tall','tall'],['lm/land','land']]){
  await J(`(()=>{const q=S.bank[S.turn][0][0];q.imgs=['${id}'];q.ialt=['t'];S.view='board';pick(0,0);return 0})()`);
  // Wait for the picture to have a real size, not for a fixed 1500 ms. On a loaded runner the image sometimes
  // arrived after the sleep, the tall class had not been decided yet, and this test failed inside a gate while
  // passing alone. The class is set on load (picFit), so waiting for the load removes the race without changing
  // what is checked: this still proves the tall class follows the picture's own size, not its name.
  let loaded=false;
  for(let i=0;i<60&&!loaded;i++){loaded=await J("(()=>{const i=document.querySelector('.pics .pic');return !!i&&i.complete&&i.naturalWidth>0})()");if(!loaded)await sl(200)}
  ok(nm+': the picture loaded',loaded);
  // Wait for the layout to settle instead of for a stopwatch: the picture's size is decided on load and the card
  // is then shrunk to fit, so poll until the card stops overflowing (or 4 s pass) and only then measure. Two
  // identical readings in a row means it has settled; a fixed sleep is what made this fail inside a gate.
  // The failure that hid here: the card and its buttons play a short entrance animation (a scale and a slide), and
  // a reading taken during it puts the action bar 115 px too high and the card 2 px too wide. Wait until no finite
  // animation is still running, then measure. This is what removes the race; the layout rules were never at fault.
  for(let i=0;i<50;i++){const n=await J("(()=>{try{return document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getComputedTiming().iterations!==Infinity).length}catch(e){return 0}})()");if(n===0)break;await sl(100)}
  let prev='',settled=false;
  for(let i=0;i<40&&!settled;i++){
    const now=await J("(()=>{const c=document.querySelector('html[data-view=\"q\"] .q.q2');if(!c)return 'no card';return (c.scrollHeight-c.clientHeight)+'/'+Math.round(c.getBoundingClientRect().height)})()");
    settled=now===prev&&!String(now).startsWith('-')&&parseInt(now,10)<=0;
    if(now===prev&&parseInt(now,10)>0){console.log(nm+' card still overflows by '+now+' after settling');break}
    prev=now;if(!settled)await sl(100);
  }
  const r=await J("(()=>{const i=document.querySelector('.pics .pic');return JSON.stringify({tall:i.classList.contains('tall'),h:Math.round(i.getBoundingClientRect().height),w:Math.round(i.getBoundingClientRect().width),vh:innerHeight})})()");
  console.log(nm,r);const o=JSON.parse(r);
  if(nm==='tall'){ok('portrait gets tall class',o.tall)} else ok('landscape not tall',!o.tall);
  console.log(nm+' help-vs-bar',await J("(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);const okb=bs.find(b=>b.innerText.includes('صح'));const lf=bs.filter(b=>/اختيارات|تلميح|غيّر/.test(b.innerText));const c=document.querySelector('html[data-view=\"q\"] .q.q2');return JSON.stringify({lf:Math.round(Math.max(...lf.map(b=>b.getBoundingClientRect().bottom))),bar:Math.round(okb.getBoundingClientRect().top),sh:c&&c.scrollHeight,ch:c&&c.clientHeight,pic:document.querySelector('.pics .pic').style.maxHeight,cw:c&&Math.round(c.getBoundingClientRect().width),csw:c&&c.scrollWidth,ccw:c&&c.clientWidth,pw:Math.round(document.querySelector('.pics').getBoundingClientRect().width),dw:document.documentElement.clientWidth,ring:(()=>{const r=document.querySelector('.q.q2 .ring');return r?Math.round(r.getBoundingClientRect().width)+'x'+Math.round(r.getBoundingClientRect().height):null})()})})()"));
  ok(nm+': help buttons clear of the bottom bar',await J("(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);const ok=bs.find(b=>b.innerText.includes('صح'));const lf=bs.filter(b=>/اختيارات|تلميح|غيّر/.test(b.innerText));return Math.max(...lf.map(b=>b.getBoundingClientRect().bottom))<=ok.getBoundingClientRect().top+1})()"));
  ok(nm+': reveal pill clear of help row',await J("(()=>{const an=document.querySelector('.q .ansrow');const lf=[...document.querySelectorAll('.lfk')].filter(b=>b.offsetParent);if(!an||!lf.length)return true;const ab=an.getBoundingClientRect().bottom;const lt=Math.min(...lf.map(b=>b.getBoundingClientRect().top));return lt>=ab-1})()"));
  await b.shot(`${SD}/pic_${tag}_${nm}.png`);
  await J("S.view='board';S.cur=null;render();0");
 }
 b.close();srv.kill();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t460 crashed: '+((e&&e.message)||e));const st=String((e&&e.stack)||'').split('\n').slice(0,8).join('\n');if(st)console.log(st);process.exit(1)});
