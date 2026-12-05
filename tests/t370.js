const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));const W=+process.argv[3]||1280,H=+process.argv[4]||800;const b=await launch(W,H,process.argv[2],W<800);const J=b.ev;await sl(1500);
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};sample();S.names=['فريق الصقور','فريق النمور'];start();S.chal=true;0");await sl(500);
const run=async(st)=>{await J("CFG.st="+st+";start();S.chal=true;0");await sl(400);await J("pick(1,0);0");await sl(300);await J("wrong();while(S.cur&&!S.cur.chal&&S.view=='q')wrong();0");await sl(200);
 const r1=await J("S.cur.chal+' left='+tmr.left");await J("startChal();0");await sl(500);
 return r1+' | chal: left='+await J("tmr.left+' tot='+tTot()+' run='+tmr.run");};
console.log('default off',await run(0));
console.log('10s on',await run(10));
await b.shot(SD+'/steal10_'+(W<800?'phone':'tv')+'.png');
console.log('reset btn in chal',await J("(()=>{tStart();return tmr.left})()"));
await J("tmr.left=3;tmr.end=Date.now()+3000;0");await sl(3600);console.log('after 0',await J("tmr.left+' ring='+document.getElementById('tw').className+' view='+S.view"));
console.log('chalRight still works',await J("(()=>{const s=S.score.slice();chalRight();return JSON.stringify(s)+'->'+JSON.stringify(S.score)})()"));
await J("CFG.st=0;saveCfg();0");
// settings row
await J("openHome();hShow('set');sxOpen('rules');0");await sl(500);await b.shot(SD+'/steal_settings_'+(W<800?'phone':'tv')+'.png');
console.log('errors',await J("window.__e"));b.close()})();
