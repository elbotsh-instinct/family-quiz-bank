// The update bar and the auto-reload gate (9.53). What this proves: with a newer build announced the bar
// appears with its own height and the board is not under it, a game in progress never triggers an update by
// itself, and a download whose page does not carry the announced build never reaches the done state.
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const PAGE=process.argv[2];const SRC=path.dirname(PAGE);
// Expected build comes from the source, not a literal: a literal goes red on every release bump,
// and a stale one would quietly accept a page built from older code.
const WANT_BUILD=String(/const APP_BUILD=(\d+)/.exec(fs.readFileSync(path.join(__dirname,'..','src','js','17-app-update.js'),'utf8'))[1]);
const dir='/tmp/w/t539dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
for(const f of ['index.html','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','bank.json']){
  let p=path.join(SRC,f);if(!fs.existsSync(p))p=path.join(SRC,'..',f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f));}
fs.writeFileSync(path.join(dir,'version.json'),JSON.stringify({version:'9.99',build:999,minVersion:0,file:'index.html'}));
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const p=path.join(dir,u==='/'?'index.html':u);
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no')}
 const t=p.endsWith('.js')?'text/javascript':p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':p.endsWith('.png')?'image/png':'application/octet-stream';
 const b=fs.readFileSync(p);r.writeHead(200,{'content-type':t,'content-length':b.length});r.end(b)});
(async()=>{
 // A free port for this run, not a fixed one: a server left over from an earlier run must not
 // turn this test red (t500 once failed twice on EADDRINUSE and passed on a clean machine).
 const PORT=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res(srv.address().port)));
 const BASE='http://127.0.0.1:'+PORT;
 await sl(700);
 const b=await launch(820,1180,BASE+'/index.html',true);
 await sl(3500);
 ok('the app runs',await b.ev("(()=>{try{return String(APP_BUILD)}catch(e){return 'none'}})()")===WANT_BUILD);
 // A) a game in progress: the check must announce, never apply
 const inGame=await b.ev("(async()=>{try{sample();start();S.view='board';S.cur=null;render();await appCheck(false);return JSON.stringify({st:AU.st,bar:!!document.getElementById('fqupdb')})}catch(e){return 'ERR:'+e}})()");
 const g=JSON.parse(inGame.startsWith('ERR')?'{"st":"ERR"}':inGame);
 ok('with a game in progress the check only announces ('+inGame+')',g.st==='new');
 ok('the bar appears',g.bar===true);
 const geo=await b.ev("(()=>{const e=document.getElementById('fqupdb');const h=e?e.offsetHeight:0;const bd=document.body;const pad=parseFloat(getComputedStyle(bd).paddingTop)||0;const app=document.getElementById('app');const top=app?app.getBoundingClientRect().top:0;return JSON.stringify({h:h,pad:pad,on:bd.classList.contains('fq-updbar-on'),top:top})})()");
 const G=JSON.parse(geo);
 ok('the bar has a real height ('+geo+')',G.h>20);
 ok('the page makes room for it (padding '+G.pad+')',G.on===true&&Math.abs(G.pad-G.h)<2);
 ok('the app content starts below the bar (top '+G.top+')',G.top>=G.h-1);
 // B) a download that does not carry the announced build never shows done
 const bad=await b.ev("(async()=>{try{await appApply();return AU.st}catch(e){return 'ERR'}})()");
 ok('a page that does not carry the announced build never reaches done ('+bad+')',bad==='offline');
 const stillBar=await b.ev("(()=>!!document.getElementById('fqupdb'))()");
 ok('and the bar is still there, not a done state',stillBar===true);
 console.log(fails?('UPDATE BAR FAILED '+fails):'UPDATE BAR ALL PASSED');
 b.close();srv.close();process.exit(fails?1:0);
})();
