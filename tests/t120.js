const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const {execSync}=require('child_process');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
const c=await launch(1340,800,'http://127.0.0.1:8765/index.html',false);const J=c.ev;
const log=(n,v)=>console.log(n,v);
await sl(3500);
log('1 old build',await J(`APP_BUILD+' '+VER+' sw='+(!!navigator.serviceWorker.controller)+' bank='+BB.src`));
await c.send('Page.reload');await sl(2500);
log('2 after reload ctrl',await J(`(async()=>!!navigator.serviceWorker.controller+' caches='+(await caches.keys()))()`));
await J(`localStorage.setItem('fqe_marker','keep-me');localStorage.setItem('fqebankmeta',localStorage.getItem('fqebankmeta')||'{}');0`);
const bankBefore=await J(`(localStorage.getItem('fqebank')||'').length`);
await J(`openHome();hShow('set');typeof sxOpen==='function'&&sxOpen('about');0`);await J(`document.getElementById('fupd').scrollIntoView({block:'center'})`);
await c.shot(SD+'/shots57/a_settings_old_idle.png');
// publish new build
execSync('cp /tmp/w/pg_new/index.html /tmp/w/pg_new/version.json /tmp/w/site/');
await J(`appCheck(true);0`);await sl(1500);
log('3 detect',await J(`AU.st+' latest='+(AU.latest&&AU.latest.version)`));
await J(`document.getElementById('fupd').scrollIntoView({block:'center'})`);await c.shot(SD+'/shots57/b_settings_update_found.png');
await J(`appApply();0`);await sl(3500);
log('4 applied',await J(`APP_BUILD+' '+VER+' marker='+localStorage.getItem('fqe_marker')+' bankLen='+(localStorage.getItem('fqebank')||'').length+' (before '+${bankBefore}+') bank='+BB.src`));
await J(`openHome();hShow('set');typeof sxOpen==='function'&&sxOpen('about');0`);await sl(500);await J(`document.getElementById('fupd').scrollIntoView({block:'center'})`);
await c.shot(SD+'/shots57/c_after_update.png');
// offline reload
await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
await c.send('Page.reload');await sl(2500);
log('5 offline load',await J(`APP_BUILD+' '+VER+' bank='+BB.src+' marker='+localStorage.getItem('fqe_marker')`));
await J(`openHome();hShow('set');typeof sxOpen==='function'&&sxOpen('about');0`);await J(`appCheck(true);0`);await sl(1500);
log('6 offline check',await J(`AU.st`));await J(`document.getElementById('fupd').scrollIntoView({block:'center'})`);await c.shot(SD+'/shots57/d_offline_check.png');
// file:// mode
c.close()})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
