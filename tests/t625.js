// t625: THE REVEALED ANSWER MUST NOT COVER THE QUESTION OR ANY OPTION ROW, on rows of different heights, at both
// widths, with the choices bought and without - sixteen measurements, and it takes all sixteen to mean anything.
//
// WHY A SWEEP AND NOT A CARD. The sheet used to be `position: fixed` against the footer band, so its place on screen came
// from the band and never from the card: it covered the whole question on c05-0013 (34 of 34 px), the whole top option
// row on c01-0238 and c09-0204, and on c09-0204 at 320x568 it drew above the card entirely (y=103.8 against a card at
// 211.4). One row is not evidence either way - c05-0013 at 1280x800 showed no coverage at all on the broken build, which
// is how a single-card check passed on this defect and a whole narrowing was built on it and then withdrawn.
//
// THE FOUR ROWS are the auditor's, chosen for card height: c05-0013 one line, c01-0238 two to three lines, c09-0204 with
// a 101-character explanation, c05-0276 with a 150-character question. The assertion is the intersection of the drawn
// rectangles: the sheet against the question, and against every option row, at 320x568 and 1280x800, choices off and on.
// Zero overlap passes. This test reds on the 1120/v632 tree on 12 of the 16 and passes on the fixed one on all 16.
//
// What it cannot prove: how the card looks to a player, or a device font. It measures drawn geometry at rest, after the
// reveal's own scroll.
//
// THE BROWSER IS THE SUITE'S, NOT THIS FILE'S. The first version launched playwright with executablePath
// /usr/bin/google-chrome and required playwright-core out of a local editor's directory. It passed on the machine it was
// written on and died in the gate before its first measurement - the harness said so in its own words ("the test died
// partway through, so this red is the instrument, not the page"), which is a red that costs a full gate and measures
// nothing. Every other browser test here goes through tests/cdp.js, which looks the browser up (CHROME_BIN, then the
// usual names) and speaks raw CDP with no playwright at all. So does this one now.
//
//   node t625.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node t625.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const SIZES = (process.env.FQ_SIZES || '320x568,1280x800').split(',').map((s) => s.trim().split('x').map(Number));
const IDS = (process.env.FQ_ROWS || 'c05-0013,c01-0238,c09-0204,c05-0276').split(',').map((s) => s.trim());
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
const rows = IDS.map((id) => ({ id, it: byId.get(id) })).filter((r) => r.it);
if (rows.length < 4) { console.log('FAIL need at least four rows to sweep, got ' + rows.length); process.exit(1); }
// The game is started by this test, not by the harness: the setup below replaces the row that is drawn, and it has to do
// that before a question exists.
process.env.KEEP_HOME = '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MEASURE = `(() => {
  const q = document.querySelector('.q.q2');
  if (!q) return { none: true };
  const sh = q.querySelector('.box.answer.rev, .box.answer');
  const qEl = q.querySelector('.text.qtext, .text');
  const opts = [...q.querySelectorAll('.ch > div')];
  if (!sh) return { missing: 'sheet' };
  const R = (e) => { const b = e.getBoundingClientRect(); return { top: b.top, bot: b.bottom, l: b.left, r: b.right, h: b.height }; };
  const ov = (a, b) => {
    const v = Math.min(a.bot, b.bot) - Math.max(a.top, b.top);
    const hz = Math.min(a.r, b.r) - Math.max(a.l, b.l);
    return v > 0 && hz > 0 ? v : 0;
  };
  const s = R(sh), qq = qEl ? R(qEl) : null, oo = opts.map(R);
  return {
    card: +(q.getBoundingClientRect().height).toFixed(1),
    sheet: { top: +s.top.toFixed(1), bot: +s.bot.toFixed(1), h: +s.h.toFixed(1) },
    qh: qq ? +qq.h.toFixed(1) : 0,
    ovq: qq ? +ov(s, qq).toFixed(1) : 0,
    ovo: oo.map((o) => +ov(s, o).toFixed(1)),
    nopt: oo.length,
  };
})()`;
(async () => {
  const out = [];
  for (const [W, H] of SIZES) {
    for (const row of rows) {
      for (const ch of [false, true]) {
        const size = W + 'x' + H;
        let b;
        try {
          b = await launch(W, H, PAGE);
        } catch (e) {
          out.push({ size, id: row.id, ch, err: 'launch: ' + (e && e.message ? e.message : e) });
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
          if (built !== true) { out.push({ size, id: row.id, ch, err: built }); continue; }
          for (let i = 0; i < 40; i++) { if (await b.ev("!!document.querySelector('.q.q2')")) break; await sleep(120); }
          await sleep(400);
          if (ch) { await b.ev('(() => { S.cur.halved = true; render(); return 1; })()'); await sleep(600); }
          await b.ev('(() => { S.cur.ans = true; S.cur.rev = 1; render(); return 1; })()');
          await sleep(1300);
          out.push(Object.assign({ size, id: row.id, ch }, await b.ev(MEASURE)));
        } catch (e) {
          out.push({ size, id: row.id, ch, err: (e && e.message ? e.message : String(e)).slice(0, 300) });
        } finally {
          try { await b.close(); } catch (e) {}
        }
      }
    }
  }
  let bad = 0;
  for (const r of out) {
    if (r.err || r.none || r.missing) { console.log('  ' + r.size + ' ' + r.id + ' ch=' + r.ch + ' not measurable ' + JSON.stringify(r)); bad++; continue; }
    const worst = Math.max(r.ovq, ...(r.ovo.length ? r.ovo : [0]));
    if (worst > 0.5) bad++;
    console.log('  ' + r.size.padEnd(9) + r.id.padEnd(10) + ('ch=' + (r.ch ? 1 : 0)).padEnd(6) + ('card ' + r.card).padEnd(12) + ('q ' + r.qh).padEnd(10) + ('sheet ' + r.sheet.top + '..' + r.sheet.bot + ' h' + r.sheet.h).padEnd(34) + 'ovq ' + r.ovq + '  ovo [' + r.ovo.join(',') + ']' + (worst > 0.5 ? '   <-- COVERED' : ''));
  }
  console.log(bad ? 'ANSWER BOX SWEEP FAILED ' + bad + ' of ' + out.length + ' covered' : 'ANSWER BOX SWEEP PASSED');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('sweep error ' + (e && e.message ? e.message : e)); process.exit(1); });
