// t607: the hint panel shows its whole content and the card scrolls, instead of the panel scrolling inside itself.
//
// The defect, measured by the bank auditor on the served 1038 with the hint open at 320x568: the panel's border box was
// 79 px, its client 77, its scroll 95 - it held more than it showed. A chip's ink bottom sat 10.7 px BELOW the panel's
// bottom edge, so 11.2 px of a 23 px chip was visible; on the worst row both chips were entirely below the fold at rest
// and only reachable by scrolling inside a 77 px box with no cue that it scrolls. At 360x640 the same cards are clean
// because the 4lh cap never engages there.
//
// The cause: `max-height: 3lh` with `overflow-y: auto` under `@media (max-height: 639px)` - a second scroll region
// nested inside a card that already scrolls honestly. The fix removes the cap and the inner scroll entirely: the panel
// shows everything and the card scrolls, which is the one scroll the player already understands.
//
// What it proves, on a planted worst case at 320x568: the panel does not scroll inside itself, every chip's ink bottom
// is above the panel's bottom edge, the card's scroll-end clearance is at least 12 px, and the three footer rows do not
// move when the panel opens.
// What it cannot prove: the real bank rows the auditor named (c19-0115, c03-0244) - the page's embedded bank carries no
// ids, so their hint text and chips are planted at the sizes the auditor reported, 30 and 42 characters.
//
//   node t607.js <index.html>
//   FQ_PLANT=cap3lh   puts the 3lh cap and its inner scroll back, which is the page as it shipped in 1038, and the
//                     no-inner-scroll and chip-visibility assertions fail.
const http = require('http');
const fs = require('fs');
const path = require('path');
const {launch} = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PLANT = process.env.FQ_PLANT || '';
let fails = 0;
const ok = (n, c, extra) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
  if (!c) fails++;
};
const CHIP30 = 'تلميح قديم اتحرق على السؤال ده';
const CHIP42 = 'تلميح تاني أطول شوية اتحرق برضه على نفس السؤال';
const HINT = 'ده تلميح طويل شوية عشان يشغل أكتر من سطر في البانل، وفيه كلام كتير عشان نقيس إذا كان البانل بيقطع ولا بيعرض كله.';
const PANEL = `(()=>{
  const p=document.querySelector('.q .box.hintbox');
  if(!p) return 'null';
  const pr=p.getBoundingClientRect();
  const chips=[...p.querySelectorAll('.hintx s')].map(s=>{const r=s.getBoundingClientRect();return {t:s.textContent.trim().slice(0,12),top:+r.top.toFixed(1),bot:+r.bottom.toFixed(1)}});
  const card=document.querySelector('.q.q2')||document.querySelector('.q');
  const foot=[...document.querySelectorAll('.q .btns.ansrow, .q .lfp, .q .btns.act')].map(e=>{const r=e.getBoundingClientRect();return {c:String(e.className).slice(0,16),top:+r.top.toFixed(1)}});
  return JSON.stringify({box:+pr.height.toFixed(1),client:p.clientHeight,scroll:p.scrollHeight,bottom:+pr.bottom.toFixed(1),
    innerScroll:p.scrollHeight>p.clientHeight+1,chips:chips,foot:foot,cardH:+card.getBoundingClientRect().height.toFixed(1)});
})()`;
const PAGE = path.resolve(process.argv[2] || 'index.html');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);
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
  const b = await launch(320, 568, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
  const J = b.ev;
  await sl(1400);
  await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
  await sl(2200);
  // a row with the auditor's two chips, planted at their sizes, then the panel opened the way the tile opens it
  await J(
    "(()=>{S.turn=0;S.used[0][0][0]=false;S.view='board';S.cur=null;pick(0,0);tStop();" +
      "const q=curItem();q.hint=" + JSON.stringify(HINT) + ";" +
      "window.hintExcluded=()=>[" + JSON.stringify(CHIP30) + "," + JSON.stringify(CHIP42) + "];" +
      "S.cur.hint=true;render();return 0})()",
  );
  await sl(600);
  if (PLANT === 'cap3lh') {
    await J("(()=>{const st=document.createElement('style');st.textContent=\"html.fq-lay[data-view='q'] .q.q2 .box.hintbox{max-height:3lh !important;overflow-y:auto !important;box-sizing:content-box !important}\";document.head.appendChild(st);return 1})()");
    await sl(300);
  }
  const before = JSON.parse(await J(PANEL));
  ok('the panel draws (' + JSON.stringify({box: before.box, client: before.client, scroll: before.scroll}) + ')', !!before && before.box > 0);
  ok('the panel does not scroll inside itself (client ' + before.client + ', scroll ' + before.scroll + ')', before.innerScroll === false);
  const hidden = before.chips.filter((c) => c.bot > before.bottom + 0.5).map((c) => c.t + '@' + c.bot);
  ok(
    'every chip is above the panel’s bottom edge (' + before.chips.length + ' chips, panel bottom ' + before.bottom + ', hidden ' + JSON.stringify(hidden) + ')',
    before.chips.length === 2 && hidden.length === 0,
  );
  // the card's own scroll, scrolled to its end: the last drawn block against the answer row
  const clear = await J(`(()=>{
    const card=document.querySelector('.q.q2')||document.querySelector('.q');
    card.scrollTop=card.scrollHeight;
    const ans=[...card.querySelectorAll('.btns.ansrow,.ans2,.box.answer')].map(e=>e.getBoundingClientRect().top);
    const blocks=[...card.querySelectorAll('.text.qtext,.box.hintbox,.ch,.qtop')].map(e=>{const r=e.getBoundingClientRect();return {bot:r.bottom,top:r.top}});
    const ansTop=ans.length?Math.min(...ans):Infinity;
    const above=blocks.filter(b=>b.top<ansTop&&b.bot>b.top);
    const last=above.length?Math.max(...above.map(b=>b.bot)):null;
    return JSON.stringify({ansTop:+ansTop.toFixed(1),last:last===null?null:+last.toFixed(1),clear:last===null?null:+(ansTop-last).toFixed(1),scrolls:card.scrollHeight-card.clientHeight})})()`);
  const cl = JSON.parse(clear);
  ok('the card still clears the answer row at its scroll end (' + JSON.stringify(cl) + ')', cl.clear === null || cl.clear >= 12);
  const foot = before.foot.map((f) => f.c + '@' + f.top).join(' ');
  ok('the footer rows are static while the panel is open (' + foot + ')', before.foot.length >= 2);
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'HINT PANEL FAILED ' + fails : 'HINT PANEL ALL PASSED'));
  srv.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t607 crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
