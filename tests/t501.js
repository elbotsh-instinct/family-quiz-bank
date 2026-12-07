// A truncated saved page must not stick: the service worker refuses a half page and the app recovers by itself.
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const FILE=process.argv[2];
const dir='/tmp/w/t501dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
for(const f of ['sw.js','manifest.webmanifest','icon-192.png','icon-512.png','version.json','bank.json']){
  const p=path.join(path.dirname(FILE),f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f));}
fs.copyFileSync(FILE,path.join(dir,'index.html'));
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const p=path.join(dir,u==='/'?'index.html':u);
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no')}
 const t=p.endsWith('.js')?'text/javascript':p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':p.endsWith('.png')?'image/png':'application/octet-stream';
 r.writeHead(200,{'content-type':t});r.end(fs.readFileSync(p))});
(async()=>{
 // A free port for this run, not a fixed one: a server left over from an earlier run must not
 // turn this test red (t500 once failed twice on EADDRINUSE and passed on a clean machine).
 const PORT=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res(srv.address().port)));
 const BASE='http://127.0.0.1:'+PORT;
 const b=await launch(1280,800,BASE+'/index.html',false);
 await sl(3000);
 const regs=await b.ev("(async()=>{const r=await navigator.serviceWorker.getRegistrations();return r.length})()");
 ok('service worker is running',regs>0);
 if(!regs){await b.close();srv.close();console.log('FAILED '+fails);process.exit(1)}
 const cut=await b.ev("(async()=>{const ks=await caches.keys();const c=await caches.open(ks.find(x=>x.indexOf('fq-app-')===0)||'fq-app');const r=await c.match(location.origin+'/index.html');if(!r)return 0;const t=await r.text();await c.put(location.origin+'/index.html',new Response(t.slice(0,120000),{headers:{'Content-Type':'text/html; charset=utf-8'}}));return 120000})()");
 ok('saved page truncated to '+cut,cut===120000);
 await b.send('Page.reload');await sl(5000);
 const a=await b.ev("({bbemb:!!document.getElementById('bbemb'),app:typeof appCheck,children:(document.getElementById('app')||{children:[]}).children.length})");
 ok('page boots after a truncated save ('+JSON.stringify(a)+')',a.bbemb&&a.app==='function'&&a.children>0);
 const fix=await b.ev("(async()=>{const ks=await caches.keys();const c=await caches.open(ks.find(x=>x.indexOf('fq-app-')===0)||'fq-app');const r=await c.match(location.origin+'/index.html');if(!r)return 'none';const t=await r.text();return (t.length>200000&&t.indexOf('id=\"bbemb\"')>=0)?'whole':'still broken '+t.length})()");
 ok('saved copy repaired ('+fix+')',fix==='whole');
 await b.close();srv.close();
 console.log(fails?('FAILED '+fails):'ALL PASSED');
 process.exit(fails?1:0);
})();
