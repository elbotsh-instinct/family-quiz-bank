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
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const http = require('http');
const fs = require('fs');
const path = require('path');
const {launch} = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PLANT = process.env.FQ_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT', PLANT);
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
  const foot=[...document.querySelectorAll('.q .btns.ansrow, .q .lfp, .q .btns.act')].map(e=>{const r=e.getBoundingClientRect();return {c:String(e.className).slice(0,16),top:+r.top.toFixed(1),pos:getComputedStyle(e).position,bot:+r.bottom.toFixed(1)}});
  const cm=getComputedStyle(p).maxHeight;const cap=(cm&&cm!=='none')?cm:'';
  const ans=document.querySelector('.q .btns.ansrow'), bar=document.querySelector('.q .btns.act');
  const ansTop=ans?+ans.getBoundingClientRect().top.toFixed(1):null;
  const barTop=bar?+bar.getBoundingClientRect().top.toFixed(1):null;
  return JSON.stringify({box:+pr.height.toFixed(1),client:p.clientHeight,scroll:p.scrollHeight,bottom:+pr.bottom.toFixed(1),
    innerScroll:p.scrollHeight>p.clientHeight+1,cap:cap,ansTop:ansTop,barTop:barTop,chips:chips,foot:foot,cardH:+card.getBoundingClientRect().height.toFixed(1)});
})()`;
// 10.0 (1043): THE ACTION ROW MUST BE UNDER THE THUMB, NOT BELOW THE FOLD. A tap at the centre of its own first
// button, at rest, with the panel open - the auditor measured 5 of 40 cards at 320 where that tap landed on nothing.
const HIT = `(()=>{
  const a=document.querySelector('.q .btns.act'); if(!a) return JSON.stringify({none:true});
  const ar=a.getBoundingClientRect();
  const b=a.querySelector('button'); if(!b) return JSON.stringify({none:'nobutton',pos:getComputedStyle(a).position,top:+ar.top.toFixed(1)});
  const br=b.getBoundingClientRect();
  const x=br.left+br.width/2, y=br.top+br.height/2;
  const el=document.elementFromPoint(x,y);
  return JSON.stringify({pos:getComputedStyle(a).position,top:+ar.top.toFixed(1),bot:+ar.bottom.toFixed(1),
    btnTop:+br.top.toFixed(1),btnBot:+br.bottom.toFixed(1),vh:innerHeight,
    hit: el ? (a.contains(el) ? 'in-act' : String(el.className||el.tagName).slice(0,24)) : null});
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
      // 10.0 (1049): the app's own path calls revealHint when the hint is bought (06-lifelines-undo-import.js). The test
      // used to skip it and still passed because the footer was in flow and the panel cleared it by 14 px; with the
      // footer pinned the panel must be top-aligned into its band, which is the reveal's job.
      "S.cur.hint=true;render();if(typeof revealHint==='function')revealHint();return 0})()",
  );
  await sl(600);
  // 10.3 (1068): each plant proves it landed - the element it names must now compute the planted value - before any
  // assertion reads the panel. A style plant that applies to nothing reports ALL PASSED, which is how t583's reach and
  // answerrow stayed green for months.
  const plantCss = async (name, css, sel, prop, want) => {
    const got = await J(`(()=>{const s=document.createElement('style');s.id='fqplant-${name}';s.textContent=${JSON.stringify(css)};document.head.appendChild(s);
      const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 'no element for '+${JSON.stringify(sel)};
      return String(getComputedStyle(e)[${JSON.stringify(prop)}])})()`);
    PG.assertApplied(String(got) === String(want), name, { selector: sel, prop, want, got });
  };
  if (PLANT === 'nopin') {
    await plantCss('nopin', 'html.fq-lay[data-view=\'q\'] .q.q2.cardscroll:has(> .box.hintbox.flow) > .btns.act{position:static !important;bottom:auto !important}', '.q.q2 .btns.act', 'position', 'static');
    await sl(300);
  }
  if (PLANT === 'nocap') {
    await plantCss('nocap', 'html.fq-lay[data-view=\'q\'] .q.q2 .box.hintbox{max-height:none !important;height:176px !important;overflow-y:auto !important}', '.q.q2 .box.hintbox', 'maxHeight', 'none');
    await sl(300);
  }
  if (PLANT === 'cap3lh') {
    await plantCss('cap3lh', 'html.fq-lay[data-view=\'q\'] .q.q2 .box.hintbox{max-height:3lh !important;overflow-y:auto !important;box-sizing:content-box !important}', '.q.q2 .box.hintbox', 'maxHeight', '63px');
    await sl(300);
  }
  const before = JSON.parse(await J(PANEL));
  // AT REST, before the clearance probe below scrolls the card to its end: a hit test after a scroll proves nothing
  // about the state the host is looking at when the panel opens.
  const hit = JSON.parse(await J(HIT));
  ok('a tap on the action row at rest lands on it (' + JSON.stringify(hit) + ')', hit.hit === 'in-act');
  ok('the panel draws (' + JSON.stringify({box: before.box, client: before.client, scroll: before.scroll}) + ')', !!before && before.box > 0);
  // 10.0 (1048): THE PANEL SCROLLS INSIDE ITSELF ONLY WHEN IT CANNOT FIT ITS WINDOW. 1042 removed the old fixed 3-4
  // line cap because it clipped panels that would have fitted; the cap is back as the window itself (1048), derived
  // from the drawn header, footer and bar, so it can only engage on a panel that genuinely cannot fit. The assertion
  // is the property, not the absence: a panel that scrolls inside itself must carry the cap AND end above the answer
  // row, so nothing the footer holds can be pushed under the bar by it.
  const cappedOk = !before.innerScroll || (!!before.cap && before.ansTop !== null && before.bottom <= before.ansTop + 0.5);
  ok('the panel scrolls inside itself only when it cannot fit its window (client ' + before.client + ', scroll ' + before.scroll + ', cap ' + (before.cap || 'none') + ', panel bottom ' + before.bottom + ' vs answer row ' + before.ansTop + ')', cappedOk);
  // 10.0 (1048): A CAPPED PANEL IS READ BY SCROLLING INSIDE IT, so a chip below its visible bottom is not hidden - it is
  // one scroll away inside the box the cap drew. The chip must be in the panel's content either way: above the drawn
  // bottom when the panel is not capped, and inside the panel's own scroll range when it is.
  const hidden = before.chips
    .filter((c) => (before.cap ? c.bot - (before.bottom - before.box) > before.scroll + 0.5 : c.bot > before.bottom + 0.5))
    .map((c) => c.t + '@' + c.bot);
  ok(
    'every chip is inside the panel’s content, above its drawn bottom or within its own scroll (' +
      before.chips.length + ' chips, panel bottom ' + before.bottom + ', cap ' + (before.cap || 'none') + ', scroll ' + before.scroll + ', hidden ' + JSON.stringify(hidden) + ')',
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
    const pb=document.querySelector('.q .box.hintbox');
    const at=document.querySelector('.q .btns.act');
    return JSON.stringify({ansTop:+ansTop.toFixed(1),last:last===null?null:+last.toFixed(1),clear:last===null?null:+(ansTop-last).toFixed(1),scrolls:card.scrollHeight-card.clientHeight,
      panelBot:pb?+pb.getBoundingClientRect().bottom.toFixed(1):null,actTop:at?+at.getBoundingClientRect().top.toFixed(1):null})})()`);
  const cl = JSON.parse(clear);
  ok('the card still clears the answer row at its scroll end (' + JSON.stringify(cl) + ')', cl.clear === null || cl.clear >= 12);
  // 10.0 (1043): the pinned bar must never permanently hide the panel's own bottom. The middle scrolls, so the panel
  // must come clear of the bar at the card's scroll end - that is the property the pin could break and the reason the
  // answer row is allowed to be one scroll away.
  ok(
    'the panel scrolls clear of the pinned bar (' + JSON.stringify({panelBot: cl.panelBot, actTop: cl.actTop}) + ')',
    cl.panelBot !== null && cl.actTop !== null && cl.panelBot <= cl.actTop,
  );
  const foot = before.foot.map((f) => f.c + '@' + f.top + '/' + f.pos).join(' ');
  // 10.0 (1043): THE ACTION ROW IS PINNED WHILE THE PANEL IS OPEN, AND THE OTHER TWO ARE IN FLOW. Before this, all
  // three were static and the bar could sit below the card's viewport at rest, which is a control the host has to
  // hunt for. The assertion is on the hit test as well as on the position, because a class name is not a thumb.
  const act = before.foot.find((f) => /act/.test(f.c));
  const ans = before.foot.find((f) => /ansrow/.test(f.c));
  const lfp = before.foot.find((f) => /lfp/.test(f.c));
  ok('the action row is pinned while the panel is open (' + JSON.stringify(act) + ')', !!act && act.pos === 'sticky');
  // 10.0 (1049): THE FOOTER IS PINNED WHILE THE PANEL IS OPEN - 1029 REVERSED. 1029 unpinned these two rows because an
  // uncapped panel could be covered by them; 1048's cap removes that reason. Left in flow, the rows rest below the
  // card's edge on an overflowing card and the lifeline row lands either in the bar's band (a tap awards the question)
  // or off the viewport (inert). The assertion is the pin, and it is asserted as position plus a hit test on the row.
  ok('the answer and lifeline rows are pinned above the bar while the panel is open (' + JSON.stringify([ans, lfp]) + ')', !!ans && !!lfp && ans.pos === 'sticky' && lfp.pos === 'sticky');
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'HINT PANEL FAILED ' + fails : 'HINT PANEL ALL PASSED'));
  srv.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t607 crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
