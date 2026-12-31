// t626: NOTHING IN THE CARD MAY PAINT OVER THE GLYPHS OF A QUESTION LINE OR AN OPTION ROW.
//
// WHY. The "more below" cue is a 36 px absolutely positioned block at the foot of the card - the gold "▾" and a
// background gradient from transparent to the card colour - whose bottom edge is written by fitCard() as --cueb, the
// pinned row's top edge. On the tallest question at 320x568 its plate lands from y=378.0 to y=414.0 while the last
// question line's box is 380.6..417.6: 33.4 px of a 37 px line painted out, so the line reads as cut through the
// glyphs with the arrow sitting on the cut. It measured "visible" and looked broken, and both were true.
//
// WHAT IT MEASURES, and why glyphs rather than boxes. A line box is taller than its glyphs - 37 px of box around a
// 32 px font - so an opaque edge that clips the last 3.6 px of a box has clipped leading, not ink. This test insets
// every line box to its glyph band (box height minus the leading, split evenly) and then asserts that no painted box
// inside the card intersects any glyph band. That keeps a row edge sitting in the leading honest while a plate
// across the middle of a line cannot pass.
//
// PAINTED BOXES: every element inside .q.q2 that paints - a background colour, a background image, a border - that is
// not the text's own ancestor (an ancestor painting behind its text is not an overlay), plus the absolutely positioned
// ::before/::after of any element in the card, whose box is computed from its own computed style against its
// containing block. The cue is exactly such a pseudo-element, so it is found the way a player sees it.
//
// The four rows are the auditor's, the ones t625 uses, and it runs at both widths with the choices bought and not,
// because the cue's --cueb comes from the drawn bar and row and therefore moves with the layout.
//
//   node t626.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t626.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const SIZES = (process.env.FQ_SIZES || '320x568,1280x800').split(',').map((s) => s.trim().split('x').map(Number));
const IDS = (process.env.FQ_ROWS || 'c05-0013,c01-0238,c09-0204,c05-0276').split(',').map((s) => s.trim());
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
const rows = IDS.map((id) => ({ id, it: byId.get(id) })).filter((r) => r.it);
if (rows.length < 4) { console.log('FAIL need at least four rows to sweep, got ' + rows.length); process.exit(1); }
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MEASURE = `(() => {
  const q = document.querySelector('.q.q2');
  if (!q) return { none: true };
  const qb = q.getBoundingClientRect();
  const lineBands = [];
  const addBands = (el) => {
    if (!el) return;
    const cs = getComputedStyle(el);
    const fs_ = parseFloat(cs.fontSize) || 0;
    const r = document.createRange(); r.selectNodeContents(el);
    for (const b of r.getClientRects()) {
      if (b.height < 6 || b.width < 2) continue;
      const lead = Math.max(0, (b.height - fs_) / 2);
      lineBands.push({ top: b.top + lead, bot: b.bottom - lead, l: b.left, r: b.right, h: b.height, fs: fs_ });
    }
  };
  addBands(q.querySelector('.text.qtext, .text'));
  for (const o of q.querySelectorAll('.ch > div')) addBands(o);
  const inter = (a, b) => {
    const v = Math.min(a.bot, b.bot) - Math.max(a.top, b.top);
    const h = Math.min(a.r, b.r) - Math.max(a.l, b.l);
    return v > 0.5 && h > 0.5 ? v : 0;
  };
  const bad = [];
  // painted elements
  for (const e of q.querySelectorAll('*')) {
    const s = getComputedStyle(e), b = e.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) continue;
    const paints = s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none';
    if (!paints) continue;
    let worst = 0;
    for (const L of lineBands) {
      if (e.contains(q.querySelector('.text.qtext, .text')) || [...q.querySelectorAll('.ch > div')].some((o) => e.contains(o))) continue;
      worst = Math.max(worst, inter({ top: b.top, bot: b.bottom, l: b.left, r: b.right }, L));
    }
    if (worst > 0) bad.push({ what: (e.tagName.toLowerCase() + '.' + (e.className || '').toString().split(' ').slice(0, 2).join('.')).slice(0, 34), v: +worst.toFixed(1) });
  }
  // absolutely positioned pseudo-elements that paint
  for (const e of [q, ...q.querySelectorAll('*')]) {
    const eb = e.getBoundingClientRect();
    for (const which of ['::before', '::after']) {
      const s = getComputedStyle(e, which);
      if (!s || s.content === 'none' || s.content === 'normal') continue;
      const paints = s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none';
      if (!paints) continue;
      if (s.position !== 'absolute' && s.position !== 'fixed') continue;
      const h = parseFloat(s.height) || 0, w = parseFloat(s.width) || 0;
      if (!h || !w) continue;
      const top = s.top !== 'auto' ? eb.top + parseFloat(s.top) : (s.bottom !== 'auto' ? eb.bottom - parseFloat(s.bottom) - h : eb.top);
      const left = s.left !== 'auto' ? eb.left + parseFloat(s.left) : (s.right !== 'auto' ? eb.right - parseFloat(s.right) - w : eb.left);
      let worst = 0;
      for (const L of lineBands) worst = Math.max(worst, inter({ top, bot: top + h, l: left, r: left + w }, L));
      if (worst > 0) bad.push({ what: (e.className || e.tagName).toString().split(' ')[0] + which, v: +worst.toFixed(1), box: [+top.toFixed(1), +(top + h).toFixed(1)] });
    }
  }
  return { qmore: q.classList.contains('qmore'), scrollTop: +q.scrollTop.toFixed(1), bands: lineBands.length, bad };
})()`;

(async () => {
  const out = [];
  for (const [W, H] of SIZES) {
    for (const row of rows) {
      for (const ch of [false, true]) {
        const size = W + 'x' + H;
        let b;
        try { b = await launch(W, H, PAGE); } catch (e) { out.push({ size, id: row.id, ch, err: 'launch: ' + (e && e.message ? e.message : e) }); continue; }
        try {
          const built = await b.ev(`(() => { try {
            window.__skipCount = 1; window.__beat = 1;
            S.names = ['فريق النجوم', 'الصقور']; sample(); start();
            S.bank[0][4][2] = Object.assign({}, ${JSON.stringify(row.it)}, { alt: null });
            S.used[0][4][2] = false; S.turn = 0; pick(4, 2); return true; } catch (e) { return String(e.message); } })()`);
          if (built !== true) { out.push({ size, id: row.id, ch, err: built }); continue; }
          for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
          await sleep(400);
          if (ch) { await b.ev('(() => { S.cur.halved = true; render(); return 1; })()'); await sleep(600); }
          await b.ev(`(() => { const q = document.querySelector('.q.q2');
            const x = [...q.querySelectorAll('button')].find((y) => /اظهر الإجابة/.test(y.textContent || ''));
            if (x) { x.click(); return 1; }
            S.cur.ans = true; S.cur.rev = 1; render(); if (typeof ansReveal === 'function') ansReveal(); return 1; })()`);
          await sleep(1400);
          out.push(Object.assign({ size, id: row.id, ch }, await b.ev(MEASURE)));
        } catch (e) {
          out.push({ size, id: row.id, ch, err: (e && e.message ? e.message : String(e)).slice(0, 200) });
        } finally { try { await b.close(); } catch (e) {} }
      }
    }
  }
  let bad = 0;
  for (const r of out) {
    if (r.err || r.none) { console.log('  ' + r.size + ' ' + r.id + ' ch=' + (r.ch ? 1 : 0) + ' not measurable ' + JSON.stringify(r)); bad++; continue; }
    const worst = r.bad.length ? Math.max(...r.bad.map((x) => x.v)) : 0;
    if (worst > 0) bad++;
    console.log('  ' + r.size.padEnd(9) + r.id.padEnd(10) + ('ch=' + (r.ch ? 1 : 0)).padEnd(6) + ('qmore=' + (r.qmore ? 1 : 0)).padEnd(9) + ('scroll ' + r.scrollTop).padEnd(11) + (worst > 0 ? 'OVERRUN ' + worst + 'px ' + JSON.stringify(r.bad) : 'clean'));
  }
  console.log(bad ? 'CARD OVERPAINT FAILED ' + bad + ' of ' + out.length + ' covered' : 'CARD OVERPAINT PASSED');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('overpaint error ' + (e && e.message ? e.message : e)); process.exit(1); });
