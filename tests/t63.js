const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';
(async()=>{const b=await launch(1280,900,process.argv[2],true);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};sample();start();0");await sl(300);
const st=()=>J("JSON.stringify({v:S.view,sc:S.score,chal:S.cur&&S.cur.chal,cp:S.cur&&S.cur.cp,turn:S.turn,log:S.log.length,e:window.__e})");
// full game
let n=0;while(await J("S.view")==='board'&&n<60){await J("(()=>{for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[S.turn][c][d]){pick(c,d);return}})()");const r=n%4;if(r==0)await J("award()");else if(r==1)await J("wrong();while(S.cur&&!S.cur.chal&&S.view=='q')wrong();startChal();chalRight()");else if(r==2)await J("wrong();while(S.cur&&!S.cur.chal&&S.view=='q')wrong();startChal();chalWrong()");else await J("wrong();while(S.cur&&!S.cur.chal&&S.view=='q')wrong();skipChal()");n++;if(0)console.log(n,await st(),await J("JSON.stringify(S.cur)"))}
console.log('end',n,await st(),await J("S.view+' '+S.score[0]+'-'+S.score[1]+' done '+done(0)+','+done(1)"));
await b.shot(SD+'/shots/c3.png');
b.close()})();
