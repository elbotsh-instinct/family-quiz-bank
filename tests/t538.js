// The bank in the worker cache (9.53). An offline player must get the newest bank this device ever saw, not
// the one baked into the page. What this proves: after one online load bank.json is in the build's cache, a
// newer bank on the network replaces the cached copy, and with the network gone the cached bank is served.
// 1114: THIS TEST SERVES ITS OWN BANK AND ITS OWN MARKER, so it opts out of the harness's bank interception. With the
// interception on, the page's own refresh (BANK_URL) was answered from the tree and raced the worker's refresh over the
// same cache, so the marker this test is about could be overwritten by a bank that is not part of the test. Hermetic does
// not mean every test takes the same road: this one chooses its own server, which is the point of the opt-out.
process.env.FQ_NO_BANK_INTERCEPT='1';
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
 // 1113: A BANK IS ACCEPTED ONLY IF IT NAMES THE VERSION THIS PAGE DECLARES, so the "newer bank" here cannot be a
 // made-up version any more - a real newer bank arrives with a new BANKV and a new worker, and within one build the only
 // bank this page may play is its own. The marker proves the refresh still replaces the cached copy; the foreign-version
 // mode proves the copy is now refused, which is the rule that keeps a stale edge from being cached as current.
 if(u==='/bank.json'&&bankMode==='new'){const j=JSON.parse(fs.readFileSync(p,'utf8'));j.__t538='new';r.writeHead(200,{'content-type':t});return r.end(JSON.stringify(j))}
 if(u==='/bank.json'&&bankMode==='foreign'){const j=JSON.parse(fs.readFileSync(p,'utf8'));j.version='vTEST-NEW';r.writeHead(200,{'content-type':t});return r.end(JSON.stringify(j))}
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
 const readCache=async()=>b.ev("(async()=>{const ks=await caches.keys();const k=ks.find(x=>x.indexOf('fq-app-')===0);const c=await caches.open(k);const m=await c.match('bank.json',{ignoreSearch:true});const t=await m.text();try{const j=JSON.parse(t);return (j.__t538||'-')+'|'+j.version}catch(e){return 'bad'}})()");
 const pageV=await b.ev("(()=>{try{return JSON.parse(document.getElementById('bbemb').textContent).version}catch(e){return 'none'}})()");
 bankMode='new';
 await b.ev("fetch('bank.json?t='+Date.now()).then(r=>r.text()).then(()=>1)");
 await sl(2500);
 const after=await readCache();
 ok('a newer copy of this page\'s bank on the network replaces the cached copy ('+after+')',after==='new|'+pageV);
 bankMode='foreign';
 await b.ev("fetch('bank.json?t='+Date.now()).then(r=>r.text()).then(()=>1)");
 await sl(2500);
 const kept=await readCache();
 ok('a bank naming a different version does not replace the cached copy ('+kept+')',kept==='new|'+pageV);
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
