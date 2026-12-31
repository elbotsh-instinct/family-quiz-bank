// t632: A LIFELINE HAS TO BE TAPPABLE IN EVERY STATE THE CARD CAN BE IN.
//
// WHY. The auditor's report on the served 1125 found one row where, with the choices bought and the answer revealed at
// 320x568, the lifeline row sat under the answer sheet: the card settled at scrollTop 148 of a 184 range, and what was
// actually at each chip's centre was the sheet, not the chip. The chips only became reachable at the end of the range.
// So a player who revealed could not buy a lifeline without scrolling first. That is a gap in the promise rather than a
// bad row, so this test is about the state: every state the card can be in must leave the lifeline row tappable where
// the solver left it. c05-0162 is the row that proves the promise can break; the assertion is not about c05-0162.
//
// WHAT IT ASSERTS, per row, per size, in three states (at rest, choices bought, answer revealed):
//   1. every lifeline chip is tappable: what elementFromPoint returns at the chip's own centre is the chip or a
//      descendant of it - asked of the page, not inferred from a rect;
//   2. no line of the question or of a choice row shows less than 40% of its height at the top edge (the floor, unchanged);
//   3. the reveal actually happened, so state 3 is the state it claims to be.
// It reds on 55c485e at 320x568 in the revealed state, where all three chips hit the answer sheet.
//
//   node t632.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t632.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const IDS = (process.env.FQ_ROWS || 'c05-0162,c18-0097').split(',').map((s) => s.trim());
const SIZES = (process.env.FQ_SIZES || '320x568,360x640').split(',').map((s) => s.split('x').map(Number));
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const l of ['easy', 'medium', 'hard']) for (const it of c[l] || []) if (it && it.id) byId.set(it.id, it);
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const M = `(() => {
  const q = document.querySelector('.q.q2');
  if (!q) return { none: true };
  const head = q.querySelector('.qtop');
  const edge = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().bottom
    : q.getBoundingClientRect().top + (parseFloat(getComputedStyle(q).borderTopWidth) || 0);
  const chips = [...q.querySelectorAll('.lfp .lfk')];
  const bad = [];
  for (const c of chips) {
    const r = c.getBoundingClientRect();
    const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    if (!(hit && (hit === c || c.contains(hit)))) bad.push({ top: +r.top.toFixed(1), hit: hit ? ((hit.className || hit.tagName) + '').toString().slice(0, 24) : null });
  }
  let sliver = null;
  const els = [q.querySelector('.text.qtext, .text'), ...q.querySelectorAll('.ch > div')].filter(Boolean);
  for (const el of els) {
    const rr = document.createRange();
    rr.selectNodeContents(el);
    for (const b of rr.getClientRects()) {
      if (b.height < 6) continue;
      if (b.top < edge - 0.5 && b.bottom > edge + 0.5 && b.bottom - edge < b.height * 0.4) {
        sliver = { shown: +(b.bottom - edge).toFixed(1), h: +b.height.toFixed(1) };
      }
    }
  }
  return { chips: chips.length, bad, sliver, st: +q.scrollTop.toFixed(1), max: q.scrollHeight - q.clientHeight,
    sheet: !!q.querySelector('.box.answer'), edge: +edge.toFixed(1) };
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
        const built = await b.ev(`(() => { try {
          window.__skipCount = 1; window.__beat = 1; S.names = ['فريق النجوم', 'الصقور']; sample(); start();
          S.bank[0][0][0] = Object.assign({}, ${JSON.stringify(it)}, { alt: null }); S.used[0][0][0] = false; S.turn = 0;
          pick(0,0); return 1; } catch (e) { return String(e.message); } })()`);
        if (built !== 1) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' could not build the card: ' + built); fails++; continue; }
        for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
        await sleep(1600);
        // the start splash is a leftover of the harness, not a state the player sits in: in a real game it is gone before
        // the first tap. Clear it so the rest measurement is about the card, not about an overlay the test left behind.
        if (await b.ev("!!document.querySelector('.splash')")) {
          await b.ev("(() => { try { render(); return 1; } catch (e) { return String(e.message); } })()");
          for (let i = 0; i < 20; i++) { if (!(await b.ev("!!document.querySelector('.splash')"))) break; await sleep(150); }
        }
        await sleep(400);
        const states = [];
        states.push(['rest', await b.ev(M), true]);
        await b.ev("(() => { try { S.cur.halved = true; render(); return 1; } catch (e) { return String(e.message); } })()");
        await sleep(1200);
        states.push(['choices', await b.ev(M), true]);
        await b.ev("(() => { try { S.cur.ans = true; S.cur.rev = 1; render(); if (typeof ansReveal === 'function') ansReveal(); return 1; } catch (e) { return String(e.message); } })()");
        await sleep(1800);
        states.push(['revealed', await b.ev(M), false]);
        for (const [name, m, sheetNotExpected] of states) {
          if (m.none) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' ' + name + ' no card'); fails++; continue; }
          const bad = [];
          if (!m.chips) bad.push('NO LIFELINE ROW');
          if (m.bad.length) bad.push('CHIP NOT TAPPABLE at ' + m.bad.map((x) => x.top + ' hits ' + x.hit).join(', '));
          if (m.sliver) bad.push('SLIVER ' + m.sliver.shown + ' of ' + m.sliver.h);
          if (name === 'revealed' && !m.sheet) bad.push('THE REVEAL DID NOT HAPPEN');
          if (name !== 'revealed' && m.sheet) bad.push('a sheet before the reveal');
          checks += 4;
          if (bad.length) fails++;
          console.log('  ' + (w + 'x' + h).padEnd(9) + id.padEnd(10) + name.padEnd(10) + ('scroll ' + m.st + '/' + m.max).padEnd(18)
            + ('chips ' + m.chips).padEnd(9) + (bad.length ? bad.join('; ') : 'ok'));
        }
      } catch (e) {
        console.log('FAIL ' + w + 'x' + h + ' ' + id + ' ' + String(e && e.message ? e.message : e).slice(0, 160)); fails++;
      } finally { try { await b.close(); } catch (e) {} }
    }
  }
  console.log(fails ? 'LIFELINE TAPPABLE FAILED ' + fails : 'LIFELINE TAPPABLE PASSED (' + checks + ' assertions)');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
