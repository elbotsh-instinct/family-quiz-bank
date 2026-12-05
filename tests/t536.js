// Offline after one online load, which is the whole promise of the home-screen icon. Serves the cut over
// http, lets the worker install, then closes the server and reloads: the app must still come up.
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const SRC=process.argv[2];
const dir='/tmp/w/t536dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
for(const f of ['index.html','sw.js','version.json','manifest.webmanifest','icon-192.png','icon-512.png','bank.json']){
  const p=path.join(SRC,f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f));}
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const p=path.join(dir,u==='/'?'index.html':u);
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no')}
 const t=p.endsWith('.js')?'text/javascript':p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':p.endsWith('.png')?'image/png':'application/octet-stream';
 r.writeHead(200,{'content-type':t});r.end(fs.readFileSync(p))}).listen(8792);
(async()=>{
 await sl(700);
 const b=await launch(1280,800,'http://127.0.0.1:8792/index.html',false);
 await sl(4000);
 ok('the app runs online first',await b.ev("(()=>{try{return String(APP_BUILD)}catch(e){return 'none'}})()")==='952');
 const ctl=await b.ev("(async()=>{const r=await navigator.serviceWorker.getRegistration();if(!r)return 0;await navigator.serviceWorker.ready;return navigator.serviceWorker.controller?1:0})()");
 ok('the worker has taken control',ctl===1);
 const cached=await b.ev("(async()=>{const ks=await caches.keys();let n=0;for(const k of ks){const c=await caches.open(k);n+=(await c.keys()).length}return JSON.stringify({keys:ks.length,files:n})})()");
 ok('the worker has cached the page and its files '+cached,JSON.parse(cached).files>0);
 await new Promise(r=>srv.close(r));
 await sl(600);
 await b.send('Page.reload',{});
 await sl(3500);
 const v=await b.ev("(()=>{try{return String(APP_BUILD)}catch(e){return 'none'}})()");
 ok('with the server gone the app still comes up',v==='952');
 const board=await b.ev("(()=>{try{sample();S.names=['فريق أ','فريق ب'];start();return S.view}catch(e){return 'err '+e}})()");
 ok('and it still plays a game offline',board==='board');
 b.close();console.log(fails?'FAILED '+fails:'OFFLINE ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t536 crashed: '+((e&&e.message)||e));try{srv.close()}catch(x){};process.exit(1)});
