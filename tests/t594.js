// t594: the revealed answer must never sit under the act row (صح / غلط). This is the defect the owner hit on a real
// phone at 589x1300 with a picture question: the answer panel was drawn behind the green and red buttons, and only a
// sliver of the answer text showed between them. It was in 9.83 as well as in the live 9.78, and the gate could not
// see it because t592 and t570 both measure the answer ROW with the answer still hidden, which is the reveal button.
//
// The cause is geometry, not the footer: the revealed answer is a fixed bottom sheet (`.q .box.answer.rev`,
// src/css/41-board-question.css) at `bottom: calc(safe-area + 96px)`, so it reserves a fixed 96 px for whatever sits
// at the bottom of the screen. The act row does not sit at the bottom of the screen: it rides at the bottom of the
// card, and the card is vertically centred, so a taller card puts its bottom lower. A picture card ends about 143 px
// above the bottom and the sheet is drawn from 96 to 161 px, which is inside the act row.
//
// How it measures: the page's own embedded bank, the WORST picture question (the one with the longest question text
// among the picture questions, so the card is as tall as this defect ever gets), put into a board slot the app
// already has, opened with pick(), then the answer revealed the way play reveals it (S.cur.ans and S.cur.rev, then
// render()). It reads the drawn rectangles of `.box.answer.rev` and `.btns.act` and takes the true intersection.
// Zero or negative is a pass; any positive number of pixels is the answer under a control the player must press.
//
// Sizes: the six gated device sizes plus 393x867 and 360x800, because the owner's phone is one of those two and
// neither was gated. That is the reason this reached him.
//
// What it cannot prove: how the answer looks to a player, or a device font. It measures drawn geometry at rest.
//
//   node t594.js <absolute path to index.html> [bank.json]
//   FQ_T594_SIZES=390x844,393x867 node t594.js /tmp/w/new/dist/index.html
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
  console.log('usage: node t594.js <absolute path to index.html> [bank.json]');
  process.exit(2);
}
if (!path.isAbsolute(PAGE)) {
  console.log('FAIL t594 needs an absolute page path: a relative path can open a page nobody asked about');
  process.exit(1);
}
const SIZES = (process.env.FQ_T594_SIZES || '320x568,360x640,390x844,412x915,820x1180,915x412,393x867,360x800')
  .split(',')
  .map((s) => s.trim().split('x').map(Number));
console.log('page ' + crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex'));

// the worst picture question: longest text among the questions that carry two or more pictures
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
let worst = null;
for (const c of bank.cats)
  for (const lvl of ['easy', 'medium', 'hard'])
    for (const it of c[lvl] || [])
      if (it && it.q && it.a && it.imgs && it.imgs.length >= 2 && (!worst || it.q.length > worst.q.length)) worst = it;
if (!worst) {
  console.log('FAIL t594 the bank has no picture question, so this test has nothing to measure');
  process.exit(1);
}
console.log('worst picture question: ' + worst.q.length + ' chars, ' + worst.imgs.length + ' pictures');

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
    }, worst);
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
    await p.waitForTimeout(500);
    await p.evaluate(() => {
      S.cur.ans = true;
      S.cur.rev = 1;
      render();
    });
    await p.waitForTimeout(1200);
    const m = await p.evaluate(() => {
      const q = document.querySelector('.q.q2');
      if (!q) return { none: true };
      const ansEl = q.querySelector('.box.answer.rev, .box.answer');
      const actEl = q.querySelector('.btns.act');
      const lfpEl = q.querySelector('.lfp');
      if (!ansEl || !actEl) return { missing: true, hasAns: !!ansEl, hasAct: !!actEl };
      const a = ansEl.getBoundingClientRect(),
        t = actEl.getBoundingClientRect();
      const inter = Math.min(a.bottom, t.bottom) - Math.max(a.top, t.top);
      const l = lfpEl ? lfpEl.getBoundingClientRect() : null;
      const interL = l ? Math.min(a.bottom, l.bottom) - Math.max(a.top, l.top) : -999;
      return {
        ans: { top: +a.top.toFixed(1), bot: +a.bottom.toFixed(1), h: +a.height.toFixed(1) },
        act: { top: +t.top.toFixed(1), bot: +t.bottom.toFixed(1), h: +t.height.toFixed(1) },
        inter: +inter.toFixed(1),
        interL: +interL.toFixed(1),
        pics: (q.querySelectorAll('img.pic') || []).length,
      };
    });
    rows.push(Object.assign({ size: W + 'x' + H }, m));
    await ctx.close();
  }
  await browser.close();
  srv.close();
  console.log('size        answer box        act row           vs act   vs lifeline');
  for (const r of rows) {
    if (r.err) console.log('  ' + r.size.padEnd(10) + ' build failed: ' + r.err);
    else if (r.none || r.missing) console.log('  ' + r.size.padEnd(10) + ' not measurable ' + JSON.stringify(r));
    else
      console.log(
        '  ' +
          r.size.padEnd(10) +
          (r.ans.top + '..' + r.ans.bot).padEnd(18) +
          (r.act.top + '..' + r.act.bot).padEnd(18) +
          String(r.inter).padEnd(8) +
          r.interL,
      );
  }
  const bad = rows.filter((r) => !(r.inter <= 0.5) || !(r.interL <= 0.5));
  ok('t594 the revealed answer does not intersect the act row or the lifeline row at any size (' + SIZES.length + ' sizes, worst picture question, ' + bad.length + ' bad)', bad.length === 0);
  console.log(fails ? 'ANSWER UNDER THE ACT ROW' : 'ANSWER CLEAR OF THE ACT ROW');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t594 ' + (e && e.message ? e.message : e));
  process.exit(1);
});
