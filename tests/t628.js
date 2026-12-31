// t628: A BANK WITH NOTHING PLAYABLE IN IT SAYS SO ON THE CARD.
//
// WHY. The import door accepts any file that parses and has a cats array; nothing checks the rows. roadBank() then
// keeps a row only when q is non-empty, a is non-empty, there are at least two choices, the answer is among them and
// any named pictures exist - and drops a category left with nothing. With every row dropped, deal() finds no row after
// 24 tries and falls through to showDial(), so the card holds the turn header and the three tier buttons with no
// question on it and no sentence saying why. A family that imported a file with the wrong field names saw a dial that
// never produced a question. At a table that is the end of the evening.
//
// WHAT IT ASSERTS, on a bank built by roadBank() from deliberately broken rows:
//   1. the card carries the empty-bank message and not the dial;
//   2. the message names the file's own arithmetic - how many rows were read and how many were usable;
//   3. the control: a bank with one playable row still gets the dial and no message, so the guard cannot pass by
//      saying "empty" for every bank.
//
//   node t628.js <absolute path to index.html>
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
if (!PAGE) { console.log('usage: node t628.js <absolute path to index.html>'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const BROKEN = { version: 't628', cats: [{ name: 'ملف مكسور', easy: [{ q: '', a: '', ch: [] }, { q: 'سؤال', a: 'ز', ch: ['أ', 'ب'] }, { q: 'سؤال تاني', a: 'أ', ch: ['أ'] }], medium: [], hard: [] }] };
const GOOD = { version: 't628', cats: [{ name: 'ملف سليم', easy: [{ q: 'سؤال سليم؟', a: 'أ', ch: ['أ', 'ب', 'ج', 'د'] }], medium: [], hard: [] }] };
const MOUNT = (bankVar) => `(() => {
  document.querySelectorAll('#t628host').forEach((h) => h.remove());
  const host = document.createElement('div');
  host.id = 't628host';
  document.body.append(host);
  const bank = ${bankVar};
  FQROAD.mount(host, { bank: bank, players: ['c1', 'c2'] });
  return 1;
})()`;
const READ = `(() => {
  const host = document.getElementById('t628host');
  if (!host) return { none: true };
  const box = host.querySelector('.fq-road-empty');
  return {
    empty: !!box,
    text: box ? (box.innerText || '').replace(/\\n+/g, ' | ').trim() : '',
    tiers: host.querySelectorAll('.fq-road-tier').length,
    question: !!host.querySelector('.fq-road-q'),
    stats: (window.FQROAD && FQROAD.bankStats) || null,
  };
})()`;
(async () => {
  const b = await launch(320, 568, path.resolve(PAGE));
  try {
    await sleep(1400);
    await b.ev("window.__skipCount=1;localStorage.clear();S.names=['أ','ب'];sample();start();0");
    await sleep(500);
    // the real filter, on a bank of deliberately broken rows: roadBank() is the door the import goes through
    const built = await b.ev(`(() => {
      BB.snap = ${JSON.stringify(BROKEN)};
      window.__t628bad = roadBank();
      BB.snap = ${JSON.stringify(GOOD)};
      window.__t628good = roadBank();
      BB.snap = ${JSON.stringify(BROKEN)};
      roadBank();
      return JSON.stringify({ bad: Object.keys(window.__t628bad).length, good: Object.keys(window.__t628good).length });
    })()`);
    const counts = JSON.parse(built);
    ok('t628 the broken bank survives roadBank() with nothing playable in it', counts.bad === 0, 'categories kept: ' + counts.bad);
    ok('t628 the control bank survives roadBank() with a playable row', counts.good === 1, 'categories kept: ' + counts.good);

    await b.ev(MOUNT('window.__t628bad'));
    await sleep(700);
    const bad = await b.ev(READ);
    ok('t628 a bank with nothing playable says so on the card', !!bad.empty, JSON.stringify(bad));
    ok('t628 the empty card draws no tier buttons', bad.tiers === 0, 'tiers: ' + bad.tiers);
    ok('t628 the message names the file\'s own arithmetic', /3 أسئلة/.test(bad.text || ''), bad.text || '');
    ok('t628 the message is not an empty box', (bad.text || '').length > 10, bad.text || '');

    // 1124: THE COUNT IS INFLECTED. Arabic counts the noun, so the sentence is asserted in every band the guard can
    // produce - and 0 rows in the file has its own sentence, because "no question at all" is not a count.
    const BANDS = [
      { n: 1, want: 'سؤال واحد' },
      { n: 2, want: 'سؤالين' },
      { n: 3, want: '3 أسئلة' },
      { n: 11, want: '11 سؤالًا' },
      { n: 0, want: 'مفيهوش ولا سؤال' },
    ];
    for (const band of BANDS) {
      const rows = [];
      for (let i = 0; i < band.n; i++) rows.push({ q: '', a: '', ch: [] });
      const bank = { version: 't628', cats: [{ name: 'ملف مكسور', easy: rows, medium: [], hard: [] }] };
      const bb = await launch(320, 568, path.resolve(PAGE));
      let got = '(no page)';
      try {
        await sleep(1200);
        await bb.ev("window.__skipCount=1;localStorage.clear();S.names=['أ','ب'];sample();start();0");
        await sleep(400);
        await bb.ev(`(() => {
          BB.snap = ${JSON.stringify(bank)};
          window.__t628b = roadBank();
          const host = document.createElement('div');
          host.id = 't628host';
          document.body.append(host);
          FQROAD.mount(host, { bank: window.__t628b, players: ['c1', 'c2'] });
          return 1;
        })()`);
        await sleep(600);
        got = await bb.ev(`(() => {
          const host = document.getElementById('t628host');
          const box = host && host.querySelector('.fq-road-empty');
          return box ? (box.innerText || '').split(String.fromCharCode(10)).join(' | ') : '(no message)';
        })()`);
      } finally {
        try { await bb.close(); } catch (e) {}
      }
      ok('t628 the count for ' + band.n + ' row(s) reads «' + band.want + '»', String(got).indexOf(band.want) >= 0, got);
    }

    // 1126: NO BANK AT ALL MUST NOT PRINT THE PREVIOUS BANK'S ARITHMETIC. roadBank() used to return before writing
    // FQROAD.bankStats, so the empty card inherited whatever the last bank left there. The card that says there is
    // nothing to play must never say how many questions were read from a bank that is not the one in hand.
    const nullBank = await b.ev(`(() => {
      document.querySelectorAll('#t628host').forEach((h) => h.remove());
      BB.snap = null;
      const b3 = roadBank();
      const stats = (window.FQROAD && FQROAD.bankStats) || null;
      const host = document.createElement('div');
      host.id = 't628host';
      document.body.append(host);
      FQROAD.mount(host, { bank: b3, players: ['c1', 'c2'] });
      return JSON.stringify({ stats: stats, cats: Object.keys(b3).length });
    })()`);
    await sleep(600);
    const nullText = await b.ev("(() => { const h = document.getElementById('t628host'); const bx = h && h.querySelector('.fq-road-empty'); return bx ? (bx.innerText || '').split(String.fromCharCode(10)).join(' | ') : '(no message)'; })()");
    const nullStats = JSON.parse(nullBank).stats || {};
    ok('t628 with no bank at all the counts are cleared, not inherited', nullStats.kept === 0 && nullStats.dropped === 0, JSON.stringify(nullStats));
    ok('t628 with no bank at all the card says there is no question, not how many were dropped', String(nullText).indexOf('مفيهوش ولا سؤال') >= 0 && String(nullText).indexOf('كان فيه') < 0, String(nullText));

    await b.ev("document.getElementById('t628host').remove();1");
    await b.ev(MOUNT('window.__t628good'));
    await sleep(700);
    const good = await b.ev(READ);
    ok('t628 the control: a playable bank still gets the dial', good.tiers === 3 && !good.empty, JSON.stringify(good));
  } finally {
    try { await b.close(); } catch (e) {}
  }
  console.log(fails ? 'EMPTY BANK MESSAGE FAILED ' + fails : 'EMPTY BANK MESSAGE PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
