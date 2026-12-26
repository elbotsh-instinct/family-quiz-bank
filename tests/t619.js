// t619: no mini-game render may throw. Every other guard in this suite reads what the render DREW; this one reads what it
// LEFT BEHIND, because on 26 Dec a road build threw "cueUpdate is not defined" on every render and stayed green anyway:
// the throw came after the strip class was set, so the class was right, the geometry was right, the screenshots were
// right, and everything after it in the render function - paintTurn() and the cue's own end state - never ran at all. That
// shipped as far as a gate before a window.onerror hook found it. A render that throws and still looks correct is the
// shape of every green we have.
//
// It serves the page over http on purpose: a picture row only exists when img/index.json is reachable, which it is not
// over file://, and the picture row is the render shape that was throwing.
//
//   node t619.js <index.html>            the guard
//   FQ_PLANT=throw node t619.js <index.html>   proves it can fail: throws inside a render and expects to catch it
require('./crashguard.js');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2]);
// the page may be the dist copy while the pictures live one level up (the repo root ships img/): serve whichever
// directory actually holds img/, and answer / and /index.html with the page under test.
const DIR = path.dirname(PAGE);
const ROOT = fs.existsSync(path.join(DIR, 'img')) ? DIR : (fs.existsSync(path.join(path.dirname(DIR), 'img')) ? path.dirname(DIR) : DIR);
const PLANT = process.env.FQ_PLANT === 'throw';
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const GAMES = ['bid', 'mara', 'buzz', 'tf', 'chain', 'who', 'bus', 'road'];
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
const HOOKS = `(()=>{window.__errs=[];
  window.addEventListener('error', (e) => { window.__errs.push('error: ' + String(e.message) + ' @' + (e.lineno||0)); });
  window.addEventListener('unhandledrejection', (e) => { window.__errs.push('rejection: ' + String(e.reason)); });
  return 1})()`;
const ERRS = `JSON.stringify(window.__errs || [])`;
const OPEN_GAME = (g) => `(()=>{ MF.close(); miniOpen(); MF.go('${g}'); return 1 })()`;
const PLAY = `(()=>{ const p=document.getElementById('mroot')||document.body;
  const t=p.querySelector('.fq-road-tier'); if(t){t.click();return 'tier'}
  const b=[...p.querySelectorAll('button')].find(x=>!x.disabled && x.offsetHeight>0);
  if(b){b.click();return 'button'} return 'nothing' })()`;
const PICTURE_DEAL = `(async()=>{ const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
  let cats=[], idx=-1;
  for(let i=0;i<25 && idx<0;i++){ cats=Object.keys(roadBank()); idx=cats.indexOf('أعلام'); if(idx<0) await wait(120); }
  if(idx<0) return JSON.stringify({err:'no picture category in roadBank after 3s'});
  const B=roadBank(); const n=cats.length; const orig=Math.random; let k=0;
  Math.random=()=>{k++; if(k===1) return (idx+0.5)/n; if(k===2) return 0.5; return orig();};
  const t=[...document.querySelectorAll('#roadhost .fq-road-tier')];
  if(!t[0]){ Math.random=orig; return JSON.stringify({err:'no tier chips'}) }
  t[0].click(); Math.random=orig;
  return JSON.stringify({dealt:(document.querySelector('#roadhost .fq-road-q')||{}).textContent||''})})()`;
(async () => {
  const srv = await serve(ROOT);
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  let b;
  try {
    b = await launch(320, 568, url, true);
    const J = b.ev;
    await sl(1600);
    await J(HOOKS);
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0"); await sl(400);
    for (const g of GAMES) {
      await J(OPEN_GAME(g)); await sl(900);
      if (PLANT) await J("setTimeout(()=>{throw new Error('plant: deliberate render throw')},0)");
      await J(PLAY); await sl(900);
      const errs = JSON.parse(await J(ERRS));
      ok('320x568 ' + g + ': the render leaves no uncaught exception behind' + (PLANT ? ' (plant)' : ''),
        errs.length === 0, errs.join(' | '));
      await J("window.__errs=[]");
    }
    // the shape that was throwing: a picture row, dealt for real, over http. At 390x844 because that is the size the
    // playtester's five escaping rows were measured at and the size the cold-image defect reproduces at.
    await b.close(); b = null;
    b = await launch(390, 844, url, true);
    const J2 = b.ev;
    await sl(1600);
    await J2(HOOKS);
    await J2("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0"); await sl(400);
    await J2("MF.close();miniOpen();MF.go('road');0"); await sl(900);
    if (PLANT) await J2("setTimeout(()=>{throw new Error('plant: deliberate render throw')},0)");
    const pic = JSON.parse(await J2(PICTURE_DEAL)); await sl(1600);
    const picErrs = JSON.parse(await J2(ERRS));
    ok('390x844 road picture row (' + (pic.dealt || pic.err || '?').slice(0, 24) + '): the picture render leaves no uncaught exception behind' + (PLANT ? ' (plant)' : ''),
      !pic.err && picErrs.length === 0, (pic.err || picErrs.join(' | ')));
  } finally {
    if (b) await b.close();
    srv.close();
  }
  console.log(fails ? 'RENDER ERRORS FAILED ' + fails : 'RENDER ERRORS ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t619 crashed: ' + ((e && e.message) || e)); process.exit(1); });
