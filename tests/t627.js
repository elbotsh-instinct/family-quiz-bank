// t627: THE REVEALED ANSWER ROW MUST BE READABLE, AND THE TOP EDGE MUST NOT SHOW A SLIVER.
//
// WHY. 1122's ansReveal() scrolled the card until the answer row cleared the action bar, then snapped the scroll to a
// line boundary at the top edge and never re-checked the bottom. On c05-0276 at 320x568 the arithmetic scroll put the
// row at 413.6..458.6, clear of the bar at 518; the snap pulled the card back 37 px and dropped the last 20.8 px of the
// row under the bar, so the final line of the explanation could not be read - and it still left a line cut at the top.
// Neither promise was kept. A cut edge reads as scrolling; a row under the bar reads as nothing having arrived.
//
// WHAT IT ASSERTS, on the rows the auditor used, at 320x568 and 1280x800, with the choices bought and the answer shown:
//   1. the whole answer row is above the action bar (its bottom is not below the bar's top);
//   2. no line at the top edge is a sliver - a line straddling that edge must show at least 40% of its height.
// WHY 40% AND NOT "NO LINE CUT": the card's line bands overlap. On c05-0276 the question's bands are 220.6..257.6,
// 252.6..289.6, 284.6..321.6 - 37 px bands on a 32 px line box, so consecutive bands share 5 px and the block is
// continuous. Scanning every scroll position from 0 to the card's 84 px maximum, the top edge is inside some band at
// every one of them, so "no line cut" is not available on that card at any scroll. A sliver is what looks broken, and
// it is what this test can hold.
//
//   node t627.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t627.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const SIZES = (process.env.FQ_SIZES || '320x568,1280x800').split(',').map((s) => s.trim().split('x').map(Number));
const IDS = (process.env.FQ_ROWS || 'c05-0276,c09-0204,c05-0013,c01-0238').split(',').map((s) => s.trim());
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
const rows = IDS.map((id) => ({ id, it: byId.get(id) })).filter((r) => r.it);
if (rows.length < 4) { console.log('FAIL need four rows to sweep, got ' + rows.length); process.exit(1); }
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MEASURE = `(() => {
  const q = document.querySelector('.q.q2');
  if (!q) return { none: true };
  const sh = q.querySelector('.box.answer.rev, .box.answer');
  const act = q.querySelector('.btns.act');
  const head = q.querySelector('.qtop');
  if (!sh) return { missing: 'sheet' };
  const sb = sh.getBoundingClientRect();
  const ab = act ? act.getBoundingClientRect() : null;
  const barTop = ab && ab.height ? ab.top : q.getBoundingClientRect().bottom;
  const edge = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().bottom
    : q.getBoundingClientRect().top + (parseFloat(getComputedStyle(q).borderTopWidth) || 0);
  let sliver = null;
  const els = [q.querySelector('.text.qtext, .text'), ...q.querySelectorAll('.ch > div')].filter(Boolean);
  for (const el of els) {
    const r = document.createRange();
    r.selectNodeContents(el);
    for (const b of r.getClientRects()) {
      if (b.height < 6) continue;
      if (b.top < edge - 0.5 && b.bottom > edge + 0.5) {
        const shown = b.bottom - edge;
        if (shown < b.height * 0.4) sliver = { shown: +shown.toFixed(1), h: +b.height.toFixed(1) };
      }
    }
  }
  return {
    scrollTop: +q.scrollTop.toFixed(1), max: q.scrollHeight - q.clientHeight,
    sheet: { top: +sb.top.toFixed(1), bot: +sb.bottom.toFixed(1) }, barTop: +barTop.toFixed(1),
    clear: +(barTop - sb.bottom).toFixed(1), sliver,
  };
})()`;
(async () => {
  const out = [];
  for (const [W, H] of SIZES) {
    for (const row of rows) {
      const size = W + 'x' + H;
      let b;
      try {
        b = await launch(W, H, PAGE);
      } catch (e) {
        out.push({ size, id: row.id, err: 'launch: ' + (e && e.message ? e.message : e) });
        continue;
      }
      try {
        const built = await b.ev(`(() => {
          try {
            window.__skipCount = 1; window.__beat = 1;
            S.names = ['فريق النجوم', 'الصقور'];
            sample(); start();
            S.bank[0][4][2] = Object.assign({}, ${JSON.stringify(row.it)}, { alt: null });
            S.used[0][4][2] = false; S.turn = 0;
            pick(4, 2);
            return true;
          } catch (e) { return String(e.message); }
        })()`);
        if (built !== true) { out.push({ size, id: row.id, err: built }); continue; }
        for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
        await sleep(400);
        await b.ev('(() => { S.cur.halved = true; render(); return 1; })()');
        await sleep(500);
        await b.ev('(() => { S.cur.ans = true; S.cur.rev = 1; render(); return 1; })()');
        await sleep(700);
        const called = await b.ev('(() => { if (typeof ansReveal !== "function") return "missing"; ansReveal(); return "called"; })()');
        await sleep(700);
        out.push(Object.assign({ size, id: row.id, called }, await b.ev(MEASURE)));
      } catch (e) {
        out.push({ size, id: row.id, err: (e && e.message ? e.message : String(e)).slice(0, 300) });
      } finally {
        try { await b.close(); } catch (e) {}
      }
    }
  }
  let bad = 0;
  for (const r of out) {
    if (r.err || r.none || r.missing) { console.log('  ' + r.size + ' ' + r.id + ' not measurable ' + JSON.stringify(r)); bad++; continue; }
    const under = r.clear < -0.5;
    const slit = !!r.sliver;
    if (under || slit || r.called !== 'called') bad++;
    console.log('  ' + r.size.padEnd(9) + r.id.padEnd(10) + ('scroll ' + r.scrollTop + '/' + r.max).padEnd(18)
      + ('row ' + r.sheet.top + '..' + r.sheet.bot).padEnd(24) + ('bar ' + r.barTop).padEnd(12)
      + ('clear ' + r.clear).padEnd(12) + (r.sliver ? 'SLIVER ' + r.sliver.shown + ' of ' + r.sliver.h : 'top ok')
      + (under ? '   <-- ROW UNDER THE BAR' : ''));
  }
  console.log(bad ? 'REVEAL ROW FAILED ' + bad + ' of ' + out.length : 'REVEAL ROW PASSED');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
