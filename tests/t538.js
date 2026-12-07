// The bank in the worker cache (9.53). An offline player must get the newest bank this device ever saw, not
// the one baked into the page. What this proves: after one online load bank.json is in the build's cache, a
// newer bank on the network replaces the cached copy, and with the network gone the cached bank is served.
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const PAGE=process.argv[2];const SRC=path.dirname(PAGE);
// Expected build comes from the source, not a literal: a literal goes red on every release bump,
// and a stale one would quietly accept a page built from older code.
const WANT_BUILD=String(/const APP_BUILD=(\d+)/.exec(fs.readFileSync(path.join(__dirname,'..','src','js','17-app-update.js'),'utf8'))[1]);
const dir='/tmp/w/t538dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
for(const f of ['index.html','sw.js','version.json','manifest.webmanifest','icon-192.png','icon-512.png','bank.json']){
  let p=path.join(SRC,f);if(!fs.existsSync(p))p=path.join(SRC,'..',f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f));}
let bankMode='orig';
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const p=path.join(dir,u==='/'?'index.html':u);
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no')}
 const t=p.endsWith('.js')?'text/javascript':p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':p.endsWith('.png')?'image/png':'application/octet-stream';
 if(u==='/bank.json'&&bankMode==='new'){const j=JSON.parse(fs.readFileSync(p,'utf8'));j.version='vTEST-NEW';r.writeHead(200,{'content-type':t});return r.end(JSON.stringify(j))}
 r.writeHead(200,{'content-type':t});r.end(fs.readFileSync(p))});
(async()=>{
 // A free port for this run, not a fixed one: a server left over from an earlier run must not
 // turn this test red (t500 once failed twice on EADDRINUSE and passed on a clean machine).
 const PORT=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res(srv.address().port)));
 const BASE='http://127.0.0.1:'+PORT;
 await sl(700);
 const b=await launch(1280,800,BASE+'/index.html',false);
 await sl(4000);
 ok('the app runs online first',await b.ev("(()=>{try{return String(APP_BUILD)}catch(e){return 'none'}})()")===WANT_BUILD);
 const ctl=await b.ev("(async()=>{await navigator.serviceWorker.ready;return navigator.serviceWorker.controller?1:0})()");
 ok('the worker has taken control',ctl===1);
 const inCache=await b.ev("(async()=>{const ks=await caches.keys();const k=ks.find(x=>x.indexOf('fq-app-')===0);if(!k)return 'nocache';const c=await caches.open(k);const m=await c.match('bank.json',{ignoreSearch:true});if(!m)return 'nobank';const t=await m.text();try{const j=JSON.parse(t);return j.cats&&j.cats.length?'ok:'+j.version:'bad'}catch(e){return 'bad'}})()");
 ok('bank.json sits in the build cache ('+inCache+')',/^ok:/.test(inCache));
 bankMode='new';
 await b.ev("fetch('bank.json?t='+Date.now()).then(r=>r.text()).then(()=>1)");
 await sl(2500);
 const after=await b.ev("(async()=>{const ks=await caches.keys();const k=ks.find(x=>x.indexOf('fq-app-')===0);const c=await caches.open(k);const m=await c.match('bank.json',{ignoreSearch:true});const t=await m.text();try{return JSON.parse(t).version}catch(e){return 'bad'}})()");
 ok('a newer bank on the network replaces the cached copy ('+after+')',after==='vTEST-NEW');
 await new Promise(r=>srv.close(r));
 await sl(600);
 await b.send('Page.reload',{});
 await sl(3500);
 ok('with the server gone the app still comes up',await b.ev("(()=>{try{return String(APP_BUILD)}catch(e){return 'none'}})()")===WANT_BUILD);
 const offlineBank=await b.ev("(async()=>{try{const r=await fetch('bank.json?t='+Date.now());const t=await r.text();const j=JSON.parse(t);return r.status+':'+(j.cats?j.cats.length:0)}catch(e){return 'ERR'}})()");
 ok('the cached bank is served offline ('+offlineBank+')',/^200:[1-9]/.test(offlineBank));
 ok('and a game still starts offline',await b.ev("(()=>{try{sample();start();return S.view!=='home'}catch(e){return 'ERR'}})()")===true);
 console.log(fails?('BANK CACHE FAILED '+fails):'BANK CACHE ALL PASSED');
 b.close();process.exit(fails?1:0);
})();
