// t620: A RE-MEASURE PASS MUST NOT CHANGE WHAT THE PLAYER SEES WHEN THEY SCROLL.
// 1094's test (and this suite) only asked whether the scroll POSITION survived a pass. It did, so the build went green -
// while fitRoad was still measuring the answers in screen coordinates: a swipe lifts every answer by scrollTop, the next
// pass read the card as entering, dropped the cue class and gave the port its 28px back under the player's finger. A
// player who does the right thing - scrolls to read the rest - lost the only thing telling them there was a rest.
//
// So this asserts three things after a swipe, at every sample: the scroll position holds, the cue state is exactly what
// it was, and the port's height has not changed. The middle one is the one the old test was missing.
//
//   node t620.js <index.html>              the guard
// It is proven to fail by running it against a build without the content-coordinate correction (the 1094 tree), where the
// scroll holds but the cue drops and the port grows - the exact shape the 1094 test could not see.
require('./crashguard.js');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2]);
const DIR = path.dirname(PAGE);
const ROOT = fs.existsSync(path.join(DIR, 'img')) ? DIR : (fs.existsSync(path.join(path.dirname(DIR), 'img')) ? path.dirname(DIR) : DIR);
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const MIME = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
function serve(root) {
  return new Promise((res) => {
    const s = http.createServer((req, rep) => {
      const u = decodeURIComponent((req.url || '/').split('?')[0]);
      const f = (u === '/' || u === '/index.html') ? PAGE : path.join(root, u);
      if (!f.startsWith(root)) { rep.writeHead(403).end(); return; }
      fs.readFile(f, (e, b) => {
        if (e) { rep.writeHead(404).end(); return; }
        rep.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }).end(b);
      });
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}
// the same row the auditor used: ترتيب hard, a question whose answers are 23.8px past the port at 320, so the cue is on
// and the row scrolls 70px
const DEAL = `(()=>{const B=roadBank();const cats=Object.keys(B);const T=['easy','medium','hard'];
  let qtext=null;
  for(const c of (BB.snap.cats||[])) for(const lvl of T) for(const it of (c[lvl]||[])) if(it&&it.id==='c09-0130') qtext=String(it.q||'').trim();
  if(!qtext) return JSON.stringify({err:'c09-0130 not in bank'});
  let hit=null;
  for(const c of cats) for(let t=0;t<3&&!hit;t++){const pool=B[c][T[t]]||[];
    for(let i=0;i<pool.length;i++){ if(String(pool[i].q||'').trim()===qtext){hit={c,t,i};break;} } }
  if(!hit) return JSON.stringify({err:'row not in roadBank'});
  const idx=cats.indexOf(hit.c), len=(B[hit.c][T[hit.t]]||[]).length, orig=Math.random;
  return new Promise(res=>{let tries=0;const tick=()=>{
    const tiers=[...document.querySelectorAll('#roadhost .fq-road-tier')];
    if(tiers[hit.t]){ let k=0;
      Math.random=()=>{k++; if(k===1) return (idx+0.5)/cats.length; if(k===2) return (hit.i+0.5)/len; return orig();};
      tiers[hit.t].click(); Math.random=orig; res(JSON.stringify(hit)); return; }
    if(++tries>40){Math.random=orig;res(JSON.stringify({err:'no tier'}));return;} setTimeout(tick,100);}; tick();})})()`;
// one read of everything the player can see: the scroll position, the cue state (strip and chevron classes), the port
const STATE = `(()=>{const p=document.getElementById('roadhost');
  const r=p.querySelector('.fq-road-root'); if(!r) return JSON.stringify({err:'no root'});
  const sc=r.scrollHeight>r.clientHeight+1?r:(r.parentElement&&r.parentElement.scrollHeight>r.parentElement.clientHeight+1?r.parentElement:null);
  return JSON.stringify({top:sc?Math.round(sc.scrollTop):null,
    room:sc?sc.scrollHeight-sc.clientHeight:0,
    over:r.classList.contains('fq-road-over'),
    cue:r.classList.contains('fq-road-scrolls'),
    port:r.clientHeight})})()`;
const SWIPE = `(()=>{const p=document.getElementById('roadhost');
  const r=p.querySelector('.fq-road-root');
  const sc=r.scrollHeight>r.clientHeight+1?r:(r.parentElement&&r.parentElement.scrollHeight>r.parentElement.clientHeight+1?r.parentElement:null);
  if(!sc) return 'none'; sc.scrollTop=70; return String(Math.round(sc.scrollTop))})()`;
(async () => {
  const srv = await serve(ROOT);
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  let b;
  try {
    b = await launch(320, 568, url, true);
    const J = b.ev;
    await sl(1600);
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0"); await sl(400);
    await J("MF.close();miniOpen();MF.go('road');0"); await sl(800);
    // three deals in a row, so a pass that is only wrong on the first one cannot hide behind a lucky second
    for (let round = 1; round <= 3; round++) {
      const d = JSON.parse(await J(DEAL));
      if (d.err) { ok('320x568 round ' + round + ': the row deals', false, d.err); continue; }
      await sl(120);
      const before = JSON.parse(await J(STATE));
      const set = await J(SWIPE);
      const after = JSON.parse(await J(STATE));
      const cueBefore = before.cue, overBefore = before.over, portBefore = before.port;
      let held = true, cueKept = true, portKept = true, detail = [];
      for (const t of [140, 200, 260, 320, 420, 600]) {
        await sl(t === 140 ? 40 : 60);
        const s = JSON.parse(await J(STATE));
        if (s.top !== 70) { held = false; detail.push(t + 'ms top ' + s.top); }
        if (s.cue !== cueBefore || s.over !== overBefore) { cueKept = false; detail.push(t + 'ms cue ' + s.cue + '/' + s.over + ' was ' + cueBefore + '/' + overBefore); }
        if (s.port !== portBefore) { portKept = false; detail.push(t + 'ms port ' + s.port + ' was ' + portBefore); }
      }
      ok('320x568 round ' + round + ': the swipe holds at 70 from 140ms to 600ms (set ' + set + ')', held, detail.join(' | '));
      ok('320x568 round ' + round + ': the cue is still on after the swipe (chevron ' + cueBefore + ', strip ' + overBefore + ')', cueKept, detail.join(' | '));
      ok('320x568 round ' + round + ': the port is still ' + portBefore + 'px after the swipe', portKept, detail.join(' | '));
      ok('320x568 round ' + round + ': the row actually scrolled (room ' + after.room + 'px) and had a cue to lose',
        after.room > 1 && (cueBefore || overBefore), JSON.stringify({room: after.room, cue: cueBefore, over: overBefore}));
      // back to the tier chips for the next round
      await J(`(()=>{const o=document.querySelector('#roadhost .fq-road-opt'); if(o) o.click(); return 1})()`); await sl(700);
      await J("MF.go('road');0"); await sl(700);
    }
  } finally {
    if (b) await b.close();
    srv.close();
  }
  console.log(fails ? 'SCROLL CUE FAILED ' + fails : 'SCROLL CUE ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t620 crashed: ' + ((e && e.message) || e)); process.exit(1); });
