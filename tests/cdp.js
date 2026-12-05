const {spawn,execSync}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');
// The browser is looked up, not assumed: CHROME_BIN first, then the usual names on Linux and macOS.
const CHROME=(()=>{const c=[process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser',
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
 for(const n of c){try{if(n.includes('/')?fs.existsSync(n):execSync('command -v '+n,{stdio:['ignore','pipe','ignore']}).toString().trim())return n}catch(e){}}
 throw new Error('no chrome found: set CHROME_BIN to the browser binary')})();
exports.launch=async function(w,h,file,mobile){
 const port=9300+Math.floor(Math.random()*500);
 // A fresh profile directory per launch, deleted on close. The old name was fq-chrome-<random port>, so two
 // runs could land on the same port and inherit each other's localStorage: that is how one shot set came out
 // with the team names a t66 run had saved, and it made the shot matrix non deterministic.
 const prof=fs.mkdtempSync(path.join(os.tmpdir(),'fq-chrome-'));
 const ch=spawn(CHROME,['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore'});
 let j;for(let i=0;i<50;i++){try{j=await (await fetch(`http://127.0.0.1:${port}/json`)).json();if(j.find(x=>x.type==='page'))break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 const ws=new WebSocket(j.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const pend={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}};
 const send=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!mobile});
 await send('Page.enable');if(!process.env.HOME_ON)await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.__noHome=1'});await send('Page.navigate',{url:(file.startsWith('http')?file:'file://'+file)});await new Promise(r=>setTimeout(r,800));
 // Wait for the app itself, not a fixed delay: a cold browser profile can take longer than the old 800 ms,
 // and a test that evaluates too early fails with "X is not defined" and looks like a broken build.
 for(let i=0;i<40;i++){try{const q=await send('Runtime.evaluate',{expression:"typeof S!=='undefined'&&!!document.querySelector('.app,body')",returnByValue:true});if(q.result&&q.result.result&&q.result.result.value)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 return {send,ev:async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value},
  shot:async(p,full)=>{await new Promise(r=>setTimeout(r,900));fs.mkdirSync(path.dirname(p),{recursive:true});let clip;if(full){const m=await send('Page.getLayoutMetrics');const c=m.result.cssContentSize;clip={x:0,y:0,width:c.width,height:Math.min(c.height,4000),scale:1}}const r=await send('Page.captureScreenshot',{format:'png',...(clip?{clip,captureBeyondViewport:true}:{})});fs.writeFileSync(p,Buffer.from(r.result.data,'base64'))},
  close:()=>{ws.close();ch.kill();try{fs.rmSync(prof,{recursive:true,force:true})}catch(e){}}};
}
