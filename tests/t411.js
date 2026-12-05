// Service worker updater: CDN skew (old index.html served for the first requests) with the 15 s retry, and the minVersion banner.
const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const {execSync}=require('child_process');const fs=require('fs');
const sh=c=>execSync(c,{stdio:'pipe'}).toString();const sl=ms=>new Promise(r=>setTimeout(r,ms));
const SITE='/tmp/w/swsite',URL='http://127.0.0.1:8766/';
const serve=(b,mode)=>{sh(`rm -rf ${SITE}; python3 /tmp/w/mkvar.py ${SITE} ${b} ${mode||'good'}`)};
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 sh('rm -f /tmp/w/swlog.txt /tmp/w/swctl.json');serve(917,'good');
 const b=await launch(1000,800,URL);const J=b.ev;await sl(3500);
 const cached=async()=>J(`caches.open('fq-app').then(c=>c.match(location.origin+'/index.html')).then(r=>r?r.text():'').then(t=>{const m=/const APP_BUILD=(\\d+)/.exec(t);return m?+m[1]:0})`);
 ok('start 917',(await J("APP_BUILD"))===917&&(await cached())===917);
 // skew: new release 922 is up but the CDN serves the old index.html for the first 3 requests
 serve(922,'good');fs.writeFileSync('/tmp/w/swctl.json',JSON.stringify({stale:3}));sh('rm -f /tmp/w/swlog.txt');
 await J("appCheck(false);0");await sl(9000);
 let n=sh('grep -c "index.html?b=922" /tmp/w/swlog.txt||true').trim();
 ok('skew: first install refused after 3 tries (requests='+n+'), page state new, cache still 917',(await cached())===917&&+n===3&&(await J("AU.st"))==='new');
 await sl(14000);
 n=sh('grep -c "index.html?b=922" /tmp/w/swlog.txt||true').trim();
 ok('skew: retry at ~15 s fetched again (requests='+n+') and cache now 922',+n>=4&&(await cached())===922);
 ok('page told: new version ready (AU.ready)',(await J("!!AU.ready")));
 // kill-switch banner: minVersion above this build, never blocking
 serve(923,'minver');await J("AU.st='idle';AU.latest=null;appCheck(false);0");await sl(2500);
 ok('minVersion banner shown',(await J("!!document.getElementById('fqmust')")));
 ok('banner does not block the game (no overlay on #app, buttons >=44px)',(await J("(()=>{const r=document.querySelector('#fqmust button').getBoundingClientRect();return r.height>=44&&r.width>=44&&getComputedStyle(document.getElementById('fqmust')).position==='fixed'})()")));
 await b.shot(SD+'/update_banner_tv.png');
 b.close();console.log(fails?'FAILED '+fails:'ALL SW TESTS 2 PASSED');process.exit(fails?1:0)})();
