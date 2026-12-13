// t595: the hint box must never be drawn under the footer (the reveal button, the lifeline row, the act row).
// Found by the playtester on 9.84: with a long hint the box's last lines sit under «اظهر الإجابة» and its own scroll
// window does not reach them, so the lines can never be brought into view. Only cards that scroll show it.
//
// How it measures: the player's path. A game is started, the hint lifeline is turned on the way the lifeline does it
// (S.cur.hint), a real bank question with the longest hint is put on the card and opened with pick(), then the card
// is scrolled to its very end and the hint box is scrolled to its own end. The drawn boxes of the hint, the reveal
// row, the lifeline row and the act row are read and intersected. Zero or negative is a pass.
//
// What it cannot prove: how the hint reads to a player, or a device font. It measures drawn geometry at rest.
//
//   node t595.js <absolute path to index.html> [bank.json]
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
let pw;
try {
  pw = require('/usr/share/code/resources/app/node_modules/playwright-core');
} catch (e) {
  pw = require('playwright-core');
}
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, '..', 'bank.json');
if (!PAGE) {
  console.log('usage: node t595.js <absolute path to index.html> [bank.json]');
  process.exit(2);
}
if (!path.isAbsolute(PAGE)) {
  console.log('FAIL t595 needs an absolute page path: a relative path can open a page nobody asked about');
  process.exit(1);
}
const SIZES = (process.env.FQ_T595_SIZES || '320x568,360x640,390x844,412x915,820x1180,915x412,393x867,360x800')
  .split(',')
  .map((s) => s.trim().split('x').map(Number));
console.log('page ' + crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex'));

const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
let worst = null;
for (const c of bank.cats)
  for (const lvl of ['easy', 'medium', 'hard'])
    for (const it of c[lvl] || [])
      if (it && it.q && it.a && it.hint && (!worst || it.hint.length > worst.hint.length)) worst = it;
if (!worst) {
  console.log('FAIL t595 the bank has no question with a hint');
  process.exit(1);
}
// a long hint is what this defect is about, and the bank's own longest is 83 characters, which never reaches the
// footer. The fixture repeats the real hint until it is long enough to make the box scroll on the smallest phone.
const LONG = { hint: (worst.hint + ' ').repeat(6).trim(), q: (worst.q + ' ').repeat(3).trim() };
console.log('fixture hint: ' + LONG.hint.length + ' chars (bank longest ' + worst.hint.length + ')');

const dir = path.dirname(path.resolve(PAGE));
const file = path.basename(PAGE);
const srv = http.createServer((req, res) => {
  const want = path.basename(decodeURIComponent(req.url.split('?')[0])) || file;
  const p = path.join(dir, want);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    const ext = path.extname(want);
    res.writeHead(200, {
      'content-type': ext === '.js' ? 'text/javascript' : ext === '.json' ? 'application/json' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'text/html; charset=utf-8',
    });
    fs.createReadStream(p).pipe(res);
  } else res.writeHead(404).end('no');
});

let fails = 0;
const ok = (n, c) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fails++;
};

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const browser = await pw.chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const rows = [];
  for (const [W, H] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    p.on('pageerror', () => {});
    await p.goto(url, { waitUntil: 'load', timeout: 60000 });
    await p.waitForTimeout(1200);
    const built = await p.evaluate((w) => {
      try {
        window.__skipCount = 1;
        window.__beat = 1;
        S.names = ['فريق النجوم', 'الصقور'];
        sample();
        start();
        S.bank[0][4][2] = Object.assign({}, w, { alt: null });
        S.used[0][4][2] = false;
        S.turn = 0;
        pick(4, 2);
        return true;
      } catch (e) {
        return String(e.message);
      }
    }, Object.assign({}, worst, LONG));
    if (built !== true) {
      rows.push({ size: W + 'x' + H, err: built });
      fails++;
      await ctx.close();
      continue;
    }
    for (let i = 0; i < 40; i++) {
      if (await p.evaluate(() => !!document.querySelector('.q.q2'))) break;
      await p.waitForTimeout(120);
    }
    // the hint lifeline, the way the player turns it on
    await p.evaluate(() => {
      // the tallest card a player can be looking at: the choices lifeline and the hint together
      S.cur.halved = true;
      S.cur.hint = true;
      render();
    });
    await p.waitForTimeout(700);
    const m = await p.evaluate(() => {
      const q = document.querySelector('.q.q2');
      if (!q) return { none: true };
      const hint = q.querySelector('.hintbox');
      if (!hint) return { nohint: true };
      const r = (e) => (e ? e.getBoundingClientRect() : null);
      const inter = (a, b) => (a && b ? +(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)).toFixed(1) : null);
      const ans = r(q.querySelector('.btns.ansrow')),
        lfp = r(q.querySelector('.lfp')),
        act = r(q.querySelector('.btns.act'));
      // two states, because the defect is a drawing problem and a scroll problem at once: as the card is drawn, and
      // after the player has scrolled the card and the hint box to their ends. Both must be clear.
      const atRest = { vsAns: inter(r(hint), ans), vsLfp: inter(r(hint), lfp), vsAct: inter(r(hint), act) };
      q.scrollTop = q.scrollHeight;
      hint.scrollTop = hint.scrollHeight;
      const after = { vsAns: inter(r(hint), ans), vsLfp: inter(r(hint), lfp), vsAct: inter(r(hint), act) };
      const h = r(hint);
      return {
        hint: { top: +h.top.toFixed(1), bot: +h.bottom.toFixed(1), h: +h.height.toFixed(1) },
        rest: atRest,
        end: after,
        vsAns: Math.max(atRest.vsAns, after.vsAns),
        vsLfp: Math.max(atRest.vsLfp, after.vsLfp),
        vsAct: Math.max(atRest.vsAct, after.vsAct),
        restVsAns: atRest.vsAns,
        endVsAns: after.vsAns,
        scroll: { card: q.scrollTop, cardMax: q.scrollHeight - q.clientHeight, hintMax: hint.scrollHeight - hint.clientHeight },
      };
    });
    rows.push(Object.assign({ size: W + 'x' + H }, m));
    await ctx.close();
  }
  await browser.close();
  srv.close();
  console.log('size        hint box            reveal rest/end      vs lifeline  vs act   card/hint scroll');
  for (const r of rows) {
    if (r.err || r.none || r.nohint) console.log('  ' + r.size.padEnd(10) + ' not measurable ' + JSON.stringify(r));
    else
      console.log(
        '  ' + r.size.padEnd(10) + (r.hint.top + '..' + r.hint.bot).padEnd(20) +
          ('rest ' + r.restVsAns + ' / end ' + r.endVsAns).padEnd(22) + String(r.vsLfp).padEnd(13) + String(r.vsAct).padEnd(8) +
          r.scroll.card + '/' + r.scroll.cardMax + ' ' + r.scroll.hintMax,
      );
  }
  const bad = rows.filter((r) => !(r.vsAns <= 0.5 && r.vsLfp <= 0.5 && r.vsAct <= 0.5));
  ok('t595 the hint box intersects no footer row at any size (' + SIZES.length + ' sizes, longest hint, ' + bad.length + ' bad)', bad.length === 0);
  console.log(fails ? 'HINT UNDER THE FOOTER' : 'HINT CLEAR OF THE FOOTER');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t595 ' + (e && e.message ? e.message : e));
  process.exit(1);
});
