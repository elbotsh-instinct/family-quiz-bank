const {spawn,execSync}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');
// The browser is looked up, not assumed: CHROME_BIN first, then the usual names on Linux and macOS.
const CHROME=(()=>{const c=[process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser',
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
 for(const n of c){try{if(n.includes('/')?fs.existsSync(n):execSync('command -v '+n,{stdio:['ignore','pipe','ignore']}).toString().trim())return n}catch(e){}}
 throw new Error('no chrome found: set CHROME_BIN to the browser binary')})();
// The debugging port has to be free before the browser is told to use it. It used to be random in 9300-9800, and a
// chrome left behind by an earlier run could already own the number: the new browser then failed to bind, the
// lookup below found the OLD browser's page, and the test drove a different page while reporting a failure of its
// own. That is a random failure in whichever test ran next, which is exactly what t350, t430, t480 and t531 did.
const net=require('net');
const freePort=()=>new Promise(res=>{const s=net.createServer();s.unref();s.on('error',()=>res(0));
 s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>res(p))})});
const PROFILES=[];
// 1114: THE HARNESS HAS ITS OWN CHANNEL, and a file is the only one it can have. check.sh captures a test's output
// with 2>&1 into a variable, so "print it to stderr" is not a separate channel there: the line still lands in the
// capture. That is how `bank intercept: ...` came to be t63's last line and turned a passing test red, and it is the
// same mistake as the presence check that read a DOM query and called it reachability - an instrument that shares a
// channel with its subject is not measuring it, it is editing it. These lines go to the file named by FQ_HARNESS_LOG;
// run() in check.sh prints that file to the log itself, labelled with the test's name.
// FQ_PLANT=harnessstream puts them back on the captured stream, which is the defect, and it must red t63.
const HLOG=process.env.FQ_HARNESS_LOG||'';
const note=m=>{const s=String(m)+'\n';try{ if(HLOG&&process.env.FQ_PLANT!=='harnessstream') fs.appendFileSync(HLOG,s); else process.stderr.write(s);}catch(e){}};
// 9.87: every browser this process starts is registered here, and the process reaps all of them however it ends.
// Why: a test that throws between launch and close left its browser running, the next test inherited a loaded box,
// and the failure it produced looked like a page defect. Four tests did that in the 9.86 pass (t501, t548, t586,
// t596) and every one of them passed alone. Teardown is now a property of the harness, not of each test's last line.
const LIVE=[];
const reap=()=>{for(const c of LIVE){try{process.kill(-c.pid,'SIGKILL')}catch(e){}try{c.kill('SIGKILL')}catch(e){}}LIVE.length=0;};
const forget=c=>{const i=LIVE.indexOf(c);if(i>=0)LIVE.splice(i,1)};
process.on('exit',()=>{reap();for(const q of PROFILES){try{fs.rmSync(q,{recursive:true,force:true})}catch(e){}}});
for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.on(sig,()=>{reap();process.exit(130)});
process.on('uncaughtException',(e)=>{reap();console.error((e&&e.stack)||e);process.exit(1)});
// 1114: the tree a page belongs to - the directory holding bank.json, walking up from the page the way the tests do.
const bankFileFor=file=>{const p0=path.resolve(String(file).replace(/^file:\/\//,''));
 let d=path.dirname(p0);
 for(let i=0;i<4;i++){const f=path.join(d,'bank.json');if(fs.existsSync(f))return f;d=path.dirname(d)}
 return path.join(path.dirname(p0),'bank.json')};
exports.launch=async function(w,h,file,mobile){
 const BANK_FILE=bankFileFor(file);
 let port=await freePort();
 if(!port) port=9300+Math.floor(Math.random()*500);
 // A fresh profile directory per launch, deleted on close. The old name was fq-chrome-<random port>, so two
 // runs could land on the same port and inherit each other's localStorage: that is how one shot set came out
 // with the team names a t66 run had saved, and it made the shot matrix non deterministic.
 const prof=fs.mkdtempSync(path.join(os.tmpdir(),'fq-chrome-'));
 // 9.72: every profile this process makes is deleted on exit as well as in close(). close() is async now, and a test
 // that ends with process.exit() right after calling it would leave its directory behind: that is how 5314 of them
 // (28 GB) accumulated in one night. This handler is the belt under that brace.
 PROFILES.push(prof);
  // 9.72: detached puts the browser in its own process group, so close() can kill the whole tree with one signal and
 // no chrome child is left behind to become a zombie.
 const ch=spawn(CHROME,['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',detached:true});
 LIVE.push(ch);
 let j;for(let i=0;i<50;i++){try{j=await (await fetch(`http://127.0.0.1:${port}/json`)).json();if(j.find(x=>x.type==='page'))break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 const ws=new WebSocket(j.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const pend={};
 // 1114: THE PAGE'S BANK COMES FROM THE TREE UNDER TEST, NOT FROM THE DEPLOYED SITE. A test that fetches its subject from
 // the internet measures the wrong subject: t622 had it alone, the render pass had it, and on v627 the whole suite had it -
 // every bank-dependent test lost its bank the moment the 1113 guard refused the deployed v626 bank for a v627 page, and
 // about thirty went red for a reason that had nothing to do with what they were testing.
 // Deliberately narrow: only the page's own refresh URL is fulfilled, with THIS tree's bank.json. The file:// page, the
 // absence of a service worker and every request a test makes on purpose are untouched; a test that wants a foreign bank
 // still points BANK_URL at its own server and never reaches this path.
 // AND IT PROVES IT FIRED: rawServed counts what it served, and close() prints the count, because a fix that silently
 // applies to nothing looks exactly like a fix that works.
 const RAW_RE=/^https:\/\/raw\.githubusercontent\.com\/elbotsh-instinct\/family-quiz-bank\//;
 const INTERCEPT=process.env.FQ_NO_BANK_INTERCEPT?false:true;
 // 1114: FQ_PROVE_HERMETIC=1 is the proof that the suite needs no internet, not just that it reads the tree. With it on,
 // EVERY request is paused: the test's own local server is continued, the page's bank refresh is fulfilled from the tree,
 // and anything else - the deployed site, a CDN, a font, an image from anywhere - is BLOCKED and named. A run under this
 // flag that still goes green is a run that cannot reach the internet; a test that needs it says so by name.
 const HERMETIC=!!process.env.FQ_PROVE_HERMETIC;
 const external=[];
 const rawServed=[];
 ws.onmessage=m=>{const d=JSON.parse(m.data);
  if(d.method==='Fetch.requestPaused'){const q=d.params||{};const url=(q.request&&q.request.url)||'';
   if(HERMETIC&&!/^(https?:\/\/)?(127\.0\.0\.1|localhost)([:\/]|$)/.test(url)&&!/^(file|data|blob|about|chrome):/.test(url)&&!(RAW_RE.test(url)&&/bank\.json/.test(url))){
    external.push(url);
    send('Fetch.failRequest',{requestId:q.requestId,errorReason:'InternetDisconnected'});
    return}
   if(INTERCEPT&&RAW_RE.test(url)&&/bank\.json/.test(url)){
    try{const bb=fs.readFileSync(BANK_FILE);rawServed.push(url);
     send('Fetch.fulfillRequest',{requestId:q.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json; charset=utf-8'},{name:'Cache-Control',value:'no-store'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(bb).toString('base64')});
     return}catch(e){}
   }
   send('Fetch.continueRequest',{requestId:q.requestId});return}
  if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}};
 // 9.62: every call has a deadline. A Runtime.evaluate whose promise never settles used to hang the whole test with no
 // verdict at all: check.sh saw no PASS line, called the test failed, and the log stopped mid sentence (t533 in the
 // 9.62 gate). A hung call is now a loud failure that names the method and the expression, so a test can never die
 // silently. 25 s is far above any single call any test makes; FQ_CDP_TIMEOUT overrides it.
 const TMO=+(process.env.FQ_CDP_TIMEOUT||25000);
 const send=(method,params={})=>new Promise((res,rej)=>{const i=++id;
 // 9.72: a call that times out says nothing on its own. A page whose main thread is busy and a browser that has
 // stopped answering look identical from here, and they lead to opposite conclusions: one is a test measuring a page
 // that is too heavy, the other is a run whose every number is worthless. So the timeout opens a second, blank
 // target on the same browser and asks it 1+1. If the blank tab answers, the page was busy; if it does not, the
 // browser or the box is starved. The verdict goes into the error, so the log says which world it was in.
 const heartbeat=async()=>{try{
   const r=await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'});
   const tg=await r.json();
   const w2=new WebSocket(tg.webSocketDebuggerUrl);
   await new Promise((ok,no)=>{w2.onopen=ok;setTimeout(()=>no(new Error('blank tab did not open')),5000)});
   const ans=await new Promise((ok)=>{const to=setTimeout(()=>ok('silent'),5000);
     w2.onmessage=(m)=>{const d=JSON.parse(m.data);if(d.id===1){clearTimeout(to);ok('answered')}};
     w2.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'1+1',returnByValue:true}}))});
   try{w2.close()}catch(e){}
   try{await fetch(`http://127.0.0.1:${port}/json/close/${tg.id}`)}catch(e){}
   return ans==='answered'?'HEARTBEAT: a blank tab answered, so the page was busy':'HEARTBEAT: the blank tab did not answer either, so the browser or the box is starved';
 }catch(e){return 'HEARTBEAT: could not open a blank tab ('+((e&&e.message)||e)+')'}};
   const t=setTimeout(async()=>{delete pend[i];
     const hb=await heartbeat();
     rej(new Error('cdp timeout '+TMO+'ms on '+method+(params&&params.expression?': '+String(params.expression).slice(0,120):'')+' :: '+hb))},TMO);
   pend[i]=d=>{clearTimeout(t);res(d)};ws.send(JSON.stringify({id:i,method,params}))});
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!mobile});
 await send('Page.enable');
 if(INTERCEPT||HERMETIC){try{await send('Fetch.enable',{patterns:[HERMETIC?{urlPattern:'*'}:{urlPattern:'https://raw.githubusercontent.com/elbotsh-instinct/family-quiz-bank/*'}]})}catch(e){}} // 9.72: nothing is injected into the page any more. The harness used to set a flag here that switched the first screen off, which is how every test skipped it.
await send('Page.navigate',{url:(file.startsWith('http')?file:'file://'+file)});await new Promise(r=>setTimeout(r,800));
 // Wait for the app itself, not a fixed delay: a cold browser profile can take longer than the old 800 ms,
 // and a test that evaluates too early fails with "X is not defined" and looks like a broken build.
 for(let i=0;i<40;i++){try{const q=await send('Runtime.evaluate',{expression:"typeof S!=='undefined'&&!!document.querySelector('.app,body')",returnByValue:true});if(q.result&&q.result.result&&q.result.result.value)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 // 1114: THE BLOCKER PROVES ITSELF. "Nothing was blocked" reads as "nothing needed the internet" and equally as "the
 // blocker never engaged" - the same ambiguity that made a plant print ALL PASSED while proving nothing and an
 // interception look dead when a CORS header was missing. So under this flag one deliberate request goes to a known
 // external URL and must come back blocked AND named; a green hermetic run then carries its own proof.
 if(HERMETIC){try{
  const before=external.length;
  const rr=await send('Runtime.evaluate',{expression:"fetch('https://fq-hermetic-selftest.invalid/probe').then(()=>'reached').catch(()=>'blocked')",awaitPromise:true,returnByValue:true});
  const res=rr.result&&rr.result.result&&rr.result.result.value;
  const named=external.slice(before).some(u=>u.indexOf('fq-hermetic-selftest.invalid')>=0);
  note('HERMETIC SELFTEST: '+(res==='blocked'&&named?'the blocker works - a known external URL was blocked and named':'FAILED - the probe returned '+res+' and named='+named));
 }catch(e){note('HERMETIC SELFTEST: FAILED - '+((e&&e.message)||e))}}

 // 9.72: a person who opens this app starts on the first screen and presses «لعبة جديدة». The harness used to skip
 // that screen with a flag; now it does what a person does, one real click on the real button, so the screen leaves
 // the page and a question test measures the page a user actually plays. A test that measures the first screen
 // itself sets KEEP_HOME=1 and gets it untouched.
 if(!process.env.KEEP_HOME){try{await send('Runtime.evaluate',{expression:"(()=>{const b=[...document.querySelectorAll('#home button')].find(x=>/لعبة جديدة/.test(x.textContent||''));if(b){b.click();return 1}return 0})()",returnByValue:true});await new Promise(r=>setTimeout(r,400))}catch(e){}}
 return {send,rawServed,ev:async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value},
  shot:async(p,full)=>{await new Promise(r=>setTimeout(r,900));fs.mkdirSync(path.dirname(p),{recursive:true});let clip;if(full){const m=await send('Page.getLayoutMetrics');const c=m.result.cssContentSize;clip={x:0,y:0,width:c.width,height:Math.min(c.height,4000),scale:1}}const r=await send('Page.captureScreenshot',{format:'png',...(clip?{clip,captureBeyondViewport:true}:{})});fs.writeFileSync(p,Buffer.from(r.result.data,'base64'))},
  close:async()=>{
   try{note('bank intercept: '+rawServed.length+' request(s) served from '+BANK_FILE)}catch(e){} try{const real=external.filter(u=>u.indexOf('fq-hermetic-selftest.invalid')<0);if(real.length)note('HERMETIC: blocked '+real.length+' external request(s) the test tried to make: '+real.slice(0,5).join(' '))}catch(e){}
   // 9.72: closing has to leave nothing behind, on the happy path and on every other one. The old close closed the
   // socket and sent one kill to the parent process; every launch leaked its profile directory. After one night the
   // box carried 5314 of them (28 GB). Now the browser is asked to stop, waited for as a real event, killed as a
   // group only if it will not go, and its profile is deleted with retries.
   // It is async on purpose: the first version waited in a busy loop, which blocks Node's own event loop, so the
   // child's exit was never processed, a zombie still answers kill(pid,0), and every close cost the full four
   // seconds. That is 56 extra seconds in t559 alone, and a blocked event loop under a live CDP socket is exactly
   // how a call ends up timing out with a browser that looks gone.
   try{ws.close()}catch(e){}
   try{ch.kill('SIGTERM')}catch(e){try{process.kill(-ch.pid,'SIGTERM')}catch(e2){}}
   await new Promise(r=>{const t=setTimeout(r,1500);ch.once('exit',()=>{clearTimeout(t);r()})});
   try{process.kill(-ch.pid,'SIGKILL')}catch(e){}
   try{fs.rmSync(prof,{recursive:true,force:true,maxRetries:5,retryDelay:100})}catch(e){}
   const k=PROFILES.indexOf(prof);if(k>=0)PROFILES.splice(k,1)
   forget(ch)
 }}
}


// 9.72: one browser, many pages, for the tests that open a browser per size.
// Why this exists: t559 opened fourteen browsers in one run and on a 2 GB one-CPU box that ends with a browser whose
// debugging port does not answer (measured: the heartbeat in send() reported "could not open a blank tab" three times
// in the gate while the same test passed standalone). Fourteen launches were never the coverage; a fresh page per
// size is. This keeps one browser alive and gives every size its own browser CONTEXT, so storage, cookies and saved
// game state cannot carry from one size to the next, and a fresh page inside it, so nothing carries in the DOM either.
exports.launchBrowser = async function(){
  let port=await freePort();
  if(!port) port=9300+Math.floor(Math.random()*500);
  const prof=fs.mkdtempSync(path.join(os.tmpdir(),'fq-chrome-'));
  PROFILES.push(prof);
  const ch=spawn(CHROME,['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',detached:true});
 LIVE.push(ch);
  let ver;
  for(let i=0;i<50;i++){try{ver=await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();if(ver&&ver.webSocketDebuggerUrl)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
  if(!ver||!ver.webSocketDebuggerUrl) throw new Error('the browser never came up on port '+port);
  const bws=new WebSocket(ver.webSocketDebuggerUrl);await new Promise(r=>bws.onopen=r);
  let bid=0;const bpend={};bws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&bpend[d.id]){bpend[d.id](d);delete bpend[d.id]}};
  const bsend=(method,params={})=>new Promise((res,rej)=>{const i=++bid;const t=setTimeout(()=>{delete bpend[i];rej(new Error('browser cdp timeout on '+method))},25000);
    bpend[i]=d=>{clearTimeout(t);res(d)};bws.send(JSON.stringify({id:i,method,params}))});
  return {
    page: async (w,h,file,mobile)=>{
      const c=await bsend('Target.createBrowserContext',{disposeOnDetach:false});
      const ctxId=c.result.browserContextId;
      const t=await bsend('Target.createTarget',{url:'about:blank',browserContextId:ctxId});
      const tid=t.result.targetId;
      const j=await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const info=j.find(x=>x.id===tid)||j.find(x=>x.type==='page');
      const ws=new WebSocket(info.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
      const BANK_FILE=bankFileFor(file);
      let id=0;const pend={};
 // 1114: THE PAGE'S BANK COMES FROM THE TREE UNDER TEST, NOT FROM THE DEPLOYED SITE. A test that fetches its subject from
 // the internet measures the wrong subject: t622 had it alone, the render pass had it, and on v627 the whole suite had it -
 // every bank-dependent test lost its bank the moment the 1113 guard refused the deployed v626 bank for a v627 page, and
 // about thirty went red for a reason that had nothing to do with what they were testing.
 // Deliberately narrow: only the page's own refresh URL is fulfilled, with THIS tree's bank.json. The file:// page, the
 // absence of a service worker and every request a test makes on purpose are untouched; a test that wants a foreign bank
 // still points BANK_URL at its own server and never reaches this path.
 // AND IT PROVES IT FIRED: rawServed counts what it served, and close() prints the count, because a fix that silently
 // applies to nothing looks exactly like a fix that works.
 const RAW_RE=/^https:\/\/raw\.githubusercontent\.com\/elbotsh-instinct\/family-quiz-bank\//;
 const INTERCEPT=process.env.FQ_NO_BANK_INTERCEPT?false:true;
 // 1114: FQ_PROVE_HERMETIC=1 is the proof that the suite needs no internet, not just that it reads the tree. With it on,
 // EVERY request is paused: the test's own local server is continued, the page's bank refresh is fulfilled from the tree,
 // and anything else - the deployed site, a CDN, a font, an image from anywhere - is BLOCKED and named. A run under this
 // flag that still goes green is a run that cannot reach the internet; a test that needs it says so by name.
 const HERMETIC=!!process.env.FQ_PROVE_HERMETIC;
 const external=[];
 const rawServed=[];
 ws.onmessage=m=>{const d=JSON.parse(m.data);
  if(d.method==='Fetch.requestPaused'){const q=d.params||{};const url=(q.request&&q.request.url)||'';
   if(HERMETIC&&!/^(https?:\/\/)?(127\.0\.0\.1|localhost)([:\/]|$)/.test(url)&&!/^(file|data|blob|about|chrome):/.test(url)&&!(RAW_RE.test(url)&&/bank\.json/.test(url))){
    external.push(url);
    send('Fetch.failRequest',{requestId:q.requestId,errorReason:'InternetDisconnected'});
    return}
   if(INTERCEPT&&RAW_RE.test(url)&&/bank\.json/.test(url)){
    try{const bb=fs.readFileSync(BANK_FILE);rawServed.push(url);
     send('Fetch.fulfillRequest',{requestId:q.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json; charset=utf-8'},{name:'Cache-Control',value:'no-store'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(bb).toString('base64')});
     return}catch(e){}
   }
   send('Fetch.continueRequest',{requestId:q.requestId});return}
  if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}};
      const TMO=+(process.env.FQ_CDP_TIMEOUT||25000);
      const send=(method,params={})=>new Promise((res,rej)=>{const i=++id;
        const tt=setTimeout(()=>{delete pend[i];rej(new Error('cdp timeout '+TMO+'ms on '+method))},TMO);
        pend[i]=d=>{clearTimeout(tt);res(d)};ws.send(JSON.stringify({id:i,method,params}))});
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!mobile});
      await send('Page.enable');
 if(INTERCEPT||HERMETIC){try{await send('Fetch.enable',{patterns:[HERMETIC?{urlPattern:'*'}:{urlPattern:'https://raw.githubusercontent.com/elbotsh-instinct/family-quiz-bank/*'}]})}catch(e){}}
      await send('Page.navigate',{url:(file.startsWith('http')?file:'file://'+file)});
      await new Promise(r=>setTimeout(r,800));
      for(let i=0;i<40;i++){try{const q=await send('Runtime.evaluate',{expression:"typeof S!=='undefined'&&!!document.querySelector('.app,body')",returnByValue:true});if(q.result&&q.result.result&&q.result.result.value)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 // 1114: THE BLOCKER PROVES ITSELF. "Nothing was blocked" reads as "nothing needed the internet" and equally as "the
 // blocker never engaged" - the same ambiguity that made a plant print ALL PASSED while proving nothing and an
 // interception look dead when a CORS header was missing. So under this flag one deliberate request goes to a known
 // external URL and must come back blocked AND named; a green hermetic run then carries its own proof.
 if(HERMETIC){try{
  const before=external.length;
  const rr=await send('Runtime.evaluate',{expression:"fetch('https://fq-hermetic-selftest.invalid/probe').then(()=>'reached').catch(()=>'blocked')",awaitPromise:true,returnByValue:true});
  const res=rr.result&&rr.result.result&&rr.result.result.value;
  const named=external.slice(before).some(u=>u.indexOf('fq-hermetic-selftest.invalid')>=0);
  note('HERMETIC SELFTEST: '+(res==='blocked'&&named?'the blocker works - a known external URL was blocked and named':'FAILED - the probe returned '+res+' and named='+named));
 }catch(e){note('HERMETIC SELFTEST: FAILED - '+((e&&e.message)||e))}}

      if(!process.env.KEEP_HOME){try{await send('Runtime.evaluate',{expression:"(()=>{const b=[...document.querySelectorAll('#home button')].find(x=>/لعبة جديدة/.test(x.textContent||''));if(b){b.click();return 1}return 0})()",returnByValue:true});await new Promise(r=>setTimeout(r,400))}catch(e){}}
      return {send,rawServed,
        ev:async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value},
        shot:async(p,full)=>{await new Promise(r=>setTimeout(r,900));fs.mkdirSync(path.dirname(p),{recursive:true});let clip;if(full){const m=await send('Page.getLayoutMetrics');const cc=m.result.cssContentSize;clip={x:0,y:0,width:cc.width,height:Math.min(cc.height,4000),scale:1}}const r=await send('Page.captureScreenshot',{format:'png',...(clip?{clip,captureBeyondViewport:true}:{})});fs.writeFileSync(p,Buffer.from(r.result.data,'base64'))},
        close:async()=>{try{note('bank intercept: '+rawServed.length+' request(s) served from '+BANK_FILE)}catch(e){} try{const real=external.filter(u=>u.indexOf('fq-hermetic-selftest.invalid')<0);if(real.length)note('HERMETIC: blocked '+real.length+' external request(s) the test tried to make: '+real.slice(0,5).join(' '))}catch(e){} try{ws.close()}catch(e){}
          try{await bsend('Target.closeTarget',{targetId:tid})}catch(e){}
          try{await bsend('Target.disposeBrowserContext',{browserContextId:ctxId})}catch(e){}}};
    },
    close: async ()=>{
      try{bws.close()}catch(e){}
      try{ch.kill('SIGTERM')}catch(e){}
      await new Promise(r=>{const t=setTimeout(r,1500);ch.once('exit',()=>{clearTimeout(t);r()})});
      try{process.kill(-ch.pid,'SIGKILL')}catch(e){}
      try{fs.rmSync(prof,{recursive:true,force:true,maxRetries:5,retryDelay:100})}catch(e){}
      const k=PROFILES.indexOf(prof);if(k>=0)PROFILES.splice(k,1)
      forget(ch)
    }
  };
};
