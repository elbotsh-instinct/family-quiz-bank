// Slow link and room pack: a timeout is a slow connection, not an offline app; the room row updates itself.
// usage: node t500.js dist/index.html
const {launch}=require('./cdp.js');const http=require('http'),fs=require('fs'),path=require('path');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const FILE=process.argv[2];
const dir='/tmp/w/t500dir';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const html=fs.readFileSync(FILE,'utf8');
fs.writeFileSync(path.join(dir,'index.html'),html);
// same build with a 2.5 s cap, so the give-up path can be reached in seconds instead of 50
fs.writeFileSync(path.join(dir,'index2.html'),html.replace('CHK_TIMEOUT = 25000','CHK_TIMEOUT = 2500'));
// and one with short bank budgets: the first try must give up and the retry must still land the bank
for(const f of ['version.json','sw.js','manifest.webmanifest','icon-192.png','icon-512.png']){
  const p=path.join(path.dirname(FILE),f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(dir,f));}
fs.mkdirSync(path.join(dir,'room'),{recursive:true});
fs.copyFileSync(path.join(dir,'icon-192.png'),path.join(dir,'room','wall.png'));
fs.writeFileSync(path.join(dir,'room','pack.json'),JSON.stringify({layers:{wall:{src:'room/wall.png'}}}));
fs.copyFileSync(path.join(__dirname,'..','bank.json'),path.join(dir,'bank.json'));
let VDELAY=0,PACKDELAY=0,BANKDELAY=0;
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const p=path.join(dir,u==='/'?'index.html':u);
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no')}
 const t=p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':p.endsWith('.png')?'image/png':'application/octet-stream';
 const go=()=>{r.writeHead(200,{'content-type':t});r.end(fs.readFileSync(p))};
 if(u==='/bank.json')setTimeout(go,BANKDELAY);else if(u==='/version.json')setTimeout(go,VDELAY);else if(u.indexOf('room/pack.json')>=0)setTimeout(go,PACKDELAY);else go();
});
const PROBE="(function(){var d=document.getElementById('probe');if(!d){d=document.createElement('div');d.id='probe';document.body.appendChild(d);d.innerHTML=appStatusHTML()}if(typeof appCheck==='function')appCheck(true);return 1})()";
const TXT="(function(){var e=document.getElementById('fupd');return e?e.innerText.replace(/\\n/g,' | '):'no #fupd'})()";
(async()=>{
 // A free port for this run, not a fixed one: a server left over from an earlier run must not
 // turn this test red (it did, twice, on EADDRINUSE from a run I had killed).
 const PORT=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res(srv.address().port)));
 const BASE='http://127.0.0.1:'+PORT;
 // this page carries the bank URL, so it is written once the port is known
 fs.writeFileSync(path.join(dir,'index3.html'),
   html.replace('const BANK_TIMEOUT = 30000;','const BANK_TIMEOUT = 1200;').replace('const BANK_RETRY = 60000;','const BANK_RETRY = 6000;')
       .replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '"+BASE+"/bank.json'"));
 // 1. an 11 s round trip must end as a version, not as "no internet", and must leave a timestamp
 VDELAY=11000;
 let b=await launch(1280,800,BASE+'/index.html',false);
 await sl(1200);await b.ev("try{localStorage.removeItem('fqeupdchk')}catch(e){}");
 await b.ev(PROBE);await sl(12500);
 const t1=await b.ev(TXT), s1=await b.ev("localStorage.getItem('fqeupdchk')");
 ok('11 s link: not reported as offline ('+t1.slice(0,60)+')',!/مفيش نت/.test(t1));
 ok('11 s link: answer is a version state',/آخر إصدار|إصدار جديد/.test(t1));
 ok('11 s link: last check timestamp written',!!s1);
 await b.close();
 // 2. when both attempts give up, the message says slow, never offline, and the timestamp is still written
 VDELAY=4000;
 b=await launch(1280,800,BASE+'/index2.html',false);
 await sl(1200);await b.ev("try{localStorage.removeItem('fqeupdchk')}catch(e){}");
 await b.ev(PROBE);await sl(8000);
 const t2=await b.ev(TXT), s2=await b.ev("localStorage.getItem('fqeupdchk')");
 ok('gave up: says the connection is slow ('+t2.slice(0,60)+')',/النت بطيء/.test(t2));
 ok('gave up: never claims offline',!/مفيش نت/.test(t2));
 ok('gave up: last check timestamp still written',!!s2);
 await b.close();
 // 3. the room row: loading state while the pack is on its way, then it updates itself, no reopen
 VDELAY=0;PACKDELAY=5000;
 b=await launch(1280,800,BASE+'/index.html',false);
 await sl(1200);
 const r1=await b.ev("(function(){var d=document.createElement('div');d.id='probe2';d.innerHTML=sxRoomPick();document.body.appendChild(d);return d.innerText.replace(/\\n/g,' ')})()");
 ok('room row while loading says it is loading ('+r1+')',/بيتحمّل/.test(r1)&&!/قريباً/.test(r1));
 await sl(7000);
 const r2=await b.ev("(function(){var d=document.getElementById('probe2');return d?d.innerText.replace(/\\n/g,' '):'gone'})()");
 ok('room row updates itself when the pack lands ('+r2+')',/غرفة بالصور/.test(r2)&&!/قريباً|بيتحمّل/.test(r2));
 await b.close();
 // 4. a slow bank: the first attempt times out and the retry lands it. 1099: THE BANK IS A FILE NOW, so there is no
 //    embedded bank to play from while it is on its way. What has to hold instead is the arrival contract, and this is
 //    where the old assertion was looking at the wrong place: with no bank a tap does not deal a board, it stays on home
 //    and waits - so an assertion about boards proves nothing here. The two things that can go wrong, and that this now
 //    checks, are (a) a tap that deals or opens setup with no bank behind it, and (b) an arrival that never resumes the
 //    tap the player already made.
 VDELAY=0;BANKDELAY=2000;
 b=await launch(1280,800,BASE+'/index3.html',false);
 await sl(1200);
 await b.ev("try{localStorage.clear()}catch(e){}");
 await b.send('Page.reload');await sl(2000);
 const k0=await b.ev("({src:BB.src,snap:!!BB.snap,board:!!document.querySelector('.board'),q:!!document.querySelector('.q.q2')})");
 ok('slow bank: no bank yet and nothing dealt ('+JSON.stringify(k0)+')',!k0.snap&&!k0.board&&!k0.q);
 // (a) a tap made while the file is on its way: kept, home stays, nothing dealt, no setup screen opened behind it
 await b.ev("(()=>{const el=[...document.querySelectorAll('#home button')].find(x=>/\u0644\u0639\u0628\u0629 \u062c\u062f\u064a\u062f\u0629/.test(x.textContent||''));if(el)el.click();return 1})()");
 await sl(900);
 const k1=await b.ev("({snap:!!BB.snap,board:!!document.querySelector('.board'),q:!!document.querySelector('.q.q2'),kept:!!window.__fqWaitDeal,home:!!document.getElementById('home')})");
 ok('slow bank: a tap while it is on its way waits on home and deals nothing ('+JSON.stringify(k1)+')',!k1.snap&&!k1.board&&!k1.q&&k1.kept&&k1.home);
 // (b) the arrival resumes that tap: the file lands, the tap is honoured once, and home is closed by the resume
 let resumed=null;
 for(let i=0;i<12;i++){await sl(1000);resumed=await b.ev("({snap:!!BB.snap,view:S.view,step:W.step,kept:!!window.__fqWaitDeal,home:!!document.getElementById('home')})");if(resumed.snap&&resumed.view==='setup')break;}
 ok('slow bank: the arrival resumes the kept tap ('+JSON.stringify(resumed)+')',!!resumed&&resumed.snap&&resumed.view==='setup'&&resumed.step==='mode'&&!resumed.home);
 await b.ev("try{bankSync(true)}catch(e){}");
 let landed=null;
 for(let i=0;i<12;i++){await sl(1000);landed=await b.ev("({src:BB.src,saved:!!localStorage.getItem('fqebank'),fail:BB.fail})");if(landed.src==='online')break;}
 ok('slow bank: the retry lands it ('+JSON.stringify(landed)+')',landed&&landed.src==='online'&&landed.saved);
 await b.close();
 srv.close();
 console.log(fails?('FAILED '+fails):'ALL PASSED');
 process.exit(fails?1:0);
})();
