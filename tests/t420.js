// Flow screens keep their scroll place when a tap re-renders them
const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{const tag=process.argv[3]||'x';
 const b=await launch(820,520,process.argv[2],true);const J=b.ev;await sl(1500);
 await J("W.source='own';W.step='topics';S.view='setup';render();0");await sl(500);
 const st=()=>J("document.querySelector('.flow .fwrap').scrollTop");
 const room=await J("(()=>{const f=document.querySelector('.flow .fwrap');return f.scrollHeight-f.clientHeight})()");
 ok('list scrolls in test (room='+room+')',room>150);
 await J("document.querySelector('.flow .fwrap').scrollTop=150;0");await sl(300);
 const s0=await st();await b.shot(SD+'/t420_'+tag+'_before.png');
 // tap a real category button near the middle of the view
 await J("(()=>{const bs=[...document.querySelectorAll('.ftc')];const t=bs.find(x=>{const r=x.getBoundingClientRect();return r.top>150&&r.bottom<450});t.click()})();0");await sl(600);
 const s1=await st();await b.shot(SD+'/t420_'+tag+'_after.png');
 ok('topic tap keeps scroll ('+s0+' -> '+s1+')',Math.abs(s1-s0)<=1);
 await J("fAll();0");await sl(300);const s2=await st();
 ok('select-all keeps scroll ('+s2+')',Math.abs(s2-s0)<=1);
 await J("flowGo('teams');0");await sl(300);const s3=await st();
 ok('moving to another step starts at top ('+s3+')',s3===0);
 await J("flowGo('topics');0");await sl(300);const s4=await st();
 ok('coming back to topics starts at top ('+s4+')',s4===0);
 b.close();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)})();
