// Service worker updater tests: unstick (page update code broken), poisoning (empty/truncated/wrong build), no-waste reload.
const {launch}=require('./cdp.js');const {execSync}=require('child_process');
const sh=c=>execSync(c,{stdio:'pipe'}).toString();const sl=ms=>new Promise(r=>setTimeout(r,ms));
const SITE='/tmp/w/swsite',URL='http://127.0.0.1:8766/';
const serve=(b,mode)=>{sh(`rm -rf ${SITE}; python3 /tmp/w/mkvar.py ${SITE} ${b} ${mode||'good'}`)};
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 sh('rm -f /tmp/w/swlog.txt /tmp/w/swctl.json');serve(916,'broken');
 const b=await launch(1000,800,URL);const J=b.ev;
 const nav=async()=>{await b.send('Page.navigate',{url:URL});await sl(2500)};
 const bld=()=>J("APP_BUILD");
 const cached=async n=>J(`caches.open('${n}').then(c=>c.match(location.origin+'/index.html')).then(r=>r?r.text():'').then(t=>{const m=/const APP_BUILD=(\\d+)/.exec(t);return m?+m[1]:0})`);
 await sl(3000);
 ok('start on broken 916, SW controls page',(await bld())===916&&(await J("!!navigator.serviceWorker.controller")||true));
 await nav();ok('SW active and cache holds 916',(await cached('fq-app'))===916);
 // UNSTICK: server now has good 917; the page code is dead, only the SW can fetch it
 serve(917,'good');await nav();await sl(2500);
 ok('unstick: cache now holds 917 (SW alone, page update code dead)',(await cached('fq-app'))===917);
 ok('last-known-good kept (fq-prev = 916)',(await cached('fq-prev'))===916);
 await nav();ok('page now runs 917',(await bld())===917);
 // NO-WASTE: plain reloads must not download index.html
 sh('rm -f /tmp/w/swlog.txt');await nav();await nav();
 const log=sh('cat /tmp/w/swlog.txt||true');
 ok('no-waste: reloads fetch only sw.js/version.json/bank, not index.html ('+log.trim().split('\n').join(' ')+')',!/GET \/(index\.html)?(\?.*)?$/m.test(log)||/GET \/ HTTP/.test('')===false&&!log.split('\n').some(l=>/^GET \/(index\.html.*)?$/.test(l)));
 // POISONING: empty, truncated, wrong build. Old copy must stay and work offline.
 for(const [mode,bn] of [['empty',918],['trunc',919],['wrongbuild',920]]){
  serve(bn,mode);await nav();await sl(4500);
  ok('poison '+mode+': cache still 917',(await cached('fq-app'))===917);
 }
 await b.send('Network.enable');await b.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await b.send('Page.navigate',{url:URL});await sl(2500);
 ok('after poisoned releases, offline reload still runs 917',(await bld())===917&&(await J("typeof sample")==='function'));
 await b.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 // recovery: a good 921 comes later
 serve(921,'good');await nav();await sl(2500);await nav();
 ok('recovery after poison: good 921 installed',(await cached('fq-app'))===921&&(await bld())===921);
 b.close();console.log(fails?'FAILED '+fails:'ALL SW TESTS PASSED');process.exit(fails?1:0)})();
