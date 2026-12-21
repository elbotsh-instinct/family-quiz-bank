// cardfit: the card's ceiling behaviour and the three-line stem with the hint panel open, measured on the card a
// player gets. Prints, for a named row at a given size: the card's height, its scroll container's content height and
// scroll range, and - scrolled to the end - the bottom of the last drawn block against the top of the answer row.
//
//   node tests/cardfit.js <index.html> <rowId> [hint]
const http = require('http');
const fs = require('fs');
const path = require('path');
const {launch} = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2] || 'dist/index.html');
const ROW = process.argv[3] || 'c09-0200';
const HINT = process.argv.includes('hint');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);

const REPORT = `(()=>{
  const card=document.querySelector('.q.q2')||document.querySelector('.q');
  if(!card) return JSON.stringify({err:'no card'});
  // The scroll box is whichever element inside the card actually scrolls the most; the card itself is one candidate.
  const cands=[card,...card.querySelectorAll('*')];
  let box=card,best=card.scrollHeight-card.clientHeight;
  for(const e of cands){const g=e.scrollHeight-e.clientHeight;if(g>best+2){best=g;box=e}}
  box.scrollTop=box.scrollHeight;
  const kids=[...box.children].map(e=>{const r=e.getBoundingClientRect();return {cls:String(e.className).slice(0,28),top:+r.top.toFixed(1),bot:+r.bottom.toFixed(1),hasAns:!!e.querySelector('.ans2,.ansrow,.box.answer')||/ans2|ansrow/.test(String(e.className))}});
  const ans=[...card.querySelectorAll('.ansrow,.box.answer,.ans2')].map(e=>{const r=e.getBoundingClientRect();return {cls:String(e.className).slice(0,24),top:+r.top.toFixed(1),bot:+r.bottom.toFixed(1)}});
  const cr=card.getBoundingClientRect();
  return JSON.stringify({
    cardH:+cr.height.toFixed(1),
    scroll:{cls:String(box.className).slice(0,24),client:box.clientHeight,content:box.scrollHeight,max:+(box.scrollHeight-box.clientHeight).toFixed(1)},
    kids:kids,
    ans:ans,
    lh:getComputedStyle(card.querySelector('.text.qtext')||card).lineHeight
  });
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
    await sl(2200);
    // By id when one is given, otherwise the longest stem in the bank (ROW='longest') or the first row of at least N
    // characters (ROW='>=140'), which is how the ceiling case is chosen when ids in the embedded bank are not the
    // served bank's ids.
    const sel = ROW === 'plant' || ROW === 'plant3'
      ? "(()=>{S.turn=0;S.used[0][0][0]=false;S.view='board';S.cur=null;pick(0,0);tStop();return JSON.stringify({c:0,d:0})})()"
      : ROW === 'longest' || ROW.startsWith('>=')
      ? `(()=>{let best=null;for(let c=0;c<21;c++)for(let d=0;d<7;d++){const r=S.bank[0][c]&&S.bank[0][c][d];if(!r||!String(r.q||'').trim())continue;${ROW === 'longest' ? "if(!best||String(r.q).length>String(best.r.q).length)best={c:c,d:d,r:r}" : `if(String(r.q).length>=${parseInt(ROW.slice(2), 10)}&&!best)best={c:c,d:d,r:r}`}}if(!best)return 'null';S.turn=0;S.used[0][best.c][best.d]=false;S.view='board';S.cur=null;pick(best.c,best.d);tStop();return JSON.stringify({c:best.c,d:best.d,len:String(best.r.q).length})})()`
      : `(()=>{for(let c=0;c<21;c++)for(let d=0;d<7;d++){const r=S.bank[0][c]&&S.bank[0][c][d];if(r&&r.id===${JSON.stringify(ROW)}){S.turn=0;S.used[0][c][d]=false;S.view='board';S.cur=null;pick(c,d);tStop();return JSON.stringify({c:c,d:d,lines:null})}}return 'null'})()`;
    const maxlen = await J("(()=>{let m=0,id='';for(let c=0;c<21;c++)for(let d=0;d<7;d++){const r=S.bank[0][c]&&S.bank[0][c][d];if(r&&String(r.q||'').length>m){m=String(r.q).length;id=r.id||'?'}}return JSON.stringify({m:m,id:id})})()");
    console.log('longest stem in the page bank at ' + W + ': ' + maxlen);
    const found = await J(sel);
    await sl(900);
    if (found === 'null') { console.log('row ' + ROW + ' not found at ' + W); await b.close(); continue; }
    if (ROW === 'plant' || ROW === 'plant3') {
      const bank = JSON.parse(fs.readFileSync(path.join(dir, 'bank.json'), 'utf8'));
      let best = '';
      if (ROW === 'plant3') {
        // a stem that wraps to three lines at 320: about 95 characters, closest available
        let d0 = 1e9;
        for (const c of bank.cats) for (const k of ['easy', 'medium', 'hard']) for (const r of c[k] || []) {
          const q = String(r.q || '');
          if (!q.trim()) continue;
          const dd = Math.abs(q.length - 95);
          if (dd < d0) { d0 = dd; best = q; }
        }
      } else {
        for (const c of bank.cats) for (const k of ['easy', 'medium', 'hard']) for (const r of c[k] || []) if (String(r.q || '').length > best.length) best = String(r.q);
      }
      console.log('planting the served bank\'s longest stem, ' + best.length + ' characters');
      await J("(()=>{const it=curItem();it.q=" + JSON.stringify(best) + ";render();return 0})()");
      await sl(700);
    }
    if (process.argv.includes('choices')) {
      await J("(()=>{try{useCh()}catch(e){}return 0})()");
      await sl(800);
    }
    if (HINT) {
      await J("(()=>{const t=[...document.querySelectorAll('.lfp .lfk')].find(x=>/تلميح/.test(x.textContent));if(t)t.click();return 0})()");
      await sl(900);
    }
    const r = await J(REPORT);
    const d = JSON.parse(r);
    const ans = d.ans.length ? d.ans[d.ans.length - 1] : null;
    // the last drawn block is the last block of the scroll content BEFORE the answer row, not the answer row itself
    const ai = d.kids.findIndex((k) => k.hasAns || /ansrow|box answer|ans2/.test(k.cls));
    // the last drawn block is the lowest block that is still above the answer row at the scroll end; zero-size boxes
    // (spacers, counters that draw nothing) are not blocks
    const ansTop = ans ? ans.top : Infinity;
    const drawn = d.kids.filter((k) => k.bot > k.top && k.top < ansTop);
    const last = drawn.length ? drawn.reduce((a, b) => (b.bot > a.bot ? b : a)) : null;
    console.log('--- ' + W + 'x' + H + ' row ' + ROW + (HINT ? ' with the hint panel' : '') + ' ---');
    console.log('card ' + d.cardH + ', line-height ' + d.lh + ', scroll ' + JSON.stringify(d.scroll));
    console.log('answer row ' + JSON.stringify(ans));
    console.log('last drawn block ' + JSON.stringify(last));
    if (ans && last) console.log('clearance at the scroll end: ' + (ans.top - last.bot).toFixed(1) + ' px');
    console.log('blocks: ' + JSON.stringify(d.kids.map((k) => k.cls + '@' + k.top + '-' + k.bot)));
    await b.close();
  }
  srv.close();
  process.exit(0);
})().catch((e) => { console.log('FAIL cardfit crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
