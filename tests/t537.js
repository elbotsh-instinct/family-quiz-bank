// The update path from 9.52 to 9.53 over a real service worker: 9.52 is installed and playing, the files on
// the server are replaced with 9.53, and the page must come up on 9.53 with the saved marker intact, the old
// build's cache deleted, and the bank inside the new build's cache. This is the test that proves the three files in the zip agree well enough for a
// browser to move, which is what the link depends on.
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const OLD=process.argv[3], NEW=process.argv[2];
const dir='/tmp/w/t537dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const FILES=['index.html','sw.js','version.json','manifest.webmanifest','icon-192.png','icon-512.png','bank.json'];
const put=(src)=>FILES.forEach(f=>{const p=path.join(src,f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f))});
put(OLD);
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const p=path.join(dir,u==='/'?'index.html':u);
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no')}
 const t=p.endsWith('.js')?'text/javascript':p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':p.endsWith('.png')?'image/png':'application/octet-stream';
 r.writeHead(200,{'content-type':t,'cache-control':'max-age=0'});r.end(fs.readFileSync(p))}).listen(8795);
const build=async(b)=>b.ev("(()=>{try{return String(APP_BUILD)}catch(e){return 'none'}})()");
(async()=>{
 await sl(800);
 const b=await launch(1280,800,'http://127.0.0.1:8795/index.html',false);
 await sl(3500);
 const v0=await build(b);
 ok('the old build is running before the update',v0==='952');
 const regs=await b.ev("(async()=>{const r=await navigator.serviceWorker.getRegistrations();return r.length})()");
 ok('the old build has a service worker',regs>0);
 await b.ev("localStorage.setItem('fqmarker','keep-me');S.names=['فريق أ','فريق ب'];save();0");
 put(NEW);
 let v1=v0;
 for(let i=0;i<5&&v1!=='953';i++){
   await b.send('Page.reload',{});
   await sl(3000);
   try{await b.ev("(async()=>{const r=await navigator.serviceWorker.getRegistration();if(r)await r.update();return 1})()")}catch(e){}
   await sl(2500);
   await b.send('Page.reload',{});
   await sl(3000);
   v1=await build(b);
 }
 ok('after the files change the page comes up on the new build',v1==='953');
 const marker=await b.ev("(()=>{try{return localStorage.getItem('fqmarker')||''}catch(e){return ''}})()");
 ok('the saved marker survives the update',marker==='keep-me');
 const ctrl=await b.ev("(()=>{return !!(navigator.serviceWorker&&navigator.serviceWorker.controller)})()");
 ok('the new page is controlled by the worker',ctrl===true);
 const caches_=await b.ev("(async()=>{const ks=await caches.keys();const old=ks.filter(k=>k.indexOf('fq-app-')===0&&k!=='fq-app-953');const cur=ks.indexOf('fq-app-953')>=0;let bank=false;if(cur){const c=await caches.open('fq-app-953');bank=!!(await c.match('bank.json',{ignoreSearch:true}))}return JSON.stringify({old:old,cur:cur,bank:bank})})()");
 const K=JSON.parse(caches_);
 ok('the old build cache is gone ('+caches_+')',K.old.length===0);
 ok('the new build cache exists and holds the bank',K.cur===true&&K.bank===true);
 b.close();srv.close();console.log(fails?'FAILED '+fails:'UPDATE PATH 953 ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t535 crashed: '+((e&&e.message)||e));srv.close();process.exit(1)});
