// t630: A HINT MAY NOT COST THE QUESTION.
//
// WHY. 1125 wired the hint insertion into the one solver, which holds two promises: the row above the bar and no line
// at the top edge showing less than 40% of its height. On a short card the cheapest way to get the panel above the
// action bar was to scroll the QUESTION off the top - measured on the served 1125 build at 320x480, the question's
// first line sat 119.2 px above the sticky edge, and the player read a hint with no question above it. 1127 adds one
// constraint to the hint move only: the question's own first line stays whole below the edge.
//
// WHAT IT ASSERTS, per row and per size, with the hint bought through the real chip and its confirm dialog:
//   1. the question's first line is whole below the sticky edge (the new promise);
//   2. no line at the top edge shows less than 40% of its height (the floor, unchanged);
//   3. the panel's last line is reachable within the card's remaining scroll range - the panel is a flow row and since
//      10.2 (1067) it is NEVER capped, so at 320x480 it legitimately runs past the bar and one scroll reaches it;
//   4. at the wide sizes (915x412, 1280x800) the panel's own bottom is still above the action bar. That promise holds
//      there - measured 100 px and 70 px of air at 915x412 - and a promise that holds is asserted, not retired because a
//      smaller size cannot keep it.
// It reds on 0a40d8e (build 1126) at 320x480 on assertion 1: the question's first line is above the edge there.
//
//   node t630.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t630.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const IDS = (process.env.FQ_ROWS || 'c15-0021,c08-0078').split(',').map((s) => s.trim());
const SIZES = (process.env.FQ_SIZES || '320x480,915x412,1280x800').split(',').map((s) => s.split('x').map(Number));
const WIDE = SIZES.filter(([w]) => w >= 900);
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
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
  const qEl = q.querySelector('.text.qtext, .text');
  let qFirstTop = null;
  if (qEl) { const r = document.createRange(); r.selectNodeContents(qEl);
    for (const b of r.getClientRects()) if (b.height > 6) { qFirstTop = +b.top.toFixed(1); break; } }
  let sliver = null;
  const els = [qEl, ...q.querySelectorAll('.ch > div')].filter(Boolean);
  for (const el of els) {
    const r = document.createRange();
    r.selectNodeContents(el);
    for (const b of r.getClientRects()) {
      if (b.height < 6) continue;
      if (b.top < edge - 0.5 && b.bottom > edge + 0.5 && b.bottom - edge < b.height * 0.4) {
        sliver = { shown: +(b.bottom - edge).toFixed(1), h: +b.height.toFixed(1) };
      }
    }
  }
  const hb = q.querySelector('.box.hintbox');
  const hbb = hb ? hb.getBoundingClientRect() : null;
  const max = q.scrollHeight - q.clientHeight;
  const lastLineBottom = (() => {
    if (!hb) return null;
    const tx = hb.querySelector('.hinttx') || hb;
    let m = null;
    const r = document.createRange(); r.selectNodeContents(tx);
    for (const b of r.getClientRects()) if (b.height > 6) m = +b.bottom.toFixed(1);
    return m;
  })();
  return {
    edge: +edge.toFixed(1), barTop: +barTop.toFixed(1), qFirstTop,
    sliver, hint: !!hb, hintBottom: hbb ? +hbb.bottom.toFixed(1) : null,
    lastLineBottom, scrollTop: +q.scrollTop.toFixed(1), max: +max.toFixed(1),
    roomLeft: +(max - q.scrollTop).toFixed(1),
  };
})()`;
(async () => {
  let fails = 0, checks = 0;
  const out = [];
  for (const [w, h] of SIZES) {
    for (const id of IDS) {
      const it = byId.get(id);
      if (!it) { console.log('FAIL ' + id + ' is not in the bank'); fails++; continue; }
      const b = await launch(w, h, PAGE);
      try {
        await b.ev("(() => { try { localStorage.clear(); } catch (e) {} return 1; })()");
        for (let i = 0; i < 60; i++) { if (await b.ev("typeof sample === 'function' && typeof pick === 'function' && !!window.S")) break; await sleep(200); }
        const built = await b.ev(`(() => {
          try {
            window.__skipCount = 1; window.__beat = 1;
            S.names = ['فريق النجوم', 'الصقور'];
            sample(); start();
            S.bank[0][4][2] = Object.assign({}, ${JSON.stringify(it)}, { alt: null });
            S.used[0][4][2] = false; S.turn = 0;
            pick(4, 2);
            return true;
          } catch (e) { return String(e.message); }
        })()`);
        if (built !== true) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' could not build the card: ' + built); fails++; continue; }
        for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
        await sleep(400);
        await b.ev(`(() => { const c = [...document.querySelectorAll('.lfk')].find((e) => /تلميح/.test(e.innerText || '')); if (!c) return 'no chip'; c.click(); return 'ok'; })()`);
        await sleep(700);
        await b.ev(`(() => { const c = [...document.querySelectorAll('button, .ok')].find((e) => /تمام/.test(e.innerText || '')); if (!c) return 'no confirm'; c.click(); return 'ok'; })()`);
        await sleep(1400);
        const m = await b.ev(MEASURE);
        if (m.none) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' no card to measure'); fails++; continue; }
        const wide = w >= 900;
        const bad = [];
        if (!(m.qFirstTop !== null && m.qFirstTop >= m.edge - 0.5)) bad.push('QUESTION PUSHED OUT (first line ' + m.qFirstTop + ' above edge ' + m.edge + ')');
        if (m.sliver) bad.push('SLIVER ' + m.sliver.shown + ' of ' + m.sliver.h + ' at the top edge');
        if (!m.hint) bad.push('NO HINT PANEL');
        if (m.hint && m.lastLineBottom !== null) {
          const reachable = m.lastLineBottom - m.barTop <= m.roomLeft + 0.5;
          if (!reachable) bad.push('HINT LAST LINE UNREACHABLE (bottom ' + m.lastLineBottom + ', bar ' + m.barTop + ', room left ' + m.roomLeft + ')');
        }
        if (wide && m.hint && !(m.hintBottom <= m.barTop + 0.5)) bad.push('PANEL PAST THE BAR ON A WIDE SIZE (bottom ' + m.hintBottom + ', bar ' + m.barTop + ')');
        checks += 4;
        if (bad.length) fails++;
        console.log('  ' + (w + 'x' + h).padEnd(9) + id.padEnd(10) + ('q ' + m.qFirstTop + '/' + m.edge).padEnd(18)
          + ('panel ' + m.hintBottom + ' bar ' + m.barTop).padEnd(26) + ('scroll ' + m.scrollTop + '/' + m.max).padEnd(18)
          + (bad.length ? bad.join('; ') : 'ok'));
      } catch (e) {
        console.log('FAIL ' + w + 'x' + h + ' ' + id + ' ' + (e && e.message ? e.message : String(e)).slice(0, 160)); fails++;
      } finally { try { await b.close(); } catch (e) {} }
    }
  }
  console.log(fails ? 'HINT KEEPS THE QUESTION FAILED ' + fails : 'HINT KEEPS THE QUESTION PASSED (' + checks + ' assertions)');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
