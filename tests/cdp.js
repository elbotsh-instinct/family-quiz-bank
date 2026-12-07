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
exports.launch=async function(w,h,file,mobile){
 let port=await freePort();
 if(!port) port=9300+Math.floor(Math.random()*500);
 // A fresh profile directory per launch, deleted on close. The old name was fq-chrome-<random port>, so two
 // runs could land on the same port and inherit each other's localStorage: that is how one shot set came out
 // with the team names a t66 run had saved, and it made the shot matrix non deterministic.
 const prof=fs.mkdtempSync(path.join(os.tmpdir(),'fq-chrome-'));
 const ch=spawn(CHROME,['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore'});
 let j;for(let i=0;i<50;i++){try{j=await (await fetch(`http://127.0.0.1:${port}/json`)).json();if(j.find(x=>x.type==='page'))break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 const ws=new WebSocket(j.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const pend={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}};
 // 9.62: every call has a deadline. A Runtime.evaluate whose promise never settles used to hang the whole test with no
 // verdict at all: check.sh saw no PASS line, called the test failed, and the log stopped mid sentence (t533 in the
 // 9.62 gate). A hung call is now a loud failure that names the method and the expression, so a test can never die
 // silently. 25 s is far above any single call any test makes; FQ_CDP_TIMEOUT overrides it.
 const TMO=+(process.env.FQ_CDP_TIMEOUT||25000);
 const send=(method,params={})=>new Promise((res,rej)=>{const i=++id;
   const t=setTimeout(()=>{delete pend[i];rej(new Error('cdp timeout '+TMO+'ms on '+method+(params&&params.expression?': '+String(params.expression).slice(0,120):'')))},TMO);
   pend[i]=d=>{clearTimeout(t);res(d)};ws.send(JSON.stringify({id:i,method,params}))});
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!mobile});
 await send('Page.enable');if(!process.env.HOME_ON)await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.__noHome=1'});await send('Page.navigate',{url:(file.startsWith('http')?file:'file://'+file)});await new Promise(r=>setTimeout(r,800));
 // Wait for the app itself, not a fixed delay: a cold browser profile can take longer than the old 800 ms,
 // and a test that evaluates too early fails with "X is not defined" and looks like a broken build.
 for(let i=0;i<40;i++){try{const q=await send('Runtime.evaluate',{expression:"typeof S!=='undefined'&&!!document.querySelector('.app,body')",returnByValue:true});if(q.result&&q.result.result&&q.result.result.value)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 return {send,ev:async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value},
  shot:async(p,full)=>{await new Promise(r=>setTimeout(r,900));fs.mkdirSync(path.dirname(p),{recursive:true});let clip;if(full){const m=await send('Page.getLayoutMetrics');const c=m.result.cssContentSize;clip={x:0,y:0,width:c.width,height:Math.min(c.height,4000),scale:1}}const r=await send('Page.captureScreenshot',{format:'png',...(clip?{clip,captureBeyondViewport:true}:{})});fs.writeFileSync(p,Buffer.from(r.result.data,'base64'))},
  close:()=>{ws.close();ch.kill();try{fs.rmSync(prof,{recursive:true,force:true})}catch(e){}}};
}
