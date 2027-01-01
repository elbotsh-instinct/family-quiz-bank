// t634: THE OPTIONS STRIP OPENS ABOVE THE ANSWER BUTTON, NOT UNDER IT.
//
// WHY. The strip the choices lifeline inserts is a row of the card's flow. On a short card the row it lands under is the
// pinned answer row: measured on the served v647 at 320x568 through the real chip, the last option row's bottom sat
// 26.56 px below button.ans2's top, and hit tests at y=427 and y=439 returned button.ans2, so the row was on screen and
// the tap went to the button. The card had 40 px of scroll range and never used it.
//
// WHAT IT ASSERTS, per size, with the choices bought through the real chip and its confirm dialog:
//   - the strip is on the card;
//   - at 320x568 the last option row's bottom is at least 12 px above button.ans2's top (the spec's number, and the
//     size where the audit found 23 of 1,109 rows under the button);
//   - at 360x640 the same row must not overlap the button at all - there is no scroll range there, so 12 px is not
//     something the card can give and asking for it would red a size that has no defect;
//   - if the size's bar is not reachable even at full scroll, the row is reported as a CONTENT problem by name.
// The two rows named by the audit (c09-0273, c09-0283) run by default, with c08-0186 from the cluster at 26.56.
//
//   node t634.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t634.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const IDS = (process.env.FQ_ROWS || 'c09-0273,c09-0283,c08-0186').split(',').map((s) => s.trim());
const SIZES = (process.env.FQ_SIZES || '320x568,360x640').split(',').map((s) => s.split('x').map(Number));
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MEASURE = `(() => {
  const q = document.querySelector('.q.q2');
  if (!q) return { none: true };
  const ch = q.querySelector('.ch');
  if (!ch) return { none: true, noStrip: true };
  const rows = [...ch.querySelectorAll(':scope > div')];
  if (!rows.length) return { none: true, noStrip: true };
  const last = rows[rows.length - 1].getBoundingClientRect();
  const btn = q.querySelector('button.ans2');
  const ansTop = btn ? btn.getBoundingClientRect().top : null;
  return {
    rows: rows.length,
    lastBottom: +last.bottom.toFixed(2),
    ansTop: ansTop === null ? null : +ansTop.toFixed(2),
    clear: ansTop === null ? null : +(ansTop - last.bottom).toFixed(2),
    cardScroll: +q.scrollTop.toFixed(2),
    maxScroll: Math.max(0, q.scrollHeight - q.clientHeight)
  };
})()`;
(async () => {
  let fails = 0, checks = 0, content = [];
  for (const [w, h] of SIZES) {
    for (const id of IDS) {
      const it = byId.get(id);
      if (!it) { console.log('FAIL ' + id + ' is not in the bank'); fails++; continue; }
      const b = await launch(w, h, PAGE);
      try {
        await b.ev("(() => { try { localStorage.clear(); } catch (e) {} return 1; })()");
        for (let i = 0; i < 60; i++) { if (await b.ev("typeof sample === 'function' && typeof pick === 'function' && !!window.S")) break; await sleep(200); }
        const built = await b.ev(`(() => { try {
          window.__skipCount = 1; window.__beat = 1;
          S.names = ['فريق النجوم', 'الصقور']; sample(); start();
          S.bank[0][4][2] = Object.assign({}, ${JSON.stringify(it)}, { alt: null });
          S.used[0][4][2] = false; S.turn = 0; pick(4, 2);
          return 1; } catch (e) { return String(e.message); } })()`);
        if (built !== 1 && built !== true) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' could not build the card: ' + built); fails++; continue; }
        for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
        await sleep(400);
        const bought = await b.ev(`(() => { const c = [...document.querySelectorAll('.lfk')].find((e) => /اختيارات/.test(e.innerText || '')); if (!c) return 'no chip'; c.click(); return 'ok'; })()`);
        await sleep(700);
        const confirmed = await b.ev(`(() => { const c = [...document.querySelectorAll('button, .ok')].find((e) => /تمام/.test(e.innerText || '')); if (!c) return 'no confirm'; c.click(); return 'ok'; })()`);
        await sleep(1600);
        const m = await b.ev(MEASURE);
        if (m.none) { console.log('FAIL ' + w + 'x' + h + ' ' + id + ' no strip to measure (' + bought + '/' + confirmed + ')'); fails++; continue; }
        const bad = [];
        checks += 1;
        const BAR = w <= 320 ? 12 : 0;
        if (m.ansTop === null) bad.push('NO ANSWER BUTTON TO CLEAR');
        else if (m.clear < BAR) {
          // is it reachable at all? if not, this row is a content problem and is named as one
          const atEnd = await b.ev(`(() => { const q = document.querySelector('.q.q2'); q.scrollTop = q.scrollHeight - q.clientHeight; return 1; })()`);
          await sleep(300);
          const m2 = await b.ev(MEASURE);
          if (m2.clear >= BAR) bad.push('STRIP UNDER THE ANSWER BUTTON AT REST (clear ' + m.clear + ', reachable at full scroll ' + m2.clear + ')');
          else { content.push(id + ' at ' + w + 'x' + h + ' (best clear ' + m2.clear + ' at full scroll, needs ' + BAR + ')'); bad.push('CONTENT PROBLEM: cannot clear ' + BAR + ' px even at full scroll (best ' + m2.clear + ')'); }
        }
        if (bad.length) fails++;
        console.log('  ' + (w + 'x' + h).padEnd(9) + id.padEnd(10) + ('rows ' + m.rows).padEnd(9)
          + ('last ' + m.lastBottom).padEnd(16) + ('ans2 ' + m.ansTop).padEnd(14) + ('clear ' + m.clear).padEnd(14)
          + ('card ' + m.cardScroll + '/' + m.maxScroll).padEnd(18) + (bad.length ? bad.join('; ') : 'ok'));
      } catch (e) {
        console.log('FAIL ' + w + 'x' + h + ' ' + id + ' ' + (e && e.message ? e.message : String(e)).slice(0, 160)); fails++;
      } finally { try { await b.close(); } catch (e) {} }
    }
  }
  if (content.length) console.log('CONTENT PROBLEM ROWS: ' + content.join(', '));
  console.log(fails ? 'OPTIONS STRIP CLEARS THE ANSWER BUTTON FAILED ' + fails + ' of ' + (checks + fails) : 'OPTIONS STRIP CLEARS THE ANSWER BUTTON PASSED (' + checks + ' assertions)');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
