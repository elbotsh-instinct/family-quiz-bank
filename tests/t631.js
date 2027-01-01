// t631: A ROW CAN BE NAMED, AND NAMING NOTHING CHANGES NOTHING.
//
// WHY. The playtester that found the 1125 hint sliver had to force the condition by shrinking the window, because there
// was no way to ask the page for a particular row. Every fix after that would be verified on a proxy. So ?id=<question
// id> makes the dealt card show that row, and - the half that matters as much - no parameter, or an id that is not in
// the bank, must leave the deal exactly as it was.
//
// WHAT IT ASSERTS. Two real rows from the tree's own bank are planted in the session bank (A at slot 0,0 and B at slot
// 0,1) so the check does not depend on which bank the app happened to load. Then pick(0,0) is dealt three times:
//   1. no parameter          -> the card shows A, the slot's own row;
//   2. ?id=<B's id>          -> the card shows B, the named row, in the slot that holds A;
//   3. ?id=<not in bank>     -> the card shows A again: absent-safe, not half-applied.
// It reds on any tree without the hook (0a40d8e): case 2 shows A there.
//
//   node t631.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t631.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const IDS = (process.env.FQ_ROWS || 'c15-0021,c08-0078').split(',').map((s) => s.trim());
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const l of ['easy', 'medium', 'hard']) for (const it of c[l] || []) if (it && it.id) byId.set(it.id, it);
const A = byId.get(IDS[0]), B = byId.get(IDS[1]);
if (!A || !B) { console.log('FAIL the bank does not carry ' + IDS.join(' and ')); process.exit(1); }
// 1128: a row that exists ONLY in the served file, never planted in S.bank. This is the case the playtester found
// broken: ?id=c17-0542 parsed and then looked in the dealt sample, which carries ids on 42 of its 294 slots, so almost
// every real row was unreachable and the hook failed silently.
const D = byId.get(process.env.FQ_FILE_ROW || 'c17-0542');
if (!D) { console.log('FAIL the bank does not carry the file-only row'); process.exit(1); }
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
const READ = `(() => { const t = document.querySelector('.q.q2 .text.qtext, .q.q2 .text'); return t ? t.innerText : null; })()`;
(async () => {
  let fails = 0;
  const cases = [['', A.q, 'no parameter deals the slot\'s own row'], ['?id=' + B.id, B.q, 'the named row is dealt in the slot that holds another'],
    ['?id=' + D.id, D.q, 'a row that exists only in the served file is dealt (it is not in the dealt sample)'],
    ['?id=zzz-not-a-row', A.q, 'an id that is not in the bank behaves exactly as no id, and says so']];
  for (const [q, want, why] of cases) {
    const b = await launch(390, 844, PAGE + q);
    try {
      await b.ev("(() => { try { localStorage.clear(); } catch (e) {} return 1; })()");
      for (let i = 0; i < 60; i++) { if (await b.ev("typeof sample === 'function' && typeof pick === 'function' && !!window.S")) break; await sleep(200); }
      await b.ev("(() => { window.__warns = []; const w = console.warn; console.warn = function () { try { window.__warns.push([].slice.call(arguments).join(' ')); } catch (e) {} return w.apply(console, arguments); }; return 1; })()");
      const built = await b.ev(`(() => { try {
        window.__skipCount = 1; window.__beat = 1;
        S.names = ['فريق النجوم', 'الصقور']; sample(); start();
        S.bank[0][0][0] = Object.assign({}, ${JSON.stringify(A)}, { alt: null });
        S.bank[0][0][1] = Object.assign({}, ${JSON.stringify(B)}, { alt: null });
        S.used[0][0][0] = false; S.used[0][0][1] = false;
        return true; } catch (e) { return String(e.message); } })()`);
      if (built !== true) { console.log('FAIL ' + (q || '(no param)') + ' could not build the card: ' + built); fails++; continue; }
      await b.ev("(() => { try { pick(0,0); return 1; } catch (e) { return String(e.message); } })()");
      for (let i = 0; i < 30; i++) { if (await b.ev("!!document.querySelector('.q.q2 .text')")) break; await sleep(150); }
      await sleep(600);
      const shown = await b.ev(READ);
      const ok = norm(shown) === norm(want);
      if (!ok) fails++;
      console.log((ok ? '  ok   ' : '  FAIL ') + (q || '(no param)').padEnd(20) + ' ' + why + (ok ? '' : '  -> shown "' + norm(shown).slice(0, 44) + '"'));
      // 1128: a missing id has to SAY it is missing. The hook is absent-safe by construction, which is what made the
      // playtester's run measure a row it never asked for - so the not-found case asserts the console line too.
      if (q === '?id=zzz-not-a-row') {
        const warns = await b.ev("JSON.stringify(window.__warns || [])");
        const said = String(warns || '').indexOf('zzz-not-a-row') >= 0;
        if (!said) fails++;
        console.log((said ? '  ok   ' : '  FAIL ') + 'a missing id says so on the console (' + String(warns).slice(0, 90) + ')');
      }
    } catch (e) {
      console.log('FAIL ' + (q || '(no param)') + ' ' + String(e && e.message ? e.message : e).slice(0, 160)); fails++;
    } finally { try { await b.close(); } catch (e) {} }
  }
  console.log(fails ? 'NAMED ROW FAILED ' + fails : 'NAMED ROW PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
