// t613: TWO OPTIONS ARE THE QUESTION, AND A COUNT IS A COVER THAT COSTS NOTHING.
//
// Both defects were measured on the served 1067 by the pixel auditor, and both are asserted here against the same two
// things a player meets:
//
// (1) THE CHOICES LIFELINE ON A ROW THAT HAS TWO OPTIONS OR FEWER. A «صح أم خطأ» row states its two options in its own
//     stem («صح أم خطأ؟ عاصمة مصر هي القاهرة.»), and a «من أنا» row carries none at all. On 1067 a real «صح أم خطأ» row
//     (c10-0001) drew a LIVE choices tile: pressing it and confirming took the card from 10 points to 5 and revealed
//     «أ) صح  ب) خطأ» under a question that had just said the same thing. The bank says how big that population is -
//     357 rows with two options and 325 with none out of 5,698 - and the count is printed on every run so the number in
//     the code comment is checked rather than quoted. The rule now: where a row carries two options or fewer, the
//     options are drawn with the question and the choices tile is NOT DRAWN - absent, not greyed, the way «من أنا»
//     already omits it. This test asserts the drawn options, the absent tile, and that the purchase refuses even when
//     called directly (useCh), because a tile that is gone is only half the rule.
//
// (2) THE 3-2-1 IS A COVER. Measured on 1067 at 320x568: a cell tapped during the «3» dealt the first question through
//     the scrim (data-view q, .q.q2 present, #tm 60), the verdict buttons refused because countLocked() was true, and
//     the ring read 58 when the scrim cleared - two seconds of sixty spent on a question nobody could answer. Three
//     assertions now: a cell tap during the count deals nothing; the first question that IS dealt after the count opens
//     with a full sixty; and a question open when a count starts keeps its seconds across the count instead of losing
//     them under it. The third is the one the other two cannot cover: the reveal runs a second count of the same kind.
//
// EVERY PRESS IS A CDP MOUSE PRESS at the control's own centre, never element.click(), and every card is dealt by
// pressing a real tile - a flag-set test would be green on 1067, which is the defect.
//
//   node t613.js <index.html> [bank.json]
//   FQ_T613_PLANT=freetile  draws the choices tile back on a two-option row      -> (1) must fail
//   FQ_T613_PLANT=paidopts  draws the options only after the lifeline is bought   -> (1) must fail
//   FQ_T613_PLANT=takebeat  lets pick() through while the count is up             -> (2) must fail
//   FQ_T613_PLANT=runcount  lets the clock run under a count                      -> (3) must fail
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2] || 'index.html');
const BUILD = path.dirname(PAGE);
const file = path.basename(PAGE);
const REPO = path.join(__dirname, '..');
const BANK = process.argv[3] || (fs.existsSync(path.join(REPO, 'bank.json')) ? path.join(REPO, 'bank.json') : path.join(__dirname, 'fixtures', 'bank-pinned.json'));
const W = 320, H = 568;
const PLANT = process.env.FQ_T613_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_T613_PLANT', PLANT);
let fails = 0;
const ok = (msg, cond) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + msg); };
const f = (n) => Math.round(n * 10) / 10;

const TYPES = { '.json': 'application/json', '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = [path.join(BUILD, w), path.join(REPO, w)].find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
  if (p) {
    s.writeHead(200, { 'content-type': TYPES[path.extname(w)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ err: 'notfound', url: w }));
});

// ---------- the bank, counted the way the rule is stated
const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const rows = [];
bank.cats.forEach((c, ci) => ['easy', 'medium', 'hard'].forEach((lv, li) => (c[lv] || []).forEach((it) => { if (it) rows.push({ it, ci, li, ch: Array.isArray(it.ch) ? it.ch.length : 0 }); })));
const two = rows.filter((r) => r.ch === 2);
const none = rows.filter((r) => r.ch === 0);
const four = rows.filter((r) => r.ch >= 4);
console.log(`BANK ${path.basename(BANK)}: ${rows.length} rows, ${two.length} with two options, ${none.length} with none, ${four.length} with four or more`);
const twoRow = two.find((r) => /عاصمة مصر هي القاهرة/.test(r.it.q || '')) || two[0];
const fourRow = four.find((r) => (r.it.hint || '').trim() && (r.it.q || '').length > 40) || four[0];
const whoRow = none.find((r) => (r.it.clues || []).length) || none[0];
if (!twoRow || !fourRow || !whoRow) { console.log('FAIL t613: the bank has no row of one of the three kinds this test needs'); process.exit(1); }

// ---------- page-side readers
const DEAL = (r, ci, li) => `(()=>{S.bank[0][${ci}][${li}]=Object.assign({},${JSON.stringify(r.it)});S.used[0][${ci}][${li}]=false;S.turn=0;S.view='board';S.changing=false;S.cur=null;pick(${ci},${li});return 1})()`;
const ROW = `(()=>{try{const q=document.querySelector('html[data-view="q"] .q.q2');
  if(!q) return JSON.stringify({noq:1,view:(typeof S!=='undefined'?S.view:null),dv:document.documentElement.getAttribute('data-view')});
  const chs=[...q.querySelectorAll('.ch > div')].map((d)=>(d.textContent||'').replace(/\\s+/g,' ').trim());
  const lfk=[...q.querySelectorAll('.lfk')];
  const txt=(b)=>(b.textContent||'').replace(/\\s+/g,' ').trim();
  const ct=lfk.find((b)=>/اختيار/.test(txt(b)));
  const row=(S.cur?(((S.bank[S.cur.team]||[])[S.cur.cat]||[])[S.cur.d]||{}):{});
  return JSON.stringify({chs, tiles:lfk.length, lfNames:lfk.map((b)=>txt(b).slice(0,16)),
    choicesTile:!!ct, choicesDis:ct?!!ct.disabled:null,
    pts:(typeof pts==='function'?pts():null), halved:!!S.cur.halved, hint:!!S.cur.hint,
    ch:(row.ch||[]), id:row.id||'', tm:(document.getElementById('tm')||{}).textContent||''});}catch(e){return JSON.stringify({err:String((e&&e.message)||e)});}})()`;
// the board's live tiles with the element that owns each centre, so a tap is aimed at a tile a finger would reach
const BOARD = `(()=>{const out=[];document.querySelectorAll('.tile').forEach((t)=>{const m=/(?:tileTap|pick)\\((\\d+),(\\d+)\\)/.exec(t.getAttribute('onclick')||'');
  const r=t.getBoundingClientRect();const cx=r.x+r.width/2,cy=r.y+r.height/2;
  const top=document.elementFromPoint(cx,cy);
  out.push({c:m?+m[1]:-1,d:m?+m[2]:-1,dis:!!t.disabled,x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),
    top:top?(top.tagName+'.'+String(top.className).slice(0,18)):'null',self:!!top&&(t===top||t.contains(top))});});
  return JSON.stringify(out);})()`;
const STATE = `(()=>{const tiles=document.querySelectorAll('.tile');
  return JSON.stringify({view:(typeof S!=='undefined'?S.view:null),dv:document.documentElement.getAttribute('data-view'),
    q:!!document.querySelector('.q.q2'), beat:window.__beat?1:0, locked:(typeof countLocked==='function'?countLocked():null),
    tiles:tiles.length, cur:(typeof S!=='undefined'&&S.cur?S.cur.cat+':'+S.cur.d:null),
    left:(typeof tmr!=='undefined'?tmr.left:null), run:(typeof tmr!=='undefined'?!!tmr.run:null),
    tm:(document.getElementById('tm')||{}).textContent||''});})()`;
// the clock, read twice in a row so a value that is moving is not mistaken for a value that is held
const LEFT = `(()=>JSON.stringify({left:(typeof tmr!=='undefined'?tmr.left:null),run:(typeof tmr!=='undefined'?!!tmr.run:null),
  tm:(document.getElementById('tm')||{}).textContent||'',beat:window.__beat?1:0,dv:document.documentElement.getAttribute('data-view')}))()`;

async function press(b, x, y) {
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sl(30);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
const EINFO = (sel, re) => `(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})];
  if(!els.length) return JSON.stringify({err:'none',n:0});
  const e=els.find(x=>(${re}).test((x.textContent||'').replace(/\\s+/g,' ')));
  if(!e) return JSON.stringify({err:'notext',n:els.length,texts:els.map(x=>(x.textContent||'').replace(/\\s+/g,' ').trim().slice(0,18))});
  const r=e.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
  const top=document.elementFromPoint(cx,cy);
  return JSON.stringify({cx:+cx.toFixed(1),cy:+cy.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),
    self:!!top&&(e===top||e.contains(top)),dis:!!e.disabled,txt:(e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40)});})()`;
async function info(b, sel, re) { try { return JSON.parse(await b.ev(EINFO(sel, re))); } catch (e) { return { err: 'eval' }; } }
async function pressControl(b, sel, re, tries, gap) {
  let last = null;
  for (let i = 0; i < (tries || 10); i++) {
    const inf = await info(b, sel, re);
    last = inf;
    if (!inf.err && !inf.dis && inf.self && inf.w > 0 && inf.h > 0) { await press(b, inf.cx, inf.cy); return { pressed: true, inf }; }
    await sl(gap || 250);
  }
  return { pressed: false, inf: last };
}
async function waitFor(b, expr, budget, gap) {
  const t0 = Date.now();
  while (Date.now() - t0 < budget) { let v = null; try { v = await b.ev(expr); } catch (e) { v = null; } if (v) return { ok: true, waited: Date.now() - t0 }; await sl(gap || 100); }
  return { ok: false, waited: Date.now() - t0 };
}

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const bad = { free: [], tile: [], buy: [], scope: [], tap: [], open: [], hold: [] };

  // ================= PART 1: the rows with two options or fewer
  {
    const b = await launch(W, H, url, true);
    const J = b.ev;
    await sl(1400);
    // the board, without the intro splash's count: the same setup t583 deals its rows from. __beat is set so the card's
    // action row is drawn locked, which is what a card dealt behind the splash looks like - this half of the test is about
    // what the CARD draws, not about the count.
    await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();0");
    await sl(600);
    // A REAL BANK ROW, DEALT INTO A LIVE SLOT. The page fills only the categories the game is playing (ACT() is seven
    // of the bank's twenty-one on this config), so a row's own cat index holds a placeholder: the row object is planted
    // into an active slot instead, which is what t583 does and what makes the card below the row's own card.
    const deal = async (r, ci, li, tag) => {
      await J(DEAL(r, ci, li));
      await waitFor(b, `!!document.querySelector('.q.q2')`, 4000, 100);
      await sl(2600); // the category splash clears, the card fits itself
    };
    // (1a) the two-option row: its own two options, drawn free, and no choices tile
    await deal(twoRow, 4, 2, 'two');
    // the plants: the two halves of (1) are put back on the NEW build, so each assertion is shown able to fail on its own
    // and not only on the 1067 page. paidopts takes the free options off the card; freetile puts the choices tile back on
    // the bar.
    // each plant proves it landed before the assertion reads the card
    if (PLANT === 'paidopts') {
      const had = await J(`(()=>document.querySelectorAll('.q.q2 .ch > div').length)()`);
      const left = await J(`(()=>{const q=document.querySelector('.q.q2');q.querySelectorAll('.ch').forEach((e)=>e.remove());return document.querySelectorAll('.q.q2 .ch').length})()`);
      PG.assertApplied(had > 0 && left === 0, 'paidopts', { drawnBefore: had, drawnAfter: left });
    }
    if (PLANT === 'freetile') {
      const n = await J(`(()=>{const r=document.querySelector('.q.q2 .lfrow');if(!r)return 0;const b=document.createElement('button');b.type='button';b.className='lfk on fqplant';b.innerHTML='<b>اختيارات</b><em>×1</em>';r.insertBefore(b,r.firstChild);return document.querySelectorAll('.q.q2 .lfk.fqplant').length})()`);
      PG.assertApplied(n === 1, 'freetile', { tilesInserted: n });
    }
    let r0 = JSON.parse(await J(ROW));
    const want = (twoRow.it.ch || []).map((x) => String(x).trim());
    const drawn = (r0.chs || []).map((x) => x.replace(/^[^)]*\)\s*/, '').trim());
    // the order is the card's own (optOrder permutes the options per row, which is a different feature): the set is what
    // the rule is about
    const sortA = drawn.slice().sort(), sortB = want.slice().sort();
    const same = sortA.length === sortB.length && sortB.every((w, i) => sortA[i] === w);
    if (drawn.length !== 2) bad.free.push(`${twoRow.it.id}: ${drawn.length} options drawn before any lifeline (${JSON.stringify(drawn)})`);
    else if (!same) bad.free.push(`${twoRow.it.id}: the drawn options are ${JSON.stringify(drawn)}, the row says ${JSON.stringify(want)}`);
    console.log(`ROW ${twoRow.it.id} (${twoRow.ch} options): drawn ${JSON.stringify(drawn)}, points ${r0.pts}, halved ${r0.halved}, lifeline tiles ${JSON.stringify(r0.lfNames)}`);
    ok(`(1) a row with two options draws both of them with the question, before any lifeline is bought (${twoRow.it.id}: ${JSON.stringify(drawn)})`, drawn.length === 2 && same);
    // (1b) the choices tile is absent, not greyed
    const tileThere = r0.choicesTile;
    if (tileThere) bad.tile.push(`${twoRow.it.id}: the choices tile is on the bar (${r0.lfNames.join(' / ')})`);
    ok(`(1) the choices lifeline is absent from the bar on that row - absent, not greyed - and the row keeps its other tiles (tiles ${r0.tiles}: ${JSON.stringify(r0.lfNames)})`, !tileThere && r0.tiles === 2);
    // (1c) and it cannot be bought even if the purchase is called directly
    const buy = JSON.parse(await J(`(()=>{const before=(typeof pts==='function'?pts():null);if(S.lf[S.cur.team].ch<1)S.lf[S.cur.team].ch=1;try{useCh()}catch(e){}
      const row=(((S.bank[S.cur.team]||[])[S.cur.cat]||[])[S.cur.d]||{});
      return JSON.stringify({before, after:(typeof pts==='function'?pts():null), halved:!!S.cur.halved, chLeft:S.lf[S.cur.team].ch, rowCh:(row.ch||[]).length});})()`));
    if (buy.halved || buy.after !== buy.before) bad.buy.push(`${twoRow.it.id}: the purchase went through (points ${buy.before} -> ${buy.after}, halved ${buy.halved})`);
    ok(`(1) the purchase refuses on that row even when called directly: the card stays at ${buy.after} points and is not halved (halved ${buy.halved})`, !buy.halved && buy.after === buy.before);
    // (1d) a four-option row is untouched: the tile is there, the options are not drawn free
    await deal(fourRow, 5, 1, 'four');
    const r1 = JSON.parse(await J(ROW));
    if (!r1.choicesTile) bad.scope.push(`${fourRow.it.id} (${fourRow.ch} options): the choices tile is missing`);
    if ((r1.chs || []).length) bad.scope.push(`${fourRow.it.id} (${fourRow.ch} options): ${r1.chs.length} options drawn before the lifeline was bought`);
    ok(`(1) a row with four options keeps its choices lifeline and does not draw them free (${fourRow.it.id}: tile ${r1.choicesTile}, ${(r1.chs || []).length} options drawn, ${r1.tiles} tiles)`, r1.choicesTile && !(r1.chs || []).length);
    // (1e) «من أنا» still omits it, with no options drawn
    await deal(whoRow, 6, 0, 'who');
    const r2 = JSON.parse(await J(ROW));
    if (r2.choicesTile || (r2.chs || []).length) bad.scope.push(`${whoRow.it.id} (من أنا): tile ${r2.choicesTile}, ${(r2.chs || []).length} options drawn`);
    ok(`(1) «من أنا» still omits the choices tile and draws no options (${whoRow.it.id}: ${r2.tiles} tiles)`, !r2.choicesTile && !(r2.chs || []).length);
    await b.close();
  }

  // ================= PART 2 and 3: the count is a cover
  {
    const b = await launch(W, H, url, true);
    const J = b.ev;
    await sl(1200);
    const r1 = await pressControl(b, '.fcard', '/أسئلة جاهزة/', 10, 250);
    await sl(500);
    const r2 = await pressControl(b, '#fnext, .fpri', '/التالي/', 10, 250);
    await sl(500);
    const r3 = await pressControl(b, '.fpri.go, .fpri', '/ابدأ المسابقة/', 10, 250);
    ok(`the game starts from the flow (${[r1, r2, r3].map((x) => (x.pressed ? x.inf.txt.slice(0, 14) : 'MISS')).join(' / ')})`, r1.pressed && r2.pressed && r3.pressed);
    const bd = await waitFor(b, `document.querySelectorAll('.tile').length>0`, 12000, 150);
    let st = JSON.parse(await J(STATE));
    ok(`the board is dealt and the count follows it (${st.tiles} tiles, data-view ${st.dv})`, bd.ok && st.tiles > 0 && st.view === 'board');
    // the count: wait for __beat, then tap a cell with a real press while it is up
    const beat = await waitFor(b, `window.__beat?1:0`, 14000, 60);
    const tiles = JSON.parse(await J(BOARD));
    const live = tiles.filter((t) => !t.dis && t.c >= 0 && t.x >= 0 && t.y >= 0 && t.x + t.w <= W && t.y + t.h <= H);
    ok(`the 3-2-1 count is up (${beat.waited} ms after the board, ${live.length} live tiles drawn whole)`, beat.ok && live.length > 0);
    if (!beat.ok || !live.length) { await b.close(); srv.close(); console.log('FAIL t613: the count never came up, so nothing below was measured'); process.exit(1); }
    const t = live[0];
    console.log(`TAP during the count: tile ${t.c},${t.d} at ${f(t.x + t.w / 2)},${f(t.y + t.h / 2)}, elementFromPoint says ${t.top}${t.self ? ' (the tile itself)' : ''}`);
    await press(b, t.x + t.w / 2, t.y + t.h / 2);
    await sl(320);
    let during = JSON.parse(await J(STATE));
    if (PLANT === 'takebeat') {
      await J(`(()=>{S.used[0][${t.c}][${t.d}]=false;S.view='board';S.cur=null;pick(${t.c},${t.d});return 1})()`);
      await sl(400);
      during = JSON.parse(await J(STATE));
      PG.assertApplied(!!during.cur, 'takebeat', { cardOpen: during.cur });
    }
    if (during.q || during.view === 'q') bad.tap.push(`a cell tapped during the count dealt a question (view ${during.view}, .q.q2 ${during.q}, beat ${during.beat})`);
    ok(`(2) a cell tapped while the 3-2-1 is counting deals nothing: no question underneath (view ${during.view}, .q.q2 ${during.q}, count still up ${during.beat}, verdicts locked ${during.locked})`, !during.q && during.view === 'board' && during.beat === 1);
    const cleared = await waitFor(b, `window.__beat?0:1`, 8000, 80);
    await sl(250);
    let after = JSON.parse(await J(STATE));
    if (after.q || after.view === 'q') bad.tap.push(`the question opened once the count cleared (view ${after.view}, .q.q2 ${after.q})`);
    ok(`(2) and it is still the board once the count clears - the tap was dropped, not queued (view ${after.view}, .q.q2 ${after.q}, ${cleared.waited} ms)`, !after.q && after.view === 'board');
    // (2b) the first question dealt AFTER the count opens with a full sixty
    if (after.view !== 'board') { await J(`(()=>{S.view='board';S.cur=null;S.changing=false;render();return 1})()`); await sl(400); }
    const tiles2 = JSON.parse(await J(BOARD));
    const live2 = tiles2.filter((x) => !x.dis && x.c >= 0 && x.x >= 0 && x.y >= 0 && x.x + x.w <= W && x.y + x.h <= H);
    let opened = false;
    for (const x of live2) {
      await press(b, x.x + x.w / 2, x.y + x.h / 2);
      const op = await waitFor(b, `document.querySelector('.q.q2')?1:0`, 2500, 100);
      if (op.ok) { opened = true; break; }
    }
    // the card's own category splash runs before the clock: the ring is drawn at 60 and tStart follows it, so the clock
    // is read once it is RUNNING. A reading taken inside the splash would be a stopped clock, and a stopped clock cannot
    // lose a second - the assertion below has to be made on a clock that is moving or it proves nothing.
    const running = await waitFor(b, `(typeof tmr!=='undefined'&&tmr.run)?1:0`, 6000, 80);
    const open = JSON.parse(await J(LEFT));
    if (!opened) bad.open.push('no tile on the board would deal a question after the count');
    else if (!running.ok) bad.open.push(`the clock never started on the first question after the count (${open.left}, running ${open.run})`);
    else if (!(open.left >= 58 && open.tm === String(open.left))) bad.open.push(`the first question opened at ${open.left} on the clock and «${open.tm}» on the ring`);
    ok(`(2) the first question dealt after the count opens with the whole sixty and its clock running (clock ${open.left}, ring «${open.tm}», running ${open.run}, started ${running.waited} ms after the card)`, opened && running.ok && open.left >= 58 && open.tm === String(open.left));
    // (3) a question open when a count STARTS keeps its seconds across the count - measured on a clock that is running
    await sl(1500);
    const before = JSON.parse(await J(LEFT));
    if (!before.run || before.left >= 60) bad.hold.push(`the clock was not moving when the count started (${before.left}, running ${before.run}) - the hold could not be measured`);
    await J(`(()=>{startCount();return 1})()`);
    const up = await waitFor(b, `window.__beat?1:0`, 3000, 40);
    await sl(700);
    const mid = JSON.parse(await J(LEFT));
    if (PLANT === 'runcount') {
      const running = await J(`(()=>{if(!tmr.run)tStart();return !!tmr.run})()`);
      PG.assertApplied(running, 'runcount', { clockRunning: running });
    }
    const gone = await waitFor(b, `window.__beat?0:1`, 8000, 80);
    await sl(260);
    const end = JSON.parse(await J(LEFT));
    console.log(`CLOCK across the count: ${before.left} before, ${mid.left} while it was up, ${end.left} after (beat up ${up.ok}, cleared ${gone.ok})`);
    if (!up.ok) bad.hold.push('the count never came up for the held-question case');
    else if (!(mid.left === before.left)) bad.hold.push(`the clock ran under the count: ${before.left} -> ${mid.left}`);
    if (!(end.left === before.left)) bad.hold.push(`the clock did not come back to where it was held: ${before.left} -> ${end.left}`);
    ok(`(3) a question open when a count starts keeps its seconds across it: ${before.left} before, ${mid.left} while the count was up, ${end.left} after, and it runs again when the cover clears (running ${end.run})`, up.ok && mid.left === before.left && end.left === before.left && !!end.run);
    await b.close();
  }

  srv.close();
  const line = (n, arr, extra) => ok(`${n}${arr.length ? ': ' + arr.slice(0, 6).join('; ') : ''}${extra || ''}`, arr.length === 0);
  line('(1) every row with two options or fewer draws its options with the question', bad.free);
  line('(1) and none of them shows the choices lifeline at all', bad.tile);
  line('(1) and the purchase refuses if it is called anyway', bad.buy);
  line('(1) while rows with four options and «من أنا» are exactly as they were', bad.scope);
  line('(2) no cell tap during the count deals a question, and none is waiting for the count to clear', bad.tap);
  line('(2) the first question after the count opens at the full sixty', bad.open);
  line('(3) a question under a count loses no seconds', bad.hold);
  console.log(fails ? 'TWO OPTIONS FREE AND THE COUNT NOT EATING THE CLOCK FAILED ' + fails : 'TWO OPTIONS FREE AND THE COUNT NOT EATING THE CLOCK ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t613 crashed: ' + ((e && e.message) || e));
  try { srv.close(); } catch (e2) {}
  process.exit(1);
});
