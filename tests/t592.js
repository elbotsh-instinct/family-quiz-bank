// t592: the whole-real-bank sweep. Counts, for every real question in the bank, whether a card that has to scroll
// hides any control: the answer button behind the lifeline row, or the lifeline row behind the action row.
//
// Why it exists: t591 measures one long hint at one size and it went green on 9.82 while 99 real questions at
// 320x568 still hid «أظهر الإجابة» behind the pinned lifeline row. A single fixture cannot see a bank. This test is
// the acceptance measure for 9.83 (one fixed footer, content scrolls above it, nothing covered), and it is written
// from the auditor's own script so the two numbers are the same number.
//
// How it measures: one game, two names, one card built through the app's own API (sample, start, pick(4,2)), the
// choices lifeline on, then for each bank question it writes the text and the choices into the card, calls the
// app's fitCard(), and reads three drawn boxes:
//   ansOver = answer button's bottom - lifeline row's top   > 0.5  -> the answer button is behind the lifeline row
//   rowOver = lifeline row's bottom - action row's top      > 0.5  -> the lifeline row is behind the action row
// Both counts must be zero at every size. The page must be served over http: it is a built single file that
// registers a service worker.
//
// What it cannot prove: a real phone's fonts or how a covered control looks to a player. It measures drawn geometry
// at rest, one question at a time, with the choices lifeline on. It does not scroll, so it cannot see a control that
// is only reachable by scrolling (that is not a defect: a control the player can scroll to is a control).
//
//   node t592.js <index.html> [bank.json]
//   FQ_SWEEP_SIZES=320x568,360x640 node t592.js <index.html>     (a subset, for a quick look)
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
const BANK = process.argv[3] || path.join(__dirname, 'fixtures', 'bank-pinned.json');
const SIZES = (process.env.FQ_SWEEP_SIZES || '320x568,360x640,390x844,412x915,820x1180,915x412')
  .split(',')
  .map((s) => s.trim().split('x').map(Number));
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5 + ' bank ' + path.basename(BANK));

const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const ITEMS = [];
for (const c of bank.cats)
  for (const lvl of ['easy', 'medium', 'hard'])
    for (const it of c[lvl] || [])
      if (it && it.q && it.ch && it.ch.length)
        ITEMS.push({ q: it.q, ch: it.ch, id: it.id, img: !!(it.imgs && it.imgs.length) });
console.log('questions with choices: ' + ITEMS.length);

const dir = path.dirname(path.resolve(PAGE));
const file = path.basename(PAGE);
const srv = http.createServer((req, res) => {
  const want = path.basename(decodeURIComponent(req.url.split('?')[0])) || file;
  const p = path.join(dir, want);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    res.writeHead(200, { 'content-type': want.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' });
    fs.createReadStream(p).pipe(res);
  } else {
    res.writeHead(404).end('no');
  }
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
    await p.waitForTimeout(1400);
    await p.evaluate(() => {
      window.__skipCount = 1;
      window.__beat = 1;
      S.names = ['فريق النجوم', 'الصقور'];
      sample();
      start();
    });
    await p.waitForTimeout(300);
    await p.evaluate(() => {
      S.bank[0][4][2] = Object.assign({}, S.bank[0][4][2], { q: 'تمهيد', ch: ['١', '٢', '٣', '٤'], a: '١' });
      S.used[0][4][2] = false;
      S.turn = 0;
      pick(4, 2);
    });
    for (let i = 0; i < 25; i++) {
      if (await p.evaluate(() => !!document.querySelector('.q.q2'))) break;
      await p.waitForTimeout(150);
    }
    await p.evaluate(() => {
      S.cur.halved = true;
      render();
    });
    await p.waitForTimeout(1500);
    // 9.86 (H9): one browser call per chunk, not one per size. A single call over the whole bank - 4,728 questions
    // with choices - runs past the harness's per-call deadline on a slow box, and the page then closes mid-sweep,
    // which reads as a red. Same questions, same three measurements, only the calls are smaller.
    const CHUNK = +(process.env.FQ_SWEEP_CHUNK || 500);
    let res = null;
    for (let i = 0; i < ITEMS.length; i += CHUNK) {
    const part = await p.evaluate((items) => {
      const q = document.querySelector('.q.q2');
      const txt = q.querySelector('.qtext'),
        chBox = q.querySelector('.ch');
      const row = q.querySelector('.lfp'),
        act = q.querySelector('.btns.act'),
        ans = q.querySelector('.btns.ansrow');
      const out = { n: 0, errs: 0, ans: [], row: [], unreach: [], card: null };
      // property (c): the last piece of real content must be able to come fully above the footer at full scroll.
      // No scrolling here: at max scroll every content box moves up by scrollHeight - clientHeight, and the footer
      // rows are sticky so they stay where they are. That is the same number a scroll would produce, measured once.
      const footer = ['.btns.ansrow', '.lfp', '.btns.act', '.qspacer'];
      const cr = q.getBoundingClientRect();
      out.card = { top: +cr.top.toFixed(2), h: +cr.height.toFixed(2), clientH: q.clientHeight };
      for (const it of items) {
        try {
          txt.textContent = it.q;
          const kids = [...chBox.children];
          for (let i = 0; i < kids.length; i++) kids[i].textContent = it.ch[i] != null ? it.ch[i] : '';
          fitCard();
          const rr = row.getBoundingClientRect(),
            ar = act.getBoundingClientRect(),
            sr = ans.getBoundingClientRect();
          const ansOver = +(sr.bottom - rr.top).toFixed(1);
          const rowOver = +(rr.bottom - ar.top).toFixed(1);
          if (ansOver > 0.5) out.ans.push({ id: it.id, len: it.q.length, over: ansOver });
          if (rowOver > 0.5) out.row.push({ id: it.id, len: it.q.length, over: rowOver });
          const maxScroll = Math.max(0, q.scrollHeight - q.clientHeight);
          let lastBot = 0;
          for (const el of q.children) {
            if (footer.some((sel) => el.matches(sel))) continue;
            if (!el.offsetHeight) continue;
            const b = el.getBoundingClientRect().bottom;
            if (b > lastBot) lastBot = b;
          }
          const unreach = +(lastBot - maxScroll - ar.top).toFixed(1);
          if (unreach > 0.5) out.unreach.push({ id: it.id, len: it.q.length, over: unreach });
          out.n++;
        } catch (e) {
          out.errs++;
        }
      }
      return out;
    }, ITEMS.slice(i, i + CHUNK));
    if (!res) res = part;
    else {
      res.n += part.n;
      res.errs += part.errs;
      res.ans.push(...part.ans);
      res.row.push(...part.row);
      res.unreach.push(...part.unreach);
    }
    }
    const worst = (a) => (a.length ? a.reduce((m, x) => (x.over > m.over ? x : m)) : null);
    const wa = worst(res.ans),
      wr = worst(res.row);
    const wu = worst(res.unreach);
    rows.push({ size: W + 'x' + H, n: res.n, errs: res.errs, ans: res.ans.length, row: res.row.length, unreach: res.unreach.length, wa, wr, wu });
    console.log(
      'INFO ' +
        W +
        'x' +
        H +
        ': ' +
        res.n +
        ' questions swept, card ' +
        JSON.stringify(res.card) +
        ', answer-hidden ' +
        res.ans.length +
        (wa ? ' (worst ' + wa.over + 'px on ' + wa.id + ' at ' + wa.len + ' chars)' : '') +
        ', lifeline-hidden ' +
        res.row.length +
        (wr ? ' (worst ' + wr.over + 'px on ' + wr.id + ' at ' + wr.len + ' chars)' : '') +
        ', unreachable-at-end ' +
        res.unreach.length +
        (wu ? ' (worst ' + wu.over + 'px on ' + wu.id + ' at ' + wu.len + ' chars)' : ''),
    );
    await ctx.close();
  }
  await browser.close();
  srv.close();
  const swept = rows.filter((r) => r.n === ITEMS.length && !r.errs);
  ok('every size swept the whole bank with no page error (' + swept.length + ' of ' + rows.length + ' sizes)', swept.length === rows.length);
  const badAns = rows.filter((r) => r.ans > 0);
  const badRow = rows.filter((r) => r.row > 0);
  ok(
    'no question hides the answer button behind the lifeline row at any size' +
      (badAns.length ? ': ' + badAns.map((r) => r.size + ' ' + r.ans).join(', ') : ''),
    badAns.length === 0,
  );
  ok(
    'no question hides the lifeline row behind the action row at any size' +
      (badRow.length ? ': ' + badRow.map((r) => r.size + ' ' + r.row).join(', ') : ''),
    badRow.length === 0,
  );
  const badUnreach = rows.filter((r) => r.unreach > 0);
  ok(
    'every piece of real content can be scrolled fully above the footer at any size' +
      (badUnreach.length ? ': ' + badUnreach.map((r) => r.size + ' ' + r.unreach).join(', ') : ''),
    badUnreach.length === 0,
  );
  console.log('SWEEP TABLE ' + JSON.stringify(rows));
  console.log(fails ? 'BANK SWEEP FAILED ' + fails : 'BANK SWEEP ZERO HIDDEN');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t592 crashed: ' + ((e && e.message) || e));
  srv.close();
  process.exit(1);
});
