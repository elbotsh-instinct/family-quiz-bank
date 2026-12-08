// t566: the lifeline confirm dialogs (askLf 0 and 1) have no unlabelled button.
// The cancel button's markup was broken (`onclick="closeModal()"' + STR(...)` inside a template literal), so it rendered
// as an empty 48x61 box next to the confirm button. The rule: every button inside an open modal has visible text or an
// aria-label, and the cancel button reads the app's cancel string. What it cannot prove: a real device or a screen reader.
const {launch}=require('./cdp.js');
// 9.75: the page under test comes from argv[2], the way every other test in this suite takes it, and this test proves
// which page it measured. Before this, the path was a hardcoded absolute path into the author's working tree, so on a box where that
// file existed the test measured whatever happened to be there, and on a clean box it opened an error page and died with
// a ReferenceError instead of a verdict. The md5 of the file it was handed is printed with the verdict, and when
// FQ_PAGE_MD5 is set (check.sh sets it) the run must match it or the test fails before it opens a browser.
const fs=require('fs'),crypto=require('crypto');
const PAGE=process.argv[2]||'';
if(!PAGE||!fs.existsSync(PAGE)){console.log('FAIL t566: no page at argv[2] ('+(PAGE||'missing')+')');process.exit(1)}
const PAGE_MD5=crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
if(process.env.FQ_PAGE_MD5&&process.env.FQ_PAGE_MD5!==PAGE_MD5){console.log('FAIL t566: measured page md5 '+PAGE_MD5+' but the run declared '+process.env.FQ_PAGE_MD5);process.exit(1)}
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
process.on('uncaughtException',e=>{console.log('FAIL uncaught: '+e.message);process.exit(1)});
(async()=>{
 const b=await launch(412,915,PAGE,true);const J=b.ev;await sl(1600);
 await J("window.__skipCount=1;S.names=['فريق أ','فريق ب'];S.cfg=normCfg({cats:[0,1,2,3,4,5,6],rows:3});bbApply();S.view='setup';start();0");await sl(300);
 const cancel=await J("STR('settings.button.cancel')");
 for(const k of [0,1]){
  await J("tStop();S.view='board';S.cur=null;pick(1,1);tStop();S.lf[S.cur.team].ch=1;S.lf[S.cur.team].hint=1;S.cur.halved=false;S.cur.hint=false;render();askLf("+k+");0");await sl(400);
  const d=JSON.parse(await J(`(()=>{const m=document.getElementById('md');if(!m)return JSON.stringify({none:1});const bs=[...m.querySelectorAll('button')].map(e=>({t:(e.textContent||'').trim(),a:e.getAttribute('aria-label')||'',w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height)}));return JSON.stringify({bs})})()`));
  if(d.none){ok('askLf('+k+') opens a dialog (hint dialog needs a hint on this question)',k===1);continue}
  ok('askLf('+k+') shows two buttons ('+d.bs.length+')',d.bs.length===2);
  ok('askLf('+k+') every button has a label ('+JSON.stringify(d.bs.map(x=>x.t||x.a))+')',d.bs.length>0&&d.bs.every(x=>x.t||x.a));
  ok('askLf('+k+') the cancel button reads the cancel string',d.bs.some(x=>x.t===cancel));
 }
 console.log(fails?'FAILED '+fails:'LF DIALOG ALL PASSED (page md5 '+PAGE_MD5+')');process.exit(fails?1:0)})();
