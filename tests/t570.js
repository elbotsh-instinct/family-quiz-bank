// t570: the card's two promises about its scrolling, on cards built the way play builds them.
//
// This replaces t570's old number (a ceiling of 35 px of qOver overflow at 320x568). That number was calibrated on an
// instrument that counted a sticky row's painted place as content, so it moved when the footer changed and said
// nothing about what a player sees. What is measured now are two properties that cannot be gamed:
//
//   (b) THE CUE IS HONEST, both ways: the card carries the .qmore class and draws its ▾ iff real content sits below
//       the visible area. On a card that fits the cue must be off, on a card that scrolls it must be on at rest, and
//       at the end of the scroll it must be off again.
//   (c) EVERYTHING IS REACHABLE: at the end of the scroll the last piece of real content sits fully above the
//       footer, so nothing is permanently under it. This is the property that caught the 6.1 px at 320x568 that a
//       drawn band of 132 px against a 126 px flow reserve left under the answer row.
//
// Property (a), no control covered at rest, is the whole-bank sweep in t592; it is not repeated here.
//
// HOW THE CARDS ARE BUILT, and this is the point of the file: through the app's own path. The question goes into the
// bank entry, then pick() builds the card with it and render() lays it out, exactly as a turn does. t592 swaps text
// into a card that was built with a placeholder, which is fast enough for 4,728 questions and fine for measuring
// occlusion, but it is not a state that occurs in play: its card is 373 px tall where a real one is 450, and it
// reported this defect as zero on the very build that had it.
//
//   node t570.js <index.html> [bank.json]
//   FQ_T570_SIZES=320x568 node t570.js <index.html>        (a subset, for a quick look)
//   FQ_T570_COUNT=24 node t570.js <index.html>             (how many of the longest questions to walk)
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
const SIZES = (process.env.FQ_T570_SIZES || '320x568,360x640,390x844,412x915,820x1180,915x412')
  .split(',')
  .map((s) => s.trim().split('x').map(Number));
const COUNT = +(process.env.FQ_T570_COUNT || 12);
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5 + ' bank ' + path.basename(BANK));

const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const items = [];
for (const c of bank.cats)
  for (const lvl of ['easy', 'medium', 'hard'])
    for (const it of c[lvl] || []) if (it && it.q && it.ch && it.ch.length) items.push({ q: it.q, ch: it.ch, id: it.id });
// the longest questions are the ones that scroll, so they are the ones that can hide or strand anything
items.sort((a, b) => b.q.length - a.q.length);
const QS = items.slice(0, COUNT);
// and one short question for the "a card that fits must not show the cue" half of (b)
const SHORT = items.filter((x) => x.q.length < 45).slice(0, 2);

const dir = path.dirname(path.resolve(PAGE));
const file = path.basename(PAGE);
const srv = http.createServer((req, res) => {
  const want = path.basename(decodeURIComponent(req.url.split('?')[0])) || file;
  const p = path.join(dir, want);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    fs.createReadStream(p).pipe(res);
  } else res.writeHead(404).end('no');
});

let fails = 0;
const ok = (n, c) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fails++;
};

const BUILD = (a) => {
  // the app's own path: the question is in the bank before the card is picked
  const c = S.bank[0][4][2];
  S.bank[0][4][2] = Object.assign({}, c, { q: a.t, ch: a.c, a: a.c[1] });
  S.used[0][4][2] = false;
  S.turn = 0;
  pick(4, 2);
};
const READ = () => {
  const q = document.querySelector('.q.q2');
  const cs = getComputedStyle(q, '::after');
  const ans = q.querySelector('.btns.ansrow').getBoundingClientRect();
  const footer = ['.btns.ansrow', '.lfp', '.btns.act', '.qspacer'];
  let lastBot = 0;
  for (const el of q.children) {
    if (footer.some((sel) => el.matches(sel))) continue;
    if (!el.offsetHeight) continue;
    const b = el.getBoundingClientRect().bottom;
    if (b > lastBot) lastBot = b;
  }
  return {
    qmore: q.classList.contains('qmore'),
    cue: cs.content,
    // the app's own threshold: qScrollCue lights the cue only when more than 6 px is below, so a card that hides
    // 4 px is a card the app means to show without a cue and the assertion has to agree with it.
    scrollable: Math.max(0, q.scrollHeight - q.clientHeight) > 6,
    scrollTop: q.scrollTop,
    maxScroll: Math.max(0, q.scrollHeight - q.clientHeight),
    lastBot: +lastBot.toFixed(1),
    footerTop: +ans.top.toFixed(1),
    cardH: q.clientHeight,
  };
};

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const browser = await pw.chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const bad = { cueMissing: [], cueStale: [], stranded: [] };
  const cueOnFitting = [];
  let walked = 0;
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
    const build = async (it) => {
      await p.evaluate(BUILD, { t: it.q, c: it.ch });
      for (let i = 0; i < 30; i++) {
        if (await p.evaluate(() => !!document.querySelector('.q.q2'))) break;
        await p.waitForTimeout(100);
      }
      await p.evaluate(() => {
        S.cur.halved = true;
        render();
      });
      await p.waitForTimeout(1100); // the cue is refreshed on render, on a rAF and on a 600 ms timer
    };
    for (const it of QS) {
      await build(it);
      const rest = await p.evaluate(READ);
      walked++;
      // (b) at rest: a card that scrolls must show the cue, a card that fits must not
      if (rest.scrollable && !(rest.qmore && rest.cue !== 'none'))
        bad.cueMissing.push(`${W}x${H} ${it.id} (scrolls ${rest.maxScroll}px, qmore ${rest.qmore}, cue ${rest.cue})`);
      if (!rest.scrollable && rest.qmore) cueOnFitting.push(`${W}x${H} ${it.id} (fits, cue on)`);
      // (c) at the end of the scroll: the last real content must sit at or above the footer's top
      const end = await p.evaluate(() => {
        const q = document.querySelector('.q.q2');
        q.scrollTop = q.scrollHeight;
        return null;
      });
      await p.waitForTimeout(120);
      const at = await p.evaluate(READ);
      const over = +(at.lastBot - at.footerTop).toFixed(1);
      if (over > 0.5) bad.stranded.push(`${W}x${H} ${it.id} (${over}px under the footer at full scroll)`);
      // (b) at the end: nothing is below, so the cue must be off
      if (at.qmore) bad.cueStale.push(`${W}x${H} ${it.id} (cue still on at the end)`);
    }
    for (const it of SHORT) {
      await build(it);
      const r = await p.evaluate(READ);
      if (r.qmore && !r.scrollable) cueOnFitting.push(`${W}x${H} ${it.id} (short question, cue on)`);
    }
    console.log(`INFO ${W}x${H}: ${QS.length} longest questions + ${SHORT.length} short ones walked`);
    await ctx.close();
  }
  await browser.close();
  srv.close();
  ok('every card that scrolls shows its ▾ cue at rest, and every card that fits does not' + (bad.cueMissing.length ? ': ' + bad.cueMissing.join('; ') : '') + (cueOnFitting.length ? '; cue on a card that fits: ' + cueOnFitting.join('; ') : ''), bad.cueMissing.length === 0 && cueOnFitting.length === 0);
  ok('the cue is off at the end of the scroll, where nothing is below' + (bad.cueStale.length ? ': ' + bad.cueStale.join('; ') : ''), bad.cueStale.length === 0);
  ok('at the end of the scroll the last real content sits fully above the footer' + (bad.stranded.length ? ': ' + bad.stranded.join('; ') : ''), bad.stranded.length === 0);
  console.log('WALKED ' + walked + ' cards on ' + SIZES.length + ' sizes');
  console.log(fails ? 'CUE AND REACH FAILED ' + fails : 'CUE AND REACH ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t570 crashed: ' + ((e && e.message) || e));
  srv.close();
  process.exit(1);
});
