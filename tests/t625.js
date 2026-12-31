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
//   node t625.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const http = require('http');
let pw;
try { pw = require('/usr/share/code/resources/app/node_modules/playwright-core'); }
catch (e) { pw = require('playwright-core'); }
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) { console.log('usage: node sweep-ans.js <absolute path to index.html> [bank.json]'); process.exit(2); }
const SIZES = (process.env.FQ_SIZES || '320x568,1280x800').split(',').map((s) => s.trim().split('x').map(Number));
const IDS = (process.env.FQ_ROWS || 'c05-0013,c01-0238,c09-0204,c05-0276').split(',').map((s) => s.trim());
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const byId = new Map();
for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId.set(it.id, it);
const rows = IDS.map((id) => ({ id, it: byId.get(id) })).filter((r) => r.it);
if (rows.length < 4) { console.log('FAIL need at least four rows to sweep, got ' + rows.length); process.exit(1); }
const dir = path.dirname(path.resolve(PAGE)), file = path.basename(PAGE);
const srv = http.createServer((req, res) => {
  const want = path.basename(decodeURIComponent(req.url.split('?')[0])) || file;
  const p = path.join(dir, want);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    const ext = path.extname(want);
    res.writeHead(200, { 'content-type': ext === '.js' ? 'text/javascript' : ext === '.json' ? 'application/json' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'text/html; charset=utf-8' });
    fs.createReadStream(p).pipe(res);
  } else res.writeHead(404).end('no');
});
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const browser = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const out = [];
  for (const [W, H] of SIZES) {
    for (const row of rows) {
      for (const ch of [false, true]) {
        const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
        const p = await ctx.newPage();
        p.on('pageerror', () => {});
        await p.goto(url, { waitUntil: 'load', timeout: 60000 });
        await p.waitForTimeout(1100);
        const built = await p.evaluate((w) => {
          try {
            window.__skipCount = 1; window.__beat = 1;
            S.names = ['فريق النجوم', 'الصقور'];
            sample(); start();
            S.bank[0][4][2] = Object.assign({}, w, { alt: null });
            S.used[0][4][2] = false; S.turn = 0;
            pick(4, 2);
            return true;
          } catch (e) { return String(e.message); }
        }, row.it);
        if (built !== true) { out.push({ size: W + 'x' + H, id: row.id, ch, err: built }); await ctx.close(); continue; }
        for (let i = 0; i < 40; i++) { if (await p.evaluate(() => !!document.querySelector('.q.q2'))) break; await p.waitForTimeout(120); }
        await p.waitForTimeout(400);
        if (ch) { await p.evaluate(() => { S.cur.halved = true; render(); }); await p.waitForTimeout(600); }
        await p.evaluate(() => { S.cur.ans = true; S.cur.rev = 1; render(); });
        await p.waitForTimeout(1300);
        const m = await p.evaluate(() => {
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
        });
        out.push(Object.assign({ size: W + 'x' + H, id: row.id, ch }, m));
        await ctx.close();
      }
    }
  }
  await browser.close(); srv.close();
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
