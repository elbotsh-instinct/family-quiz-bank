// The points animation: one flying element on the award path and one on the challenge path.
// A call site that reaches the right name with the wrong arguments returns early and nothing flies,
// which is how flyPts hid for weeks. This test watches the element instead of the code.
// usage: node t512.js dist/index.html
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const FILE=process.argv[2];
const dir='/tmp/w/t512dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'index.html'),fs.readFileSync(FILE,'utf8'));
for(const f of ['version.json','sw.js','manifest.webmanifest','icon-192.png','icon-512.png']){
  const p=path.join(path.dirname(FILE),f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f));}
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const p=path.join(dir,u==='/'?'index.html':u);
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no')}
 const t=p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':p.endsWith('.png')?'image/png':'application/octet-stream';
 r.writeHead(200,{'content-type':t});r.end(fs.readFileSync(p))});
const ENTER="(()=>{for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[S.turn][c][d]){pick(c,d);return}})()";
(async()=>{
 // A free port for this run, not a fixed one: a server left over from an earlier run must not
 // turn this test red (t500 once failed twice on EADDRINUSE and passed on a clean machine).
 const PORT=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res(srv.address().port)));
 const BASE='http://127.0.0.1:'+PORT;
 const b=await launch(1024,768,BASE+'/index.html',false);
 await sl(1600);
 await b.ev("window.__skipCount=1;sample();start();0");await sl(700);
 await b.ev(ENTER);await sl(900);
 const pre=await b.ev("JSON.stringify({rm:RM(),sc0:!!document.getElementById('sc0'),pts:!!document.querySelector('.q .pts'),fn:typeof flyPts})");
 ok('setup: reduced motion off, score element and points badge present, flyPts is a function ('+pre+')',
    /"rm":false/.test(pre)&&/"sc0":true/.test(pre)&&/"pts":true/.test(pre)&&/"fn":"function"/.test(pre));
 await b.ev("award()");await sl(80);
 const a1=await b.ev("document.querySelectorAll('.fly').length");
 await sl(200);
 const a2=await b.ev("document.querySelectorAll('.fly').length");
 ok('award path: exactly one flying element at 80ms ('+a1+')',a1===1);
 ok('award path: still one at 280ms, so no double animation ('+a2+')',a2===1);
 await b.ev(ENTER);await sl(800);
 await b.ev("S.cur.chal=2;S.cur.cp=10;S.cur.team=0;0");await sl(100);
 await b.ev("chalRight()");await sl(80);
 const c1=await b.ev("document.querySelectorAll('.fly').length");
 ok('challenge path: exactly one flying element at 80ms ('+c1+')',c1===1);
 const errs=await b.ev("JSON.stringify(window.__errs||[])");
 ok('no page errors ('+errs.slice(0,60)+')',errs==='[]');
 await b.close();srv.close();
 console.log(fails?('FAILURES '+fails):'ALL PASSED');
 process.exit(fails?1:0);
})();
