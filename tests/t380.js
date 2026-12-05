const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));const W=+process.argv[3]||1280,H=+process.argv[4]||800;const b=await launch(W,H,process.argv[2],W<800);const J=b.ev;await sl(1500);
const tag=W<800?'phone':'tv';
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};sample();S.names=['فريق الصقور','فريق النمور'];start();0");await sl(500);
await J("S.view='over';S.score=[120,80];render();0");await sl(1200);
console.log('default: no wheel button',await J("!document.querySelector('button[onclick=\"wheelOpen()\"]')"));
await J("CFG.wh=true;render();0");await sl(500);
console.log('on: wheel button',await J("!!document.querySelector('button[onclick=\"wheelOpen()\"]')"));
await b.shot(SD+'/wheel_over_'+tag+'.png');
await J("wheelOpen();0");await sl(400);
console.log('who',await J("document.querySelector('.fq-wh-who').textContent"));
await b.shot(SD+'/wheel_open_'+tag+'.png');
// animated spin
await J("wheelSpin();0");await sl(5000);
const r1=await J("JSON.stringify({res:document.getElementById('whres').textContent,i:WHS.i,rot:WHS.rot%360,n:wheelList().length})");console.log('spin',r1);
const o=JSON.parse(r1);const seg=360/o.n;const under=((360-o.rot)%360)/seg;console.log('under pointer segment',Math.floor(under),'expected',o.i);
await b.shot(SD+'/wheel_result_'+tag+'.png');
// reduce motion jump
await J("CFG.rm=true;applyRm();document.getElementById('whgo').click();0");await sl(300);
console.log('rm instant',await J("document.getElementById('whres').textContent!=='...'&&wheelList().includes(document.getElementById('whres').textContent)"));
// custom list
await J("closeModal();wheelEdit();document.getElementById('whta').value='عقوبة أ\\nعقوبة ب\\nعقوبة ج';wheelSave();0");await sl(300);
console.log('custom list',await J("JSON.stringify(wheelList())"));
await J("CFG.whl=['x'];0");console.log('one line falls back to default',await J("wheelList().length"));
await J("CFG.whl=[];CFG.wh=false;CFG.rm=false;applyRm();saveCfg();0");
console.log('errors',await J("window.__e"));b.close()})();
