const {launch}=require('./cdp_freeze.js');const fs=require('fs');
(async()=>{const W=+process.argv[3],H=+process.argv[4],out=process.argv[5];const pq=fs.readFileSync('/tmp/w/pt/pq.json','utf8');
const b=await launch(W,H,process.argv[2],W<800);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
await sl(1500);
console.log(await J(`(()=>{const pq=${pq};window.__pq=pq;sample();S.names=['فريق الصقور','فريق النمور'];S.cfg=normCfg({cats:[14,15,16],rows:3});const pick1=(k,t)=>pq.filter(x=>x.kind===k&&x.tier===t)[0];
const L={14:['flag',pick1('flag','easy')],15:['landmark',pick1('landmark','easy')],16:['rebus',pq.filter(x=>x.kind==='rebus'&&x.imgs.length>=3)[0]]};
for(const c of [14,15,16])for(let t=0;t<2;t++)for(let d=0;d<3;d++){S.bank[t][c]=S.bank[t][c]||Array.from({length:7},()=>FQ.normQ(null));S.bank[t][c][d]=FQ.normQ(L[c][1])};
save();start();return CATS.length+' '+!!S.used+' '+S.view+' '+' '+S.used[0].length})()`));
await sl(1800);await b.shot(out+'_board.png');
for(const [n,c] of [['flag',14],['lm',15],['rb',16]]){await J(`pick(${c},0);0`);await sl(900);await b.shot(out+'_'+n+'.png');await J("toggleAns();0");await sl(500);if(n==='rb')await b.shot(out+'_'+n+'_a.png');await J("S.view='board';S.cur=null;render();0");await sl(400)}
console.log(await J("document.querySelectorAll('img.pic').length+' '+Object.keys(PIC.urls).length"));
b.close()})();
