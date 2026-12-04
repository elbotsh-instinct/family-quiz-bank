const {spawn}=require('child_process');const fs=require('fs');
exports.launch=async function(w,h,file,mobile){
 const port=9300+Math.floor(Math.random()*500);
 const ch=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+port,'--user-data-dir=/tmp/w/p'+port,'about:blank'],{stdio:'ignore'});
 let j;for(let i=0;i<50;i++){try{j=await (await fetch(`http://127.0.0.1:${port}/json`)).json();if(j.find(x=>x.type==='page'))break}catch(e){}await new Promise(r=>setTimeout(r,200))}
 const ws=new WebSocket(j.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const pend={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}};
 const send=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!mobile});
 await send('Page.enable');if(!process.env.HOME_ON)await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.__noHome=1'});await send('Page.navigate',{url:(file.startsWith('http')?file:'file://'+file)});await new Promise(r=>setTimeout(r,800));
 return {send,ev:async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value},
  shot:async(p,full)=>{await new Promise(r=>setTimeout(r,900));let clip;if(full){const m=await send('Page.getLayoutMetrics');const c=m.result.cssContentSize;clip={x:0,y:0,width:c.width,height:Math.min(c.height,4000),scale:1}}const r=await send('Page.captureScreenshot',{format:'png',...(clip?{clip,captureBeyondViewport:true}:{})});fs.writeFileSync(p,Buffer.from(r.result.data,'base64'))},
  close:()=>{ws.close();ch.kill()}}};
