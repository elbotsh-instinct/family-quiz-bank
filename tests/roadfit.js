// roadfit: the road mini-game's answer options - their drawn box, their hit area and the room below them.
//   node tests/roadfit.js <index.html>
const http = require('http');
const fs = require('fs');
const path = require('path');
const {launch} = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2] || 'dist/index.html');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);

const MEASURE = `(()=>{
  const opts=[...document.querySelectorAll('.fq-road-opt')];
  const game=document.querySelector('.fq-road');
  const out={count:opts.length,opts:[],game:null,win:{w:innerWidth,h:innerHeight},btns:[]};
  out.btns=[...document.querySelectorAll('#roadhost button,.fq-road button')].map(b=>{const r=b.getBoundingClientRect();return {t:(b.textContent||'').trim().slice(0,12),y:+r.top.toFixed(1),h:+r.height.toFixed(1),w:+r.width.toFixed(1),bot:+r.bottom.toFixed(1)}});
  if(game){const r=game.getBoundingClientRect();out.game={top:+r.top.toFixed(1),bot:+r.bottom.toFixed(1),h:+r.height.toFixed(1),pad:getComputedStyle(game).padding,box:getComputedStyle(game).boxSizing}}
  for(const o of opts){
    const r=o.getBoundingClientRect();
    const cs=getComputedStyle(o);
    // the hit area: does a point 4 px above and 4 px below the drawn box still land on this option?
    const cx=r.left+r.width/2;
    const up=document.elementFromPoint(cx,Math.max(0,r.top-4));
    const dn=document.elementFromPoint(cx,Math.min(innerHeight-1,r.bottom+4));
    out.opts.push({x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),
      bot:+r.bottom.toFixed(1),pad:cs.padding,minH:cs.minHeight,font:cs.fontSize,
      hitUp:!!up&&(up===o||o.contains(up)),hitDn:!!dn&&(dn===o||o.contains(dn))});
  }
  const last=out.opts[out.opts.length-1];
  out.bottomGap=last?+(innerHeight-last.bot).toFixed(1):null;
  return JSON.stringify(out);
})()`;

const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = path.join(dir, w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    const ct = /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript' : 'text/html';
    s.writeHead(200, {'content-type': ct + '; charset=utf-8'});
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404).end('no');
});

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  for (const [W, H] of [[320, 568], [360, 640]]) {
    const b = await launch(W, H, url, false);
    const J = b.ev;
    await sl(1400);
    await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
    await sl(2000);
    // The mini-game sheet is a state machine: M.g names the open game and mRender draws it, which is the same route
    // the grid's own card takes (13-mini-games.js calls mRoadMount when M.g is 'road').
    const opened = await J("(()=>{try{miniOpen()}catch(e){}M.g='road';mRender();return 'M.g=road'})()");
    await sl(1200);
    // the first screen is the difficulty picker; the answer options come after it
    await J("(()=>{const b=[...document.querySelectorAll('#roadhost button,.fq-road button')].find(x=>/سهل/.test(x.textContent||''));if(b)b.click();return 0})()");
    // The question is drawn at random, so its length changes the card's height between runs and two runs cannot be
    // compared. The stem is pinned to the same text before every measurement.
    await J("(()=>{const q=document.querySelector('.fq-road-q');if(q)q.textContent='سؤال تجريبي ثابت لقياس ارتفاع الكارت والأربع اختيارات تحته';return 0})()");
    await sl(400);
    let m = await J(MEASURE);
    let d = JSON.parse(m);
    if (!d.count) {
      // the game may need a start tap
      await J("(()=>{const b=[...document.querySelectorAll('button')].find(x=>/ابدأ|يلا|ابدأ اللعب/.test(x.textContent||''));if(b)b.click();return 0})()");
      await sl(1200);
      d = JSON.parse(await J(MEASURE));
    }
    console.log('--- ' + W + 'x' + H + ' (' + opened + ') ---');
    console.log('game box ' + JSON.stringify(d.game) + ', window ' + JSON.stringify(d.win));
    for (const o of d.opts) console.log('opt ' + JSON.stringify(o));
    console.log('bottom gap from the last option to the window edge: ' + d.bottomGap + ' px');
    console.log('buttons: ' + JSON.stringify(d.btns));
    await b.close();
  }
  srv.close();
  process.exit(0);
})().catch((e) => { console.log('FAIL roadfit crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
