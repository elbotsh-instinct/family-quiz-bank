// t633: WHEN THE CARD CANNOT HOLD THE HINT, THE HINT LEAVES THE FLOW - AND THE CHIPS DO NOT MOVE.
//
// WHY. 10.1 (1067) made the panel a row of the card's flow and nothing else, which is right while the band can hold it:
// a row that cannot overlap anything cannot be placed wrongly. What a flow row cannot do is keep both promises on a
// short card with a long hint - the question stays where it is and the panel's tail goes under the pinned footer.
// Measured on 1128 at 320x568 with a 193-character hint: panel 314.6-588.6 against an action bar top of 518, so 70.6 px
// of the panel sat below the bar's top edge, and at 320x480 the panel ran 316.6-660.4 against a bar at 430-474 - the
// frame shows only the panel's top edge as a sliver under the question. The one thing that must never lose is the chip:
// a lifeline the player cannot tap is a dead control.
// 1129 therefore lets the panel change kind. When it does not fit the band between the header and the answer row it
// leaves the flow (position:absolute against the card, which is position:relative) and scrolls inside itself; when it
// fits, nothing about it changes.
//
// THIS TEST PLANTS THE LENGTH, AND SAYS SO - BUT THE OVERLAY IS NOT ONLY A PLANTED STATE. Measured on the v642 bank with
// the hint bought through the real chip: at 320x480 the 60-character hint on c15-0021 engages the overlay and covers the
// question completely (panel 193.4-336.4 over an ink box of 207.4-328.6, 24 px of inner scroll), while the same-length
// hints on c19-0076 and c08-0193 stay in the flow with 45 and 77 px of the question left above the panel. At 320x568 all
// three stay in the flow. So a real row at the shortest size really does take the overlay, and the trade it makes - the
// question is covered, the player gets it back by closing the hint with its own chip - is a live one at that size, not a
// future one. The 193-character hint this test plants is still a length the bank does not reach; it is here so the
// overlay's own assertions are exercised at every short size rather than only on the one row that happens to overflow.
//
// WHAT IT ASSERTS, per size, with the hint bought through the real chip and its confirm dialog:
//   short sizes (320x568, 320x480): the panel is out of the flow, its box ends above the answer row's top, its own
//     scroll reaches its last line, all three lifeline chips answer a hit test at their own centre, and the card's own
//     scrollTop is still 0 - the card did not move for it.
//   wide sizes (915x412, 1280x800): the panel is NOT an overlay, because it fits there and the flow rule is the one
//     that applies. That keeps the change scoped to the state it exists for.
//
// THE PLANT. FQ_T633_PLANT=flow injects a stylesheet that puts an overlay back into the flow (position:static, no cap),
// which is exactly the regression this test exists to catch: the panel's bottom then lands under the footer and the
// chip count or the band assertion goes red.
//
//   node t633.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t633.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const IDS = (process.env.FQ_ROWS || 'c08-0078').split(',').map((s) => s.trim());
const SIZES = (process.env.FQ_SIZES || '320x568,320x480,915x412,1280x800').split(',').map((s) => s.split('x').map(Number));
const PLANT = process.env.FQ_T633_PLANT || '';
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
// the planted hint: three real hints from this bank, joined, plus one clause, so it is long but not lorem ipsum
const PARTS = [];
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) {
  const h = String((it && it.hint) || '').trim();
  if (h.length >= 40 && PARTS.length < 3) PARTS.push(h);
}
const LONG = PARTS.join('، ') + '، ومفيش في المثل كلام عن الخطوة الأولى ولا عن المشي ورا الكبار';
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MEASURE = `(() => {
  const q = document.querySelector('.q.q2');
  if (!q) return { none: true };
  const head = q.querySelector('.qtop');
  const edge = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().bottom
    : q.getBoundingClientRect().top + (parseFloat(getComputedStyle(q).borderTopWidth) || 0);
  const hb = q.querySelector('.box.hintbox');
  if (!hb) return { none: true, noHint: true };
  const cs = getComputedStyle(hb);
  const hbb = hb.getBoundingClientRect();
  const ans = q.querySelector('.btns.ansrow');
  const ansTop = ans ? ans.getBoundingClientRect().top : null;
  const chips = [...q.querySelectorAll('.lfp .lfk')].map((c) => {
    const r = c.getBoundingClientRect();
    const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    return !!(hit && (hit === c || c.contains(hit)));
  });
  return {
    pos: cs.position, top: +hbb.top.toFixed(1), bottom: +hbb.bottom.toFixed(1), h: +hbb.height.toFixed(1),
    edge: +edge.toFixed(1), ansTop: ansTop === null ? null : +ansTop.toFixed(1),
    inner: { top: +hb.scrollTop.toFixed(1), max: hb.scrollHeight - hb.clientHeight },
    chips, chipCount: chips.filter(Boolean).length, chipsTotal: chips.length,
    cardScroll: +q.scrollTop.toFixed(1)
  };
})()`;
const LAST_LINE = `(() => {
  const hb = document.querySelector('.q.q2 .box.hintbox');
  if (!hb) return null;
  const tx = hb.querySelector('.hinttx') || hb;
  const box = hb.getBoundingClientRect();
  let last = null;
  const r = document.createRange(); r.selectNodeContents(tx);
  for (const b of r.getClientRects()) if (b.height > 6) last = b;
  return last ? { bottom: +last.bottom.toFixed(1), boxBottom: +box.bottom.toFixed(1), inside: last.bottom <= box.bottom + 0.5 } : null;
})()`;
(async () => {
  let fails = 0, checks = 0;
  for (const [w, h] of SIZES) {
    for (const id of IDS) {
      const it = byId.get(id);
      if (!it) { console.log('FAIL ' + id + ' is not in the bank'); fails++; continue; }
      const b = await launch(w, h, PAGE);
      try {
        await b.ev("(() => { try { localStorage.clear(); } catch (e) {} return 1; })()");
        for (let i = 0; i < 60; i++) { if (await b.ev("typeof sample === 'function' && typeof pick === 'function' && !!window.S")) break; await sleep(200); }
        if (PLANT === 'flow') {
          await b.ev(`(() => { const s = document.createElement('style');
            s.textContent = "html.fq-lay[data-view='q'] .q.q2 .box.hintbox.ov{position:static !important;max-height:none !important;top:auto !important}";
            document.head.appendChild(s); return 1; })()`);
        }
        const built = await b.ev(`(() => { try {
          window.__skipCount = 1; window.__beat = 1;
          S.names = ['فريق النجوم', 'الصقور']; sample(); start();
          S.bank[0][4][2] = Object.assign({}, ${JSON.stringify(it)}, { alt: null, hint: ${JSON.stringify(LONG)} });
          S.used[0][4][2] = false; S.turn = 0; pick(4, 2);
          return 1; } catch (e) { return String(e.message); } })()`);
        if (built !== 1 && built !== true) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' could not build the card: ' + built); fails++; continue; }
        for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
        await sleep(400);
        const bought = await b.ev(`(() => { const c = [...document.querySelectorAll('.lfk')].find((e) => /تلميح/.test(e.innerText || '')); if (!c) return 'no chip'; c.click(); return 'ok'; })()`);
        await sleep(700);
        const confirmed = await b.ev(`(() => { const c = [...document.querySelectorAll('button, .ok')].find((e) => /تمام/.test(e.innerText || '')); if (!c) return 'no confirm'; c.click(); return 'ok'; })()`);
        await sleep(1500);
        const m = await b.ev(MEASURE);
        if (m.none) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' no card or no panel to measure (' + bought + '/' + confirmed + ')'); fails++; continue; }
        const short = w < 900;
        const bad = [];
        if (short) {
          if (m.pos !== 'absolute') bad.push('NOT AN OVERLAY (position ' + m.pos + ')');
          if (m.ansTop !== null && m.bottom > m.ansTop + 0.5) bad.push('PANEL REACHES THE FOOTER (bottom ' + m.bottom + ', answer row ' + m.ansTop + ')');
          if (!(m.inner.max > 0)) bad.push('NO INNER SCROLL (scrollHeight-clientHeight ' + m.inner.max + ')');
          if (m.chipCount !== m.chipsTotal) bad.push('CHIP NOT TAPPABLE (' + m.chipCount + ' of ' + m.chipsTotal + ')');
          if (m.cardScroll !== 0) bad.push('CARD MOVED (scrollTop ' + m.cardScroll + ')');
          // the panel's own scroll must reach its last line
          await b.ev("(() => { const hb = document.querySelector('.q.q2 .box.hintbox'); hb.scrollTop = hb.scrollHeight; return 1; })()");
          await sleep(300);
          const ll = await b.ev(LAST_LINE);
          if (!ll) bad.push('NO LAST LINE MEASURED');
          else if (!ll.inside) bad.push('LAST LINE OUTSIDE THE PANEL (line bottom ' + ll.bottom + ', panel bottom ' + ll.boxBottom + ')');
          checks += 7;
        } else {
          if (m.pos === 'absolute') bad.push('OVERLAY ON A SIZE THAT FITS (position absolute)');
          checks += 1;
        }
        if (bad.length) fails++;
        console.log('  ' + (w + 'x' + h).padEnd(9) + id.padEnd(10) + ('pos ' + m.pos).padEnd(18)
          + ('panel ' + m.top + '-' + m.bottom).padEnd(22) + ('ans ' + m.ansTop).padEnd(12)
          + ('inner ' + m.inner.top + '/' + m.inner.max).padEnd(18) + ('chips ' + m.chipCount + '/' + m.chipsTotal).padEnd(10)
          + ('card ' + m.cardScroll).padEnd(9) + (bad.length ? bad.join('; ') : 'ok'));
      } catch (e) {
        console.log('FAIL ' + w + 'x' + h + ' ' + id + ' ' + (e && e.message ? e.message : String(e)).slice(0, 160)); fails++;
      } finally { try { await b.close(); } catch (e) {} }
    }
  }
  console.log(fails ? 'HINT OVERLAY FAILED ' + fails + ' of ' + (checks + fails) : 'HINT OVERLAY PASSED (' + checks + ' assertions)' + (PLANT ? ' [PLANT ' + PLANT + ']' : ''));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
