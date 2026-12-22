// t609: THE HINT PANEL'S BOX SITS ABOVE THE PINNED ANSWER ROW AT REST, NOT UNDER IT.
//
// Why this exists: on the served 1050 a host who bought a hint on a row whose panel is capped could see only the panel's
// first 26 px - a green sliver and the cue - with the rest of the panel's box running behind the pinned answer row, and
// had to scroll to read what they had paid 5 points for. The panel was not in the wrong place: its document-space top
// was right and the card simply under-scrolled, stopping at 59 of its 151 at content 252 with the cap at 192. This test
// asks the question that would have caught it: with the panel open and a cap written, at rest, is the panel's bottom
// above the answer row's top, and is its top still under the header so the first line is readable?
//
// It runs on rows that EXIST: the five rows the cap engages on at 320x568, every hinted row of category 17 (فلك, where
// the playtester's row lives), and a fixed stride through the rest of the bank so the sample is the same on every run.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = path.resolve(process.argv[2] || 'index.html');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);
const BANK = path.join(__dirname, '..', 'bank.json');
const W = 320, H = 568;
const NAMED = ['c18-0123', 'c19-0102', 'c19-0103', 'c19-0114', 'c19-0115'];
const CAT = 17;      // فلك, the category the playtester's row came from
const STRIDE = 40;   // every 40th hinted row, so the sample is fixed rather than random
let fails = 0;
const ok = (msg, cond) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + msg); };
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  let p = path.join(dir, w);
  if (!(fs.existsSync(p) && fs.statSync(p).isFile()) && w === 'bank.json' && fs.existsSync(BANK)) p = BANK;
  // the build directory is not the whole app: hint illustrations live in the repo's img/ and a server that only
  // knows dist/ answers them with a 404, which renders every hint image as nothing and makes every panel look short
  if (!(fs.existsSync(p) && fs.statSync(p).isFile())) { const alt = path.join('/tmp/fqb', w); if (fs.existsSync(alt) && fs.statSync(alt).isFile()) p = alt; }
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    s.writeHead(200, { 'content-type': /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript' : 'text/html' });
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ err: 'notfound', url: w }));
});
const APP = `(()=>{const app=typeof S!=='undefined'&&typeof pick==='function';
  return JSON.stringify({app:!!app,title:String(document.title||''),head:String((document.body&&document.body.innerText)||'').replace(/\\s+/g,' ').slice(0,80)});})()`;
const INIT = `(async()=>{const r=await fetch('/bank.json'); if(!r.ok) return 'BANK HTTP '+r.status;
  let j;try{j=await r.json()}catch(e){return 'BANK not json'}
  window.__bank=j;
  window.__skipCount=1;S.names=['أ','ب'];sample();start();
  for(let i=0;i<80&&!S.cur;i++) await new Promise(r=>setTimeout(r,50));
  tStop();S.view='board';
  const SEC=['easy','medium','hard'], all=[];
  for(let c=0;c<j.cats.length;c++)for(let si=0;si<3;si++){const arr=j.cats[c][SEC[si]]||[];
    for(let ri=0;ri<arr.length;ri++){const row=arr[ri]; if(row&&row.hint) all.push([c,si,ri,row.id||'']);}}
  const named=new Set(${JSON.stringify(NAMED)});
  const pickList=all.filter((x,i)=>named.has(x[3])||x[0]===${CAT}||i%${STRIDE}===0);
  window.__list=pickList;
  return 'ROWS '+pickList.length+' of '+all.length;})()`;
const ONE = (c, si, ri) => `(async()=>{
  const src=window.__bank.cats[${c}][['easy','medium','hard'][${si}]][${ri}];
  S.bank[0][${c}][0]={q:src.q,ch:src.ch,a:src.a,hint:src.hint,ex:src.ex,ty:src.ty,it:src.it,imgs:src.imgs,clues:src.clues||[]};
  S.used[0][${c}][0]=false; S.view='board'; S.cur=null; pick(${c},0);
  S.cur.hint=true; S.cur.halved=true; render();
  try{SPL=0}catch(e){} try{window.__beat=0}catch(e){}
  document.querySelectorAll('.splash').forEach(e=>e.remove());
  if(typeof revealHint==='function') revealHint();
  let prev=null,same=0,t0=Date.now();
  while(Date.now()-t0<6000){const q=document.querySelector('.q.q2');
    const s=q?(q.scrollHeight+'/'+Math.round(q.scrollTop)+'/'+Math.round((q.querySelector('.box.hintbox')||{getBoundingClientRect:()=>({bottom:0})}).getBoundingClientRect().bottom)):'noq';
    if(s===prev){if(++same>=1)break;} else same=0; prev=s; await new Promise(r=>setTimeout(r,35));}
  const q=document.querySelector('.q.q2'), hb=q&&q.querySelector('.box.hintbox'), ans=q&&q.querySelector('.btns.ansrow'),
        hdr=q&&q.querySelector('.qtop'), lf=q&&q.querySelector('.lfp'), act=q&&q.querySelector('.btns.act');
  if(!q||!hb||!ans) return JSON.stringify({err:'noparts',q:!!q,hb:!!hb,ans:!!ans});
  const R=e=>e?+e.getBoundingClientRect().top.toFixed(1):null, B=e=>e?+e.getBoundingClientRect().bottom.toFixed(1):null;
  return JSON.stringify({cap:hb.style.maxHeight||'',content:hb.scrollHeight,panelTop:R(hb),panelBottom:B(hb),
    ansTop:R(ans),hdrBottom:B(hdr),lfTop:R(lf),actTop:R(act),scroll:Math.round(q.scrollTop),
    max:Math.round(q.scrollHeight-q.clientHeight),cardTop:R(q),cardBottom:B(q)});})()`;
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await launch(W, H, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
  const J = b.ev;
  const appr = JSON.parse(await J(APP));
  ok(`the page under the probe is the app (title ${JSON.stringify(appr.title)})`, appr.app);
  if (!appr.app) { await b.close(); srv.close(); process.exit(1); }
  const init = await J(INIT);
  ok(`the bank loads and the sample is built (${init})`, /^ROWS/.test(init));
  if (!/^ROWS/.test(init)) { await b.close(); srv.close(); process.exit(1); }
  const list = JSON.parse(await J('JSON.stringify(window.__list)'));
  let capped = 0, measured = 0;
  for (const [c, si, ri, id] of list) {
    const raw = await J(ONE(c, si, ri));
    let m; try { m = JSON.parse(raw); } catch (e) { ok(`${id} the probe measured the panel (unparseable ${String(raw).slice(0, 80)})`, false); continue; }
    if (m.err) { ok(`${id} the card has a panel and an answer row (${m.err})`, false); continue; }
    // the invariant is not about the cap: an uncapped 100 px panel can end under the pinned answer row just as a
    // capped one can, so every row whose panel fits the band is measured. A panel taller than the band is exempt,
    // because there the first line is what has to be readable and the footer is below the fold by design.
    const band = m.ansTop - m.hdrBottom;
    const fitsBand = (m.panelBottom - m.panelTop) <= band - 0.5;
    if (!fitsBand) continue;
    if (m.cap) capped++;
    measured++;
    const clear = +(m.ansTop - m.panelBottom).toFixed(1);
    ok(`${id} the hint panel's box ends above the pinned answer row at rest (panel ${m.panelTop}-${m.panelBottom}, answer row at ${m.ansTop}, clearance ${clear} px, cap ${m.cap}, content ${m.content}, scroll ${m.scroll} of ${m.max})`, m.panelBottom <= m.ansTop - 0.5);
    ok(`${id} the panel's first line is still under the header (panel top ${m.panelTop} vs header bottom ${m.hdrBottom})`, m.panelTop >= m.hdrBottom - 0.5);
    ok(`${id} the lifeline row is still above the action bar (row ${m.lfTop}, bar ${m.actTop})`, m.lfTop < m.actTop);
  }
  ok(`the sample contained rows where the cap engages (${capped} of ${list.length}) and rows whose panel fits its band (${measured} measured)`, measured > 0);
  await b.close();
  srv.close();
  console.log(fails ? 'HINT PANEL ABOVE THE ANSWER ROW FAILED ' + fails : 'HINT PANEL ABOVE THE ANSWER ROW ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('t609 crashed: ' + ((e && e.message) || e)); process.exit(1); });
