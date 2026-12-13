// t596: a tap on «اظهر الإجابة» during the category splash must not be swallowed. The owner pressed it on the second
// team's question, nothing happened, no answer ever appeared, and the only way past the card was «غلط».
//
// The cause: the splash (.csp) covers the card for about a second and took the tap, so the press never reached the
// button; and even if it had, toggleAns() returns early while the splash is up. The fix does both halves: the splash
// no longer takes taps, and toggleAns() queues the press and runs it the moment the count clears.
//
// How it measures: the player's path with the real countdown running (no __skipCount), a real mouse press on the
// button's own centre as soon as the card is up, then a wait past the splash. Both teams are walked, because the
// owner saw it on the second team and a test that only walks team one would not have caught it.
//
//   node t596.js <absolute path to index.html>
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
if (!PAGE) {
  console.log('usage: node t596.js <absolute path to index.html>');
  process.exit(2);
}
if (!path.isAbsolute(PAGE)) {
  console.log('FAIL t596 needs an absolute page path');
  process.exit(1);
}
console.log('page ' + crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex'));
const dir = path.dirname(path.resolve(PAGE));
const file = path.basename(PAGE);
const srv = http.createServer((req, res) => {
  const want = path.basename(decodeURIComponent(req.url.split('?')[0])) || file;
  const p = path.join(dir, want);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    res.writeHead(200);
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
  const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await b.newContext({ viewport: { width: 393, height: 867 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', () => {});
  await p.goto(url, { waitUntil: 'load', timeout: 60000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    S.names = ['فريق النجوم', 'الصقور'];
    sample();
    start();
  });
  await p.waitForTimeout(1300);
  const rows = [];
  for (const turn of [0, 1]) {
    const tile = await p.$('.board .tile:not(.used)');
    if (!tile) {
      rows.push({ turn: turn, note: 'no tile' });
      continue;
    }
    await tile.click();
    await p.waitForTimeout(350); // the splash is up
    const before = await p.evaluate(() => ({
      SPL: typeof SPL !== 'undefined' ? SPL : null,
      btn: !!document.querySelector('.btns.ansrow button'),
      team: S.turn,
    }));
    const btn = await p.$('.btns.ansrow button');
    if (btn) {
      const bx = await btn.boundingBox();
      await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
    }
    await p.waitForTimeout(3200);
    const after = await p.evaluate(() => ({
      ans: S.cur ? S.cur.ans : null,
      sheet: !!document.querySelector('.box.answer.rev'),
    }));
    rows.push({ turn: turn, team: before.team, SPLatPress: before.SPL, pressed: !!btn, ans: after.ans, sheet: after.sheet });
    await p.evaluate(() => {
      award();
    });
    await p.waitForTimeout(900);
  }
  console.log(JSON.stringify(rows));
  const bad = rows.filter((r) => r.note || !r.pressed || !(r.ans === true && r.sheet === true));
  ok('t596 a press on «اظهر الإجابة» during the splash still reveals the answer, on both teams (' + rows.length + ' turns, ' + bad.length + ' bad)', bad.length === 0);
  console.log(fails ? 'REVEAL SWALLOWED BY THE SPLASH' : 'REVEAL SURVIVES THE SPLASH');
  await b.close();
  srv.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t596 ' + (e && e.message ? e.message : e));
  process.exit(1);
});
