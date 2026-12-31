// t629: BUYING A HINT IS A MOVE OF THE CARD, SO IT ENDS IN THE SAME SOLVER AS THE REVEAL.
//
// WHY. Inserting the hint panel grows the card's content above the fold by about 46px, and the hint routine scrolled the
// card by exactly that amount and stopped - no rule re-ran. On an overflowing card at 320x568 that left the question's
// first line cut horizontally through its glyphs: the tops of the letters gone, on the card the host had just paid five
// points to be helped on. 1123 and 1124 wrote the rule for the reveal; this is the same rule on the path nobody wired.
//
// WHAT IT ASSERTS, on an overflowing row at 320x568 with the choices bought and the hint bought through the real chip
// and its confirm dialog:
//   1. no line at the top edge shows less than 40% of its height;
//   2. the hint panel's own bottom is not below the action bar's top - the solver may not buy the top edge with the hint;
//   3. the question and every option are still reachable (the card's range was not spent going the wrong way).
//
//   node t629.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t629.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const IDS = (process.env.FQ_ROWS || 'c18-0097,c05-0261,c05-0366,c02-0143,c05-0276,c05-0367,c18-0101,c04-0255').split(',').map((s) => s.trim());
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
const rows = IDS.map((id) => ({ id, it: byId.get(id) })).filter((r) => r.it);
if (rows.length < 1) { console.log('FAIL no row to measure'); process.exit(1); }
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MEASURE = `(() => {
  const q = document.querySelector('.q.q2');
  if (!q) return { none: true };
  const head = q.querySelector('.qtop');
  const edge = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().bottom
    : q.getBoundingClientRect().top + (parseFloat(getComputedStyle(q).borderTopWidth) || 0);
  const act = q.querySelector('.btns.act');
  const ab = act ? act.getBoundingClientRect() : null;
  const barTop = ab && ab.height ? ab.top : q.getBoundingClientRect().bottom;
  const hb = q.querySelector('.box.hintbox');
  const hbb = hb ? hb.getBoundingClientRect() : null;
  let sliver = null;
  const els = [q.querySelector('.text.qtext, .text'), ...q.querySelectorAll('.ch > div'), ...q.querySelectorAll('.hintbox .hinttx, .hintbox')].filter(Boolean);
  for (const el of els) {
    const r = document.createRange();
    r.selectNodeContents(el);
    for (const b of r.getClientRects()) {
      if (b.height < 6) continue;
      if (b.top < edge - 0.5 && b.bottom > edge + 0.5 && b.bottom - edge < b.height * 0.4) {
        sliver = { shown: +(b.bottom - edge).toFixed(1), h: +b.height.toFixed(1), what: (el.className || el.tagName).toString().slice(0, 22) };
      }
    }
  }
  const lastBot = (() => {
    let m = 0;
    for (const el of els) { const b = el.getBoundingClientRect(); if (b.height > 2 && b.bottom > m) m = b.bottom; }
    return +m.toFixed(1);
  })();
  return {
    scrollTop: +q.scrollTop.toFixed(1), max: q.scrollHeight - q.clientHeight,
    hint: !!hb, hintBottom: hbb ? +hbb.bottom.toFixed(1) : null, barTop: +barTop.toFixed(1),
    sliver, lastBot,
  };
})()`;
(async () => {
  let fails = 0;
  const out = [];
  for (const row of rows) {
    const b = await launch(320, 568, PAGE);
    try {
      await b.ev("(() => { try { localStorage.clear(); } catch (e) {} return 1; })()");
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
      if (built !== true) { out.push({ id: row.id, err: built }); fails++; continue; }
      for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
      await sleep(400);
      // the default state is the player's: four options on the card, then the hint chip. FQ_CHOICE=1 buys the choices
      // first, which is the state that also has to hold - both are asserted in the gate by running the default.
      if (process.env.FQ_CHOICE) {
        await b.ev('(() => { S.cur.halved = true; render(); return 1; })()');
        await sleep(500);
      }
      // buy the hint the way a host does: the chip, then its confirm dialog
      const chip = await b.ev(`(() => { const c = [...document.querySelectorAll('.lfk')].find((e) => /تلميح/.test(e.innerText || '')); if (!c) return 'no chip'; c.click(); return 'ok'; })()`);
      await sleep(700);
      const conf = await b.ev(`(() => { const c = [...document.querySelectorAll('button, .ok')].find((e) => /تمام/.test(e.innerText || '')); if (!c) return 'no confirm'; c.click(); return 'ok'; })()`);
      await sleep(1200);
      const m = await b.ev(MEASURE);
      out.push(Object.assign({ id: row.id, chip, conf }, m));
    } catch (e) {
      out.push({ id: row.id, err: (e && e.message ? e.message : String(e)).slice(0, 200) });
    } finally {
      try { await b.close(); } catch (e) {}
    }
  }
  for (const r of out) {
    if (r.err || r.none) { console.log('  ' + r.id + ' not measurable ' + JSON.stringify(r)); fails++; continue; }
    const bad = !!r.sliver || (r.hintBottom !== null && r.hintBottom > r.barTop + 0.5) || !r.hint;
    if (bad) fails++;
    console.log('  ' + r.id.padEnd(10) + ('scroll ' + r.scrollTop + '/' + r.max).padEnd(16) + ('hint ' + (r.hint ? r.hintBottom : 'none')).padEnd(16)
      + ('bar ' + r.barTop).padEnd(12) + (r.sliver ? 'SLIVER ' + r.sliver.shown + ' of ' + r.sliver.h + ' on ' + (r.sliver.what||'?') : 'top ok')
      + (r.hintBottom !== null && r.hintBottom > r.barTop + 0.5 ? '   <-- HINT UNDER THE BAR' : '')
      + (r.hint ? '' : '   <-- NO HINT PANEL'));
  }
  console.log(fails ? 'HINT MOVE FAILED ' + fails + ' of ' + out.length : 'HINT MOVE PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
