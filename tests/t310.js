const {launch}=require('./cdp_freeze.js');
(async()=>{const [f,W,H,out]=[process.argv[2],+process.argv[3],+process.argv[4],process.argv[5]];const b=await launch(W,H,f,W<800);const sl=ms=>new Promise(r=>setTimeout(r,ms));
await b.ev("sample();S.names=['فريق الصقور','فريق النمور'];save();start();0");await sl(600);
await b.ev("[[0,0,1],[0,1,0],[1,0,1],[2,2,1],[3,1,0]].forEach(([c,d,ok])=>{const cc=ACT()[c];S.used[S.turn][cc][d]=true;S.log.push({t:S.turn,c:cc,d:d,ok:!!ok,p:ok?100:0})});render();0");await sl(4500);await b.shot(out);b.close()})();
