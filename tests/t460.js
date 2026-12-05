const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const {execSync,spawn}=require('child_process');const fs=require('fs');
const D='/tmp/pt460';execSync('rm -rf '+D+' && mkdir -p '+D+'/img/lm');
fs.copyFileSync(process.argv[2],D+'/index.html');
execSync(`python3 -c "
from PIL import Image,ImageDraw
import json
for n,(w,h) in {'land':(1024,684),'tall':(487,1024)}.items():
    im=Image.new('RGB',(w,h),(90,140,190));d=ImageDraw.Draw(im);d.rectangle([w//3,h//6,2*w//3,h-20],fill=(200,160,90));im.save('${D}/img/lm/'+n+'.png')
json.dump({'lm/land':'lm/land.png','lm/tall':'lm/tall.png'},open('${D}/img/index.json','w'))
"`);
const srv=spawn('python3',['-m','http.server','8766','--directory',D],{stdio:'ignore'});const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{const tag=process.argv[3]||'x',W=+process.argv[4]||820,H=+process.argv[5]||1180;
 await sl(800);const b=await launch(W,H,'http://127.0.0.1:8766/index.html',true);const J=b.ev;await sl(2500);
 ok('index loaded',await J("!!PIC.idx&&!!PIC.idx['lm/tall']"));
 ok('listed picture ready',await J("picReady({imgs:['lm/land']})"));
 ok('unlisted picture not ready',await J("!picReady({imgs:['lm/nope']})&&!picReady({imgs:['lm/land','lm/nope']})"));
 ok('no pictures always ready',await J("picReady({imgs:[]})&&picReady({})"));
 await J("window.__skipCount=1;sample();start();0");await sl(300);
 for(const [id,nm] of [['lm/tall','tall'],['lm/land','land']]){
  await J(`(()=>{const q=S.bank[S.turn][0][0];q.imgs=['${id}'];q.ialt=['t'];S.view='board';pick(0,0);return 0})()`);await sl(1500);
  const r=await J("(()=>{const i=document.querySelector('.pics .pic');return JSON.stringify({tall:i.classList.contains('tall'),h:Math.round(i.getBoundingClientRect().height),w:Math.round(i.getBoundingClientRect().width),vh:innerHeight})})()");
  console.log(nm,r);const o=JSON.parse(r);
  if(nm==='tall'){ok('portrait gets tall class',o.tall)} else ok('landscape not tall',!o.tall);
  ok(nm+': help buttons clear of the bottom bar',await J("(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);const ok=bs.find(b=>b.innerText.includes('صح'));const lf=bs.filter(b=>/اختيارات|تلميح|غيّر/.test(b.innerText));return Math.max(...lf.map(b=>b.getBoundingClientRect().bottom))<=ok.getBoundingClientRect().top+1})()"));
  ok(nm+': reveal pill clear of help row',await J("(()=>{const an=document.querySelector('.q .ansrow');const lf=[...document.querySelectorAll('.lfk')].filter(b=>b.offsetParent);if(!an||!lf.length)return true;const ab=an.getBoundingClientRect().bottom;const lt=Math.min(...lf.map(b=>b.getBoundingClientRect().top));return lt>=ab-1})()"));
  await b.shot(`${SD}/pic_${tag}_${nm}.png`);
  await J("S.view='board';S.cur=null;render();0");
 }
 b.close();srv.kill();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)})();
