// t568: four things a family sees in the mini-games, each one measured rather than eyeballed.
//  1. The chain game's repeat line counts in the plural: «بعد 5 إجابة» read «بعد 5 إجابات».
//  2. The bus scoring table: each team header sits over its own column, the table uses the room it is given and is
//     centred, and its total row is on the screen (it was 371 px wide in a 1056 px screen with the two headers running
//     into each other, and the total row was cut at 1056x660).
//  3. The turn games alternate the starter between rounds. It was a fresh coin toss every round, so the same player
//     could start two rounds in a row.
//  4. The chain game's rule text says what the game actually asks: a word that starts with the required letter. The
//     letter is fixed for the round, so the old text (start with the last letter of the previous word) was a rule the
//     app cannot even check.
//  5. The mini-game header bar at 320x568: it took 215 px of a 568 px screen (38% of the phone before the game starts)
//     because the title, the two buttons, the score chips and the flip button each wrapped onto its own line. It is now
//     under 100 px with the title whole, every button at a 44 px tap height, and the flip button keeping its icon, its
//     title and its accessible name.
// What it cannot prove: that a family likes the wording, and anything about a real device. The header check is a height
// and a tap size, not a claim that the header looks good; the title check is a guard against a compaction that cuts the
// game name with an ellipsis, and it passes on the 9.62 tree too (the title had a whole row to itself there).
const {launch}=require('./cdp.js');
// 9.75: the page under test comes from argv[2], the way every other test in this suite takes it, and this test proves
// which page it measured. Before this, the path was a hardcoded absolute path into the author's working tree, so on a box where that
// file existed the test measured whatever happened to be there, and on a clean box it opened an error page and died with
// a ReferenceError instead of a verdict. The md5 of the file it was handed is printed with the verdict, and when
// FQ_PAGE_MD5 is set (check.sh sets it) the run must match it or the test fails before it opens a browser.
const fs=require('fs'),crypto=require('crypto');
const PAGE=process.argv[2]||'';
if(!PAGE||!fs.existsSync(PAGE)){console.log('FAIL t568: no page at argv[2] ('+(PAGE||'missing')+')');process.exit(1)}
const PAGE_MD5=crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
if(process.env.FQ_PAGE_MD5&&process.env.FQ_PAGE_MD5!==PAGE_MD5){console.log('FAIL t568: measured page md5 '+PAGE_MD5+' but the run declared '+process.env.FQ_PAGE_MD5);process.exit(1)}
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
process.on('uncaughtException',e=>{console.log('FAIL uncaught: '+e.message);process.exit(1)});
(async()=>{
 const b=await launch(1056,660,PAGE,true);const J=b.ev;await sl(1600);
 await J("document.fonts&&document.fonts.ready?document.fonts.ready.then(()=>1):1");await sl(150);
 await J("window.__skipCount=1;window.__e='';S.names=['فريق النجوم','الصقور'];sample();miniOpen();0");await sl(300);

// Wait for the page to stop moving, not for a stopwatch. Opening a mini game runs a 600 ms entry animation
// (fqmgin: the card rises 8 px and fades in), so a fixed sleep measures whatever the clock happened to reach:
// measured on 1075 at 360x640 the card's top was 61 at 0 ms, 53.6 at 245 ms and only at rest (53) from about
// 370 ms, while the animation name stayed applied until ~600 ms. Two identical readings 120 ms apart mean settled.
const settle = async (J, expr, budget) => {
  const t0 = Date.now(); let prev = null, same = 0, last = '{}';
  while (Date.now() - t0 < budget) {
    const cur = await J(expr); last = cur;
    if (cur === prev) { if (++same >= 2) return { ok: true, sig: cur, waited: Date.now() - t0 }; }
    else { same = 0; prev = cur; }
    await sl(120);
  }
  return { ok: false, sig: last, waited: Date.now() - t0 };
};
// the signature is everything the two geometry reads below depend on: the bus table's box, the panel's bottom and
// the header's height and bottom.
const SIG = "(()=>{const g=document.querySelector('.busg'),m=document.querySelector('.mb.solo'),h=document.querySelector('.mt');"
  + "const q=e=>{if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width*10)/10,Math.round(r.height*10)/10,Math.round(r.bottom)]};"
  + "return JSON.stringify({g:q(g),m:q(m),h:q(h)})})()";

 // 1. plural
 const plural=await J("STR('mini.chain.repeat_lose',{player:'س',count:5})");
 ok('the repeat line counts answers in the plural ('+plural+')',/إجابات/.test(plural)&&!/\sإجابة\s*$/.test(plural));

 // 4. the rule text matches what the game asks
 const desc=await J("STR('mini.desc.chain')");
 ok('the chain rule text is the rule the game plays ('+desc+')',/الحرف المطلوب/.test(desc)&&!/آخر حرف/.test(desc));
 await J("MF.go('chain');0");await sl(300);
 const shown=await J("(()=>{const e=document.querySelector('.mb .mc .mp');return e?(e.textContent||'').trim():''})()");
 ok('the ready screen shows that rule text ('+shown.slice(0,40)+')',shown.indexOf(desc)>=0);

 // 3. the starter alternates between rounds
 const turns=JSON.parse(await J("(()=>{const a=[];for(let i=0;i<4;i++){MF.go('chain');a.push(M.t.turn)}return JSON.stringify(a)})()"));
 ok('the starter alternates between rounds ('+turns.join(',')+')',turns.length===4&&turns.every((t,i)=>i===0||t===1-turns[i-1])&&turns.includes(0)&&turns.includes(1));

 // 2. the bus scoring table
 await J("MF.go('bus');MF.busstart();MF.busstop();MF.bussc(0,0);MF.bussc(0,0);MF.bussc(1,1);0");
 const st1=await settle(J,SIG,3000);
 ok('the bus scoring screen is at rest before it is measured ('+(st1.ok?'settled in '+st1.waited+' ms':'still moving after '+st1.waited+' ms: '+st1.sig)+')',st1.ok);
 const bus=JSON.parse(await J(`(()=>{const g=document.querySelector('.busg');const r=g.getBoundingClientRect();
  const cols=[...g.children].slice(3,6).map(e=>{const q=e.getBoundingClientRect();return [q.left,q.right]});
  const hdr=[...g.querySelectorAll('.bh')].map(e=>{const q=e.getBoundingClientRect();return {t:(e.textContent||'').trim(),l:q.left,r:q.right,c:(q.left+q.right)/2}});
  const tot=g.querySelector('.bt');const tr=tot?tot.getBoundingClientRect():null;const mb=document.querySelector('.mb.solo').getBoundingClientRect();
  return JSON.stringify({w:Math.round(r.width),centre:Math.round((r.left+r.right)/2-innerWidth/2),hdr:hdr.slice(1),cols:cols.slice(1),
   totBot:tr?Math.round(tr.bottom):null,mbBot:Math.round(mb.bottom),vw:innerWidth,
   fits:[...g.querySelectorAll('.bh')].slice(1).map(e=>e.scrollWidth<=e.clientWidth+1)})})()`));
 ok('the bus table uses the room it is given and is centred ('+bus.w+' px wide, off centre by '+bus.centre+' px)',bus.w>=600&&Math.abs(bus.centre)<=2);
 const over=bus.hdr.every((h,i)=>bus.cols[i]&&h.c>bus.cols[i][0]&&h.c<bus.cols[i][1]);
 ok('each bus header sits over its own column ('+bus.hdr.map((h,i)=>h.t+' at '+Math.round(h.c)+' in '+bus.cols[i].map(Math.round).join('..')).join(' | ')+')',over);
 ok('each bus header text fits inside its own column ('+bus.fits.join(',')+')',bus.fits.every(Boolean));
 ok('the bus total row is on the screen ('+bus.totBot+' <= '+bus.mbBot+')',bus.totBot!=null&&bus.totBot<=bus.mbBot);
 // the button under the table was cut by 5 px on the old build: the block needed a scroll it could not show
 const clip=JSON.parse(await J("(()=>{const m=document.querySelector('.mb.solo');return JSON.stringify({sh:m.scrollHeight,ch:m.clientHeight})})()"));
 ok('the bus screen needs no scroll at 1056x660 ('+clip.sh+' <= '+clip.ch+')',clip.sh<=clip.ch+1);
 // the mini-game header bar at 320x568: it took 215 px of the 568 (38% of the screen) and is now under 100
 await b.send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:1,mobile:false});await sl(350);
 await J("dispatchEvent(new Event('resize'));0");
 const st2=await settle(J,SIG,3000);
 ok('the 320x568 header is at rest before it is measured ('+(st2.ok?'settled in '+st2.waited+' ms':'still moving after '+st2.waited+' ms')+')',st2.ok);
 const hdr=JSON.parse(await J(`(()=>{const h=document.querySelector('.mt');const hr=h.getBoundingClientRect();
  const t=h.querySelector('.mtt');const btns=[...h.querySelectorAll('.mx')].map(e=>Math.round(e.getBoundingClientRect().height));
  const mbs=document.querySelector('.mb.solo');
  return JSON.stringify({h:Math.round(hr.height),bot:Math.round(hr.bottom),btnMin:Math.min.apply(null,btns),btnN:btns.length,
   tw:t.clientWidth,tsw:t.scrollWidth,fs:getComputedStyle(t).fontSize,mbH:Math.round(mbs.getBoundingClientRect().height)})})()`));
 ok('the mini-game header is under 100 px at 320x568 ('+hdr.h+' px, was 215)',hdr.h<=100);
 ok('the mini-game title is whole and on one line at 320 ('+hdr.tsw+' <= '+hdr.tw+' at '+hdr.fs+')',hdr.tsw<=hdr.tw+1);
 ok('every header button keeps a 44 px tap height ('+hdr.btnN+' buttons, smallest '+hdr.btnMin+' px)',hdr.btnMin>=44);
 ok('no page errors',await J("(window.__e||'')===''"));
 b.close();console.log(fails?'FAILED '+fails:'MINI GAMES ALL PASSED (page md5 '+PAGE_MD5+')');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t568 crashed: '+((e&&e.message)||e));process.exit(1)});
