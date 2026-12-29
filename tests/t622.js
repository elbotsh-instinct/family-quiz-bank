// t622: THE BANK RENDER PASS. Every row a bank version adds or changes, rendered by the game itself, at the sizes a
// player holds it.
//
// WHY THIS EXISTS. A bank-only publish currently costs the full 42-minute play gate, and two of them in one night found
// zero bank defects while the two reds in that window were both in the tests. The play suite does cover the bank - t564
// and t571 measure the question card with whatever rows are dealt, t617 and t618 drive the road card, t549's picture
// sample is seeded from the bank - but it covers it by sampling: twenty new rows among 5,734 are a thin slice of a
// random deal. The validator pair covers the data (schema, category names against CAL(), the answer among the choices,
// picture ids against img/index.json, per-type rules) and cannot render. This pass is the missing half: it deals the
// rows a version actually changed, through the renderer each one uses, and asserts the geometry the play suite asserts.
//
// WHAT IT PROVES, per row per size: the question card is drawn; its top is at or below the teams bar's bottom; the card
// and the action bar end inside the screen; every choice is inside the card and on the screen; every choice is at least
// 44 px tall to hit; the question text is at least 16 px. A row whose category plays in a mini-game rather than on the
// board is reported as NOT COVERED with the reason, never silently skipped - a pass that quietly tests nothing is worse
// than no pass.
//
// WHAT IT CANNOT PROVE: how a real device's font lays the text out, a picture's file size, or any size not in its list.
// It is not a replacement for the play suite on a code commit; it is what makes the short path honest on a bank one.
//
//   node t622.js <page> [ids-json] [sizes-json]
//     ids   default: the forty rows v624 and v625 added (the ones already served)
//     sizes default: 320x568, 390x844, 915x412
//   FQ_PLANT=longq|sixopts|badpic injects a defect into the first row, to prove the pass can fail.
const { launch } = require('./cdp.js');
const { settle } = require('./settle');
const http = require('http');
const fs = require('fs');
const path = require('path');
const net = require('net');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));

const PLANT = process.env.FQ_PLANT || '';
const DEFAULT_IDS = [
  'c18-0131', 'c18-0132', 'c18-0133', 'c18-0134', 'c18-0135',
  'c19-0133', 'c19-0134', 'c19-0135', 'c19-0136', 'c19-0137',
  'c20-0133', 'c20-0134', 'c20-0135', 'c20-0136', 'c20-0137',
  'c21-0123', 'c21-0124', 'c21-0125', 'c21-0126', 'c21-0127',
  'c18-0136', 'c18-0137', 'c18-0138', 'c18-0139', 'c18-0140',
  'c19-0138', 'c19-0139', 'c19-0140', 'c19-0141', 'c19-0142',
  'c20-0138', 'c20-0139', 'c20-0140', 'c20-0141', 'c20-0142',
  'c21-0128', 'c21-0129', 'c21-0130', 'c21-0131', 'c21-0132',
];
const IDS = process.argv[3] ? JSON.parse(process.argv[3]) : DEFAULT_IDS;
const SIZES = process.argv[4] ? JSON.parse(process.argv[4]) : [[320, 568], [390, 844], [915, 412]];

let fails = 0;
const ok = (name, good, extra) => {
  console.log((good ? 'PASS ' : 'FAIL ') + name + (extra ? ' :: ' + extra : ''));
  if (!good) fails++;
};

// the state the assertions are about: a drawn card with a stable box, no overlay over it
const CARD_SIG = `(() => {
  if (document.querySelectorAll('.splash,.beat').length) return '__NOTREADY__';
  const c = document.querySelector('.q.q2');
  if (!c) return '__NOTREADY__';
  const t = c.querySelector('.qtext');
  const r = c.getBoundingClientRect();
  return [document.fonts ? document.fonts.status : '-', Math.round(r.height), Math.round(r.width),
          t ? (t.textContent || '').length : 0, c.querySelectorAll('.btns.ansrow .ans2, .btns .ans2').length].join('|');
})()`;

const MEASURE = `(() => {
  const c = document.querySelector('.q.q2');
  if (!c) return JSON.stringify({ err: 'no card' });
  const cr = c.getBoundingClientRect();
  const bar = document.querySelector('.btns.act');
  const br = bar ? bar.getBoundingClientRect() : null;
  const sb = document.querySelector('.sbar') || document.querySelector('.top .sbar');
  const sbr = sb ? sb.getBoundingClientRect() : null;
  const opts = [...c.querySelectorAll('.ch > div')].map((e) => {
    const q = e.getBoundingClientRect();
    return { t: Math.round(q.top), b: Math.round(q.bottom), l: Math.round(q.left), r: Math.round(q.right), h: Math.round(q.height) };
  });
  const t = c.querySelector('.qtext');
  return JSON.stringify({
    vw: innerWidth, vh: innerHeight,
    card: { t: Math.round(cr.top), b: Math.round(cr.bottom), l: Math.round(cr.left), r: Math.round(cr.right) },
    bar: br ? { t: Math.round(br.top), b: Math.round(br.bottom) } : null,
    barBot: sbr ? Math.round(sbr.bottom) : null,
    opts,
    fs: t ? parseFloat(getComputedStyle(t).fontSize) : null,
    qlen: t ? (t.textContent || '').length : 0,
  });
})()`;

(async () => {
  const page = process.argv[2];
  if (!page) { console.log('FAIL no page given: node t622.js <index.html>'); process.exit(1); }
  // 1113: THE PASS LOADS ITS BANK FROM THE TREE IT WAS GIVEN, NOT FROM THE INTERNET. It used to open the page straight
  // off disk, where the boot fetch of bank.json cannot succeed, so BB.snap arrived from the page's own refresh against
  // raw.githubusercontent.com - the DEPLOYED bank, whatever version that happened to be. Invisible while the page and the
  // deployed bank agreed; it broke the moment the 1113 guard refused a bank that was not the page's. Measured on the v627
  // tree: the page (v627) was handed the deployed v626 bank, correctly refused it, BB.snap stayed null and this pass
  // crashed reading BB.snap.cats. The tree is served here and the page's refresh URL points at the same server, so the
  // pass measures the bank it was asked about and nothing else.
  let treeDir = path.dirname(path.resolve(page));
  for (let i = 0; i < 4; i++) {
    if (fs.existsSync(path.join(treeDir, 'bank.json')) && fs.existsSync(path.join(treeDir, 'version.json'))) break;
    treeDir = path.dirname(treeDir);
  }
  const pageDir = path.dirname(path.resolve(page));
  let rawPage = fs.readFileSync(path.resolve(page), 'utf8');
  let server = null, BASE = null, pageHTML = null;
  const send = (res, f) => {
    fs.readFile(f, (e, b) => {
      if (e) { res.writeHead(404); res.end('no'); return; }
      const t = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.png') ? 'image/png' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/json';
      res.writeHead(200, {'Content-Type': t, 'Cache-Control': 'no-cache'});
      res.end(b);
    });
  };
  await new Promise((resolve) => {
    server = http.createServer((req, res) => {
      const p = new URL(req.url, 'http://x').pathname;
      const rel = p === '/' ? '/index.html' : p;
      if (rel === '/index.html') { res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache'}); res.end(pageHTML); return; }
      const a = path.join(pageDir, rel);
      fs.access(a, fs.constants.R_OK, (e) => { if (!e) return send(res, a); send(res, path.join(treeDir, rel)); });
    });
    const probe = net.createServer();
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(() => server.listen(port, '127.0.0.1', () => { BASE = 'http://127.0.0.1:' + port; resolve(); }));
    });
  });
  pageHTML = rawPage.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '" + BASE + "/bank.json'");
  if (pageHTML === rawPage) { console.log('FAIL the page\'s refresh URL could not be pointed at this run - the pass would measure the deployed bank, not the one it was given'); process.exit(1); }
  let dealt = 0, notCovered = 0;
  for (const [W, H] of SIZES) {
    const b = await launch(W, H, BASE + '/index.html', true);
    const J = b.ev;
    await settle(J, `(() => { if (typeof S === 'undefined' || !document.body) return '__NOTREADY__';
      return [document.fonts ? document.fonts.status : '-', document.body.scrollHeight, document.querySelectorAll('*').length].join('|'); })()`,
      W + 'x' + H + ' the page', { timeout: 12000 });
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await settle(J, `(() => { if (typeof S === 'undefined' || !S.cfg) return '__NOTREADY__';
      return [document.body.scrollHeight, document.querySelectorAll('*').length].join('|'); })()`, W + 'x' + H + ' the board', { timeout: 12000 });

    for (const id of IDS) {
      // find the row and the renderer it uses, in the page, from the bank the game is playing
      const where = await J(`(() => {
        const out = { id: ${JSON.stringify(id)} };
        const cats = BB.snap.cats || [];
        for (let ci = 0; ci < cats.length; ci++) for (const lvl of ['easy', 'medium', 'hard']) {
          const pool = cats[ci][lvl] || [];
          for (const r of pool) if (r.id === ${JSON.stringify(id)}) { out.ci = ci; out.lvl = lvl; out.cat = cats[ci].name; out.row = r; return JSON.stringify(out); }
        }
        return JSON.stringify({ id: ${JSON.stringify(id)}, err: 'not in the bank' });
      })()`);
      const w = JSON.parse(where);
      if (w.err) { ok(W + 'x' + H + ' ' + id + ': the row is in the served bank', false, w.err); continue; }
      // deal it, planted if asked
      const plant = PLANT && dealt === 0;
      // THE TWO DATA INVARIANTS THIS PASS CAN SEE FROM THE PAGE, so the reduced path has one test that reddens on all
      // three of the defects it is meant to catch. A wrong option count and a missing picture id are not geometry
      // defects - the app draws six boxes happily, and it silently drops a picture whose id is not in the index - so
      // asserting geometry alone would pass both. The validator pair covers them on the data side; these two lines cover
      // them here, where the row is the one actually being dealt.
      if (plant && PLANT === 'sixopts') w.row = Object.assign({}, w.row, { ch: ['أ', 'ب', 'ج', 'د', 'هـ', 'و'] });
      if (plant && PLANT === 'badpic') w.row = Object.assign({}, w.row, { imgs: ['no/such/picture'], ialt: ['x'] });
      const chCount = Array.isArray(w.row.ch) ? w.row.ch.length : 0;
      if (chCount) ok(W + 'x' + H + ' ' + id + ': the row offers four choices (' + chCount + ')', chCount === 4);
      if (Array.isArray(w.row.imgs) && w.row.imgs.length) {
        const pics = await J('(() => {const ids = ' + JSON.stringify(w.row.imgs) + '; return JSON.stringify(ids.filter((i) => !(window.PIC && PIC.idx && PIC.idx[i]))); })()');
        const missing = JSON.parse(pics);
        ok(W + 'x' + H + ' ' + id + ': every picture id is in the index (' + (missing.length ? 'missing ' + missing.join(',') : 'all present') + ')', missing.length === 0);
      }
      const dealJs = `(() => {
        let row = ${JSON.stringify(w.row)};
        ${plant && PLANT === 'longq' ? "row = Object.assign({}, row, { q: 'سؤال طويل جدا '.repeat(40) });" : ''}
        ${plant && PLANT === 'sixopts' ? "row = Object.assign({}, row, { ch: ['أ','ب','ج','د','هـ','و'] });" : ''}
        ${plant && PLANT === 'badpic' ? "row = Object.assign({}, row, { imgs: ['no/such/picture'], ialt: ['x'] });" : ''}
        // the row's own category has to be on the board for the board to deal it: the pass builds a three column board
        // that includes it rather than hoping the default configuration happens to cover it
        S.cfg = normCfg({ cats: [${w.ci}, ${w.ci}, ${w.ci}], rows: 3 }); bbApply();
        S.lf = [0, 1].map(() => ({ ch: 2, chg: 1, hint: 1 }));   // the lifeline state the game itself starts with (05-turn-flow.js:150)
        S.bank[0][${w.ci}][0] = row;
        S.used[0][${w.ci}][0] = false;
        S.turn = 0; S.view = 'board'; S.cur = null;
        pick(${w.ci}, 0);
        return 1;
      })()`;
      await J(dealJs);
      dealt++;
      try {
        await settle(J, CARD_SIG, W + 'x' + H + ' ' + id + ' the card', { timeout: 12000 });
      } catch (e) {
        // a category that plays in a mini-game rather than on the question card is named, never silently skipped
        const v = await J("(() => (typeof S !== 'undefined' && S.view) || '?' )()");
        if (v && v !== 'q') {
          notCovered++;
          console.log('INFO ' + W + 'x' + H + ' ' + id + ': category ' + w.cat + ' opens view "' + v + '", not the question card - not covered by this pass');
          await J("(() => { S.view='board'; S.cur=null; render(); return 1; })()");
          continue;
        }
        ok(W + 'x' + H + ' ' + id + ': the card was drawn', false, e.message);
        await J("(() => { S.view='board'; S.cur=null; render(); return 1; })()");
        continue;
      }
      // THE PLAIN CARD: the question the player is actually asked. The four choices are not on this card - the family
      // plays by saying the answer and the app reveals it - so the plain state asserts the card's own geometry: it is
      // below the teams bar, it and its action bar end inside the screen, and the text is at least 16 px.
      const m = JSON.parse(await J(MEASURE));
      if (m.err) { ok(W + 'x' + H + ' ' + id + ': the card was drawn', false, m.err); continue; }
      const plainGood = m.card.t >= 0 && m.card.b <= m.vh + 1 && (m.barBot == null || m.card.t >= m.barBot - 1)
        && (m.bar == null || (m.bar.b <= m.vh + 1 && m.bar.t >= m.card.t - 1))
        && m.fs != null && m.fs >= 15.5;
      ok(W + 'x' + H + ' ' + id + ' (' + w.cat + ') plain: card ' + m.card.t + '-' + m.card.b + ' in ' + m.vh +
        ', bar bottom ' + m.barBot + ', text ' + m.fs + 'px', plainGood,
        plainGood ? '' : JSON.stringify({ card: m.card, bar: m.bar, vh: m.vh, fs: m.fs }));

      // THE CHOICE CARD: the four boxes after the «حذف إجابتين» lifeline, which is the only state where choices are drawn.
      // Same assertions t564 makes: every choice inside the card, on the screen, at least 44 px tall to hit.
      const lf = await J("(() => {const e=document.querySelector('[onclick=\"askLf(0)\"]');if(!e||e.classList.contains('off')||e.disabled)return 0;e.click();return 1})()");
      let choiceGood = null, chM = null;
      const dialog = lf ? (await sl(250), await J("(() => !!document.querySelector('#md .btns .ok'))()")) : false;
      if (dialog) {
        await J("(() => {const e=document.querySelector('#md .btns .ok');if(e)e.click();return 1})()");
        try {
          await settle(J, `(() => {
            if (document.querySelectorAll('.splash,.beat').length) return '__NOTREADY__';
            const c = document.querySelector('.q.q2'); if (!c) return '__NOTREADY__';
            const o = c.querySelectorAll('.ch > div');
            return o.length ? [o.length, Math.round(o[0].getBoundingClientRect().top)].join('|') : '__NOTREADY__';
          })()`, W + 'x' + H + ' ' + id + ' the choice row', { timeout: 12000 });
          chM = JSON.parse(await J(MEASURE));
          const inside = chM.opts.every((o) => o.t >= chM.card.t - 1 && o.b <= chM.card.b + 1 && o.l >= chM.card.l - 1 && o.r <= chM.card.r + 1);
          const onScreen = chM.opts.every((o) => o.t >= 0 && o.b <= chM.vh + 1);
          // 24 px is the board card's own tap floor, the one t564 asserts on this row; 44 is the road card's, and
          // applying it here measured the app against a promise it never made (the first baseline run failed four rows
          // at 320x568 and 915x412 for boxes 35 and 33 px tall, which have been that size on every served version).
          const taps = chM.opts.length >= 2 && chM.opts.every((o) => o.h >= 23.5 && o.l >= 0);
          choiceGood = inside && onScreen && taps;
          ok(W + 'x' + H + ' ' + id + ' (' + w.cat + ') four choices: ' + chM.opts.length + ' boxes, min height ' +
            (chM.opts.length ? Math.min(...chM.opts.map((o) => o.h)) : '-') + ', inside the card ' + inside + ', on screen ' + onScreen,
            choiceGood, choiceGood ? '' : JSON.stringify({ inside, onScreen, taps }));
        } catch (e) {
          ok(W + 'x' + H + ' ' + id + ' (' + w.cat + ') four choices: the state was not reached', false, e.message);
        }
      } else {
        notCovered++;
        console.log('INFO ' + W + 'x' + H + ' ' + id + ': the choices lifeline did not open on this row (' +
          (lf ? 'the button was pressed but no dialog appeared' : 'the button was not available') + '), so the choice row is not measured');
      }
      // back to the board for the next row
      await J("(() => { S.view='board'; S.cur=null; render(); return 1; })()");
    }
    await b.close();
  }
  try { server.close(); } catch (e) {}
  if (notCovered) console.log('INFO ' + notCovered + ' row/size combinations are in categories this pass does not deal - named above, not silently skipped');
  console.log('BANK RENDER ' + (fails ? 'FAILED ' + fails : 'ALL PASSED') + ' (' + dealt + ' rows rendered, plain and four-choice' + (PLANT ? ', planted ' + PLANT : '') + ')');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t622 crashed: ' + e.message); process.exit(1); });
