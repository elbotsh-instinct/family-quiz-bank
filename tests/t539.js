// The update bar and the auto-reload gate. What this proves, on the page being served: with a newer build announced,
// a round in progress only announces (no bar, no reload), the bar paints once the app is idle and takes no layout
// space when it does (the page does not scroll and nothing below it moves), and a download whose page does not carry
// the announced build never reaches done.
//
// 9.96: this test was red for two separate reasons and neither was the page.
//   1. It wrote a fixed build 999 into the version.json it serves. APP_BUILD is 1012, so the "newer" build the page
//      was told about was older than the page itself: the check answered 'ok' and every assertion below it was
//      impossible. The announced build is derived from the source now, the way WANT_BUILD already was.
//   2. The bar's contract changed in 9.94. It is an overlay that takes no layout space (body padding is gone, because
//      it made the page scroll and pushed the card under the fold), and it is held back while a round is on: it
//      paints on the first idle screen instead. The old assertions asked for body padding equal to the bar's height
//      and for the bar to appear mid-round, so they named a contract the page deliberately left. What is asserted now
//      is the live one, because a silent update system is the one failure the family would actually feel.
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const PAGE=process.argv[2];const SRC=path.dirname(PAGE);
// Expected build comes from the source, not a literal: a literal goes red on every release bump,
// and a stale one would quietly accept a page built from older code.
const WANT_BUILD=String(/const APP_BUILD=(\d+)/.exec(fs.readFileSync(path.join(__dirname,'..','src','js','17-app-update.js'),'utf8'))[1]);
const NEW_BUILD=+WANT_BUILD+1;
const dir='/tmp/w/t539dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
for(const f of ['index.html','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','bank.json']){
  let p=path.join(SRC,f);if(!fs.existsSync(p))p=path.join(SRC,'..',f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f));}
fs.writeFileSync(path.join(dir,'version.json'),JSON.stringify({version:'9.96',build:NEW_BUILD,minVersion:0,file:'index.html'}));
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
 // A) a game in progress: the check must announce, never apply, and never paint the bar over a live card.
 const inGame=await b.ev("(async()=>{try{sample();start();S.view='board';S.cur=null;render();await appCheck(false);return JSON.stringify({st:AU.st,bar:!!document.getElementById('fqupdb'),latest:AU.latest&&+AU.latest.build})}catch(e){return 'ERR:'+e}})()");
 const g=JSON.parse(inGame.startsWith('ERR')?'{"st":"ERR"}':inGame);
 ok('with a game in progress the check announces build '+NEW_BUILD+' ('+inGame+')',g.st==='new'&&g.latest===NEW_BUILD);
 ok('and the bar stays off a live round',g.bar===false);
 await sl(1500);
 const held=JSON.parse(await b.ev("JSON.stringify({st:AU.st,bar:!!document.getElementById('fqupdb')})"));
 ok('and nothing applies or paints by itself while the round is on ('+JSON.stringify(held)+')',held.st==='new'&&held.bar===false);
 // B) the first idle screen gets the bar. The queued timer is what paints it, so this waits for the paint rather
 // than calling updBar() itself: the deferral is the rule, and a test that paints the bar by hand would pass with
 // the deferral broken.
 await b.ev("(()=>{S.view='home';S.cur=null;render();return 0})()");
 let shown=false;
 for(let i=0;i<30;i++){if(await b.ev("!!document.getElementById('fqupdb')")){shown=true;break}await sl(200)}
 ok('on the first idle screen the bar paints itself',shown===true);
 // The bar is an overlay: it must not take layout space. Measured as the page's own scroll and the app's top with
 // the bar removed and again with it painted, so a re-added body padding (9.94's defect: 66 px of scroll at
 // 820x1180 and the card's bottom 60 px under the fold) shows up here as a changed number.
 const before=await b.ev("(()=>{const e=document.getElementById('fqupdb');if(e)e.remove();document.body.classList.remove('fq-updbar-on');const a=document.getElementById('app');return JSON.stringify({doc:document.documentElement.scrollHeight-innerHeight,top:a?Math.round(a.getBoundingClientRect().top):-1})})()");
 await b.ev("updBar();0");await sl(400);
 const geo=await b.ev("(()=>{const e=document.getElementById('fqupdb');if(!e)return JSON.stringify({h:0});const r=e.getBoundingClientRect();const a=document.getElementById('app');return JSON.stringify({h:e.offsetHeight,top:Math.round(r.top),left:Math.round(r.left),right:Math.round(r.right),bottom:Math.round(r.bottom),vw:innerWidth,vh:innerHeight,on:document.body.classList.contains('fq-updbar-on'),doc:document.documentElement.scrollHeight-innerHeight,appTop:a?Math.round(a.getBoundingClientRect().top):-1,txt:(e.textContent||'').slice(0,40)})})()");
 const G=JSON.parse(geo),B0=JSON.parse(before);
 ok('the bar has a real height and is fully on screen ('+geo+')',G.h>20&&G.top>=0&&G.left>=0&&G.right<=G.vw&&G.bottom<=G.vh);
 ok('the page makes no room for it: the same scroll and the same app top with and without it ('+before+' -> '+geo+')',G.doc===B0.doc&&G.appTop===B0.top);
 // C) a download that does not carry the announced build never shows done. The server serves this build's page as
 // the announced 9.96, so the file fails its own build check inside appApply.
 const bad=await b.ev("(async()=>{try{await appApply();return AU.st}catch(e){return 'ERR'}})()");
 // 10.0 (1055): the state for a download that is not the announced build is named 'failed' with why 'bytes', because
 // it is a failure with a cause, not the network being away. The label on this line said 'failed' all along.
 ok('a page that does not carry the announced build never reaches done ('+bad+')',bad==='failed');
 const stillBar=await b.ev("(()=>{const e=document.getElementById('fqupdb');return JSON.stringify({bar:!!e,done:AU.st==='done',txt:e?(e.textContent||''):''})})()");
 const S=JSON.parse(stillBar);
 ok('and the bar is still there in its failed state, not a done state ('+stillBar+')',S.bar===true&&S.done===false&&S.txt.indexOf('100%')<0);
 console.log(fails?('UPDATE BAR FAILED '+fails):'UPDATE BAR ALL PASSED');
 b.close();srv.close();process.exit(fails?1:0);
})();
