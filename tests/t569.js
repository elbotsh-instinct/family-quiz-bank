// t569: three layer and wording rules, each one read from the running page rather than from the stylesheet text.
//  1. «الفايز» is the one spelling. The mini-game result line said «الفائز» while the rest of the game says «الفايز».
//  2. A dialog is above a toast. The toast sits at 1100 and the dialog was at 1000, so a toast could paint over the
//     words of a question the dialog was asking.
//  3. The action bar is above the confetti. The pieces are fixed at 50 and the bar was at 40, so confetti fell across
//     the button labels of the row the player has to reach.
// What it cannot prove: that a toast never overlaps a dialog on any screen (this reads the stacking order, which is the
// rule; the position of a toast is a separate layout question).
const {launch}=require('./cdp.js');
// 9.75: the page under test comes from argv[2], the way every other test in this suite takes it, and this test proves
// which page it measured. Before this, the path was a hardcoded absolute path into the author's working tree, so on a box where that
// file existed the test measured whatever happened to be there, and on a clean box it opened an error page and died with
// a ReferenceError instead of a verdict. The md5 of the file it was handed is printed with the verdict, and when
// FQ_PAGE_MD5 is set (check.sh sets it) the run must match it or the test fails before it opens a browser.
const fs=require('fs'),crypto=require('crypto');
const PAGE=process.argv[2]||'';
if(!PAGE||!fs.existsSync(PAGE)){console.log('FAIL t569: no page at argv[2] ('+(PAGE||'missing')+')');process.exit(1)}
const PAGE_MD5=crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
if(process.env.FQ_PAGE_MD5&&process.env.FQ_PAGE_MD5!==PAGE_MD5){console.log('FAIL t569: measured page md5 '+PAGE_MD5+' but the run declared '+process.env.FQ_PAGE_MD5);process.exit(1)}
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
process.on('uncaughtException',e=>{console.log('FAIL uncaught: '+e.message);process.exit(1)});
(async()=>{
 const b=await launch(412,915,PAGE,true);const J=b.ev;await sl(1500);
 await J("window.__skipCount=1;S.names=['أبطال','الصقور'];sample();start();0");await sl(400);

 // 1. the one spelling
 const w=await J("STR('mini.result.winner')");
 const bad=JSON.parse(await J("(()=>{const k=[];FQ.strKeys().forEach(s=>{if(String(FQ.str(s)).indexOf('الفائز')>=0)k.push(s)});return JSON.stringify(k)})()"));
 ok('the mini-game result line says «الفايز» ('+w+')',w==='الفايز');
 ok('no string in the table still says «الفائز» ('+(bad.length?bad.join(','):'none')+')',bad.length===0);

 // 3. the action bar above the confetti
 await J("(()=>{const t=S.turn;for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[t][c][d]){pick(c,d);return 1}return 0})()");await sl(500);
 await J("confetti(3);0");await sl(250);
 const cf=JSON.parse(await J(`(()=>{const a=document.querySelector('.btns.act');const p=document.querySelector('.cf');if(!a||!p)return JSON.stringify({none:1});
  return JSON.stringify({bar:+getComputedStyle(a).zIndex||0,cf:+getComputedStyle(p).zIndex||0})})()`));
 ok('the action bar is above the confetti ('+cf.bar+' > '+cf.cf+')',!cf.none&&cf.bar>cf.cf);

 // 2. a dialog above a toast
 await J("ask('سؤال تجريبي','تمام',()=>{});toast('تنبيه');0");await sl(400);
 const md=JSON.parse(await J(`(()=>{const m=document.getElementById('md');const f=document.querySelector('.fx');if(!m||!f)return JSON.stringify({none:1});
  return JSON.stringify({md:+getComputedStyle(m).zIndex||0,fx:+getComputedStyle(f).zIndex||0})})()`));
 ok('a dialog is above a toast ('+md.md+' > '+md.fx+')',!md.none&&md.md>md.fx);
 ok('no page errors',await J("(window.__e||'')===''"));
 b.close();console.log(fails?'FAILED '+fails:'LAYERS ALL PASSED (page md5 '+PAGE_MD5+')');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t569 crashed: '+((e&&e.message)||e));process.exit(1)});
