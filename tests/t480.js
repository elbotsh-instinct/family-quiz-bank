// Performance mode: default unchanged (full), light switches the blur and heavy shadows off, auto decides from device memory or slow frames
const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{const tag=process.argv[3]||'x';
 const b=await launch(820,1180,process.argv[2],true);const J=b.ev;await sl(1500);
 ok('default is full',await J("document.documentElement.getAttribute('data-perf')==='full'&&FQ.perf.mode()===2"));
 await J("window.__skipCount=1;sample();start();tStop();0");
 const bd=async()=>J("(()=>{openHome();document.querySelectorAll('.md').forEach(e=>e.remove());const m=document.createElement('div');m.className='md';m.innerHTML='<div class=\"bx\">x</div>';document.body.appendChild(m);const r=[getComputedStyle(m).backdropFilter,getComputedStyle(m.firstChild).backdropFilter,getComputedStyle(m.firstChild).boxShadow];m.remove();return r.join('|')})()");
 const full=await bd();ok('full keeps blur ('+full.slice(0,40)+')',/blur/.test(full));
 await J("sxSetPerf(1);0");await sl(200);
 ok('light sets data-perf',await J("document.documentElement.getAttribute('data-perf')==='light'"));
 const lt=await bd();ok('light removes blur and big shadow ('+lt.slice(0,60)+')',!/blur/.test(lt)&&!/\d{2}px/.test(lt.split('|')[2]));
 const saved=await J("JSON.parse(localStorage.getItem('fqecfg')).perf");ok('choice is saved',saved===1);
 await J("sxSetPerf(2);0");ok('back to full',await J("document.documentElement.getAttribute('data-perf')==='full'"));
 ok('judge: 4 slow frames',await J("FQ.perf.judge([16,16,40,40,40,40,16])===true"));
 ok('judge: 3 slow frames',await J("FQ.perf.judge([16,40,40,40,16,16])===false"));
 ok('judge: smooth',await J("FQ.perf.judge(new Array(20).fill(16.7))===false"));
 // low memory: auto goes light, full stays full
 await J("Object.defineProperty(navigator,'deviceMemory',{get:()=>2,configurable:true});sxSetPerf(2);0");
 ok('low memory + full stays full',await J("document.documentElement.getAttribute('data-perf')==='full'"));
 await J("sxSetPerf(0);0");
 ok('low memory + auto goes light',await J("document.documentElement.getAttribute('data-perf')==='light'"));
 await J("Object.defineProperty(navigator,'deviceMemory',{get:()=>8,configurable:true});sxSetPerf(0);0");
 ok('8 GB + auto stays full at once',await J("document.documentElement.getAttribute('data-perf')==='full'"));

 // real probe with a slowed-down frame clock, then a normal one
 // the probe waits for real frames through a replaced requestAnimationFrame; on a loaded machine a throttled timer
 // can stall that wait forever, and a hung test is reported as a test that could not run (it did, inside gate
 // slices, while passing alone). Eight seconds without frames resolves to null, which fails the assertion loudly.
 const probe=async(ms)=>J(`(async()=>{const raf=window.requestAnimationFrame;window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),${ms});const g=await Promise.race([new Promise(r=>FQ.perf.probe(r)),new Promise(r=>setTimeout(()=>r(null),8000))]);window.requestAnimationFrame=raf;return JSON.stringify([g&&g.length,g&&FQ.perf.judge(g)])})()`);
 ok('probe on slow frames says light',await probe(60)==='[20,true]');
 ok('probe on fast frames says full',await probe(16)==='[20,false]');
 // settings row
 await J("sxSetPerf(2);openHome();hShow('set');sxOpen('app');0");await sl(300);
 ok('settings row has 3 choices',await J("document.querySelectorAll('.sxr[data-k=perf] .sxseg button').length===3"));
 await b.shot(SD+'/perf_set_'+tag+'.png');
 b.close();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)})();
