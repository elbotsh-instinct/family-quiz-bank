// t570: the card's two promises about its scrolling, on cards built the way play builds them.
//
// This replaces t570's old number (a ceiling of 35 px of qOver overflow at 320x568). That number was calibrated on an
// instrument that counted a sticky row's painted place as content, so it moved when the footer changed and said
// nothing about what a player sees. What is measured now are two properties that cannot be gamed:
//
//   (b) 1122: NO CUE IS DRAWN, ANYWHERE. Until 1122 the card drew a ▾ over a gradient plate whenever it had content
//       below, and this test asserted the cue was honest in both directions. The plate painted over the question's own
//       glyphs - measured 33.4px of a 37px line on c05-0276 at 320x568 - and the tab that replaced it was read by the
//       playtester as a grab handle, so the affordance is gone rather than moved. The property that replaces it is the
//       one that matters now: no card draws anything of its own over its content, at rest or at the end of the scroll.
//       What a player loses is nothing they could act on - on an overflowing card the only thing below the pinned chrome
//       is that chrome (options end 483.6, bar top 518 on c05-0276) and the answer sheet arrives by tapping its button.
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
// WHY IT NO LONGER USES PLAYWRIGHT (9.97): it was the only test in the tree that did, and the gate's play job installs
// python, node and chrome but not playwright-core - so on the runner the require threw, the test died before its
// first measurement, and the gate reported "the test's last line is not a verdict". A test that cannot start in CI
// measures nothing, however good its assertions are. It now runs on tests/cdp.js like every other test here.
//
// FONTS FIRST (9.97): a text-fit number taken before the Arabic face has loaded measures whichever fallback the
// browser had, which is why this test could pass on one machine and die on another. Every size now waits for
// document.fonts.ready and prints what it waited for, before it measures anything. A number printed without that
// line above it is not a measurement.
//
//   node t570.js <index.html> [bank.json]
//   FQ_T570_SIZES=320x568 node t570.js <index.html>        (a subset, for a quick look)
//   FQ_T570_COUNT=24 node t570.js <index.html>             (how many of the longest questions to walk)
//   FQ_T570_PLANT=noreserve  takes the reserve back off the card, which is what every scrolling card looked like
//                             before 9.97 (1.2-1.9 px of air); the design-minimum assertion must fail, with a verdict
//   FQ_T570_PLANT=nocue       injects the old cue rule so a card draws its ▾ again; the no-cue assertion must fail,
//                             with a verdict (the plant keeps its name so the gate's plant list still matches)
//   FQ_T570_PLANT=overlap     pulls the answer row 70 px up over the card's content; the reach assertion must fail,
//                             with a verdict. Raising the font is NOT a plant for these two properties: a taller card
//                             still scrolls, still cues, and is still reachable, which is the app behaving correctly.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, 'fixtures', 'bank-pinned.json');
const SIZES = (process.env.FQ_T570_SIZES || '320x568,360x640,390x844,412x915,820x1180,915x412')
  .split(',')
  .map((s) => s.trim().split('x').map(Number));
const COUNT = +(process.env.FQ_T570_COUNT || 12);
const PLANT = process.env.FQ_T570_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_T570_PLANT', PLANT);
// 10.3 (1068): a plant proves it landed before an assertion is asked to fail. These three change the DOM at run time,
// so the probe is a value the run already needs: the cue class and the card's scroll range for nocue, the reserve it
// removed for noreserve, the computed margin it planted for overlap.
const said = {};
const planted = (name, ok, probe) => {
  if (!ok) PG.assertApplied(false, name, probe); // exits 1: a plant that did not land is a broken test, not a pass
  if (!said[name]) { PG.assertApplied(true, name, probe); said[name] = 1; }
};
// the air a scrolling card must keep between its last line and the answer row, in px (fitCard writes the reserve)
const MIN_AIR = +(process.env.FQ_T570_MIN_AIR || 12);
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5 + ' bank ' + path.basename(BANK) + (PLANT ? ' PLANT ' + PLANT : ''));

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
let nocueScrolled = 0; // how many cards the nocue plant took the cue off where the card really scrolls
const ok = (n, c) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fails++;
};

// the app's own path: the question is in the bank before the card is picked
const BUILD = `(()=>{const c=S.bank[0][4][2];S.bank[0][4][2]=Object.assign({},c,{q:ARG_T,ch:ARG_C,a:ARG_C[1]});S.used[0][4][2]=false;S.turn=0;pick(4,2);return 1})()`;
const READ = `(()=>{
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
    scrollable: Math.max(0, q.scrollHeight - q.clientHeight) > 6,
    scrollTop: q.scrollTop,
    maxScroll: Math.max(0, q.scrollHeight - q.clientHeight),
    lastBot: +lastBot.toFixed(1),
    footerTop: +ans.top.toFixed(1),
    cardH: q.clientHeight,
  };
})()`;

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const bad = { cueMissing: [], cueStale: [], stranded: [] };
  const cueOnFitting = [];
  let walked = 0;
  const per = {};
  for (const [W, H] of SIZES) {
    const b = await launch(W, H, url, false);
    const st = { cards: 0, scroll: 0, maxScroll: 0, worstOver: -999, worstFit: -999, tightestFit: -999, cueMiss: 0, cueFit: 0, stranded: 0, stale: 0 };
    const J = b.ev;
    await sl(1400);
    await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();0");
    await sl(300);
    // FONTS FIRST: nothing is measured until the face this page draws with has loaded
    const fonts = await J('(async()=>{await document.fonts.ready;const f=[...document.fonts].map(x=>x.family+":"+x.status);return JSON.stringify({n:document.fonts.size,faces:f})})()');
    const fj = JSON.parse(fonts);
    const pending = fj.faces.filter((s) => !/:loaded$/.test(s));
    console.log(`FONTS ${W}x${H}: document.fonts.ready, ${fj.n} faces, ${pending.length ? 'NOT LOADED: ' + pending.join(',') : 'all loaded'}`);
    const build = async (it) => {
      await J(BUILD.split('ARG_T').join(JSON.stringify(it.q)).split('ARG_C').join(JSON.stringify(it.ch)));
      for (let i = 0; i < 30; i++) {
        if (await J("!!document.querySelector('.q.q2')")) break;
        await sl(100);
      }
      await J('S.cur.halved = true; render(); 0');
      await sl(1100); // the cue is refreshed on render, on a rAF and on a 600 ms timer
    };
    for (const it of QS) {
      await build(it);
      if (PLANT === 'nocue') {
        // the class has to come off a card that actually scrolls: on a card that fits the cue is off anyway, so the
        // plant would prove nothing there and a red from it would be a false red
        // the class comes off every card; what the guard must prove is that it came off, and separately (below) that
        // it came off at least one card that really scrolls - on a card that fits the cue is off anyway and a red from
        // it would be a false red, so a walk of only fitting cards is called out rather than counted as coverage
        const nc = JSON.parse(await J("(()=>{const q=document.querySelector('.q.q2');const s=document.createElement('style');s.id='fq-plant-cue';s.textContent='.q.q2::after{content:\"\u25be\";position:absolute;bottom:0;inset-inline:0;height:36px;line-height:44px;text-align:center;color:rgb(227,168,87);background:rgba(31,27,24,0.85);pointer-events:none}';document.head.appendChild(s);const cs=getComputedStyle(q,'::after');return JSON.stringify({cue:cs.content,maxScroll:q.scrollHeight-q.clientHeight})})()"));
        if (nc.maxScroll > 0 && nc.cue !== 'none') nocueScrolled++;
        planted('nocue', nc.cue !== 'none', nc);
      }
      const rest = await J(READ);
      walked++;
      // (b) at rest: NO card draws a cue of its own over its content, whether it scrolls or fits
      st.cards++; st.maxScroll = Math.max(st.maxScroll, rest.maxScroll); if (rest.scrollable) st.scroll++;
      if (rest.cue !== 'none') { cueOnFitting.push(`${W}x${H} ${it.id} (draws a cue: ${rest.cue})`); st.cueFit++; }
      // (c) at the end of the scroll: the last real content must sit at or above the footer's top
      if (PLANT === 'noreserve') {
        // the reserve is what fitCard writes as a margin on the card's children, so the plant has to show it found a
        // margin to take off - if it found none, nothing changed and a green run would be silence.
        // 10.3 (1068), found by the guard at full sweep: a plain inline margin left two children still positive at
        // 412x915, 820x1180 and 915x412, because their margin-block-end comes from a rule the inline value cannot beat.
        // The plant now sets the value important, which is the state the pre-fix card was actually in: no reserve at all.
        // Without that it reproduced "some reserve removed" at those three sizes and the guard refused to call it landed.
        const nr = JSON.parse(await J("(()=>{const q=document.querySelector('.q.q2');let had=0;for(const el of q.children){if(parseFloat(getComputedStyle(el).marginBlockEnd)>0)had++;el.style.setProperty('margin-block-end','0px','important');}let now=0;for(const el of q.children){if(parseFloat(getComputedStyle(el).marginBlockEnd)>0)now++;}return JSON.stringify({children:q.children.length,hadReserve:had,afterReserve:now})})()"));
        planted('noreserve', nr.hadReserve > 0 && nr.afterReserve === 0, nr);
      }
      if (PLANT === 'overlap') {
        const ov = JSON.parse(await J("(()=>{const s=document.createElement('style');s.id='fqplant';s.textContent='.q.q2 .btns.ansrow{margin-top:-70px !important}';document.head.appendChild(s);const r=document.querySelector('.q.q2 .btns.ansrow');return JSON.stringify({found:!!r,marginTop:r?getComputedStyle(r).marginTop:'none'})})()"));
        planted('overlap', ov.found && Math.abs(parseFloat(ov.marginTop) + 70) < 0.5, ov);
      }
      await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=q.scrollHeight;return null})()");
      await sl(120);
      const at = await J(READ);
      const over = +(at.lastBot - at.footerTop).toFixed(1);
      st.worstOver = Math.max(st.worstOver, over);
      // THE DESIGN MINIMUM: a scrolling card keeps at least MIN_AIR px between its last line and the answer row.
      // 12 is the value the card's own reserve was changed to land (fitCard, 9.97), and asserting it rather than
      // "not overlapping" is the difference between a test that catches a cramped card and one that only catches a
      // card that is already broken. Before 9.97 every scrolling card sat at 1.2-1.9 px and passed.
      // The design minimum is about a card whose content has to be scrolled under the footer. A card that fits has
      // nothing under the footer at all, and its last line's distance is a different question (recorded below as
      // INFO, not asserted here) - a fitting card at 4 px is tight, not stranded, and giving it a 12 px reserve would
      // change cards that need no change.
      if (rest.scrollable) {
        st.worstFit = Math.max(st.worstFit, over);
        if (over > -MIN_AIR) { st.stranded++; bad.stranded.push(`${W}x${H} ${it.id} (${-over}px of air, the design minimum is ${MIN_AIR}px)`); }
      } else if (over > st.tightestFit) st.tightestFit = over;
      // (b) at the end of the scroll: still no cue drawn
      if (at.cue !== 'none') { st.stale++; bad.cueStale.push(`${W}x${H} ${it.id} (cue drawn at the end: ${at.cue})`); }
    }
    for (const it of SHORT) {
      await build(it);
      const r = await J(READ);
      if (r.cue !== 'none') cueOnFitting.push(`${W}x${H} ${it.id} (short question, cue drawn)`);
    }
    if (st.cueMiss === 0) st.cueMiss = bad.cueMissing.length;
    console.log(`MEASURED ${W}x${H}: ${st.cards} cards, ${st.scroll} of them scroll, max scroll ${st.maxScroll}px, worst content-under-footer at full scroll ${st.worstOver === -999 ? 'n/a' : st.worstOver + 'px'}, cards drawing a cue ${st.cueFit}, stranded ${st.stranded}, cue stale ${st.stale}; INFO tightest card that fits: ${st.tightestFit === -999 ? 'n/a' : (-st.tightestFit) + 'px of air'}`);
    console.log(`INFO ${W}x${H}: ${QS.length} longest questions + ${SHORT.length} short ones walked`);
    await b.close();
  }
  srv.close();
  if (PLANT === 'nocue') PG.assertApplied(nocueScrolled > 0, 'nocue-scrollable', { cardsItLandedOnThatScroll: nocueScrolled });
  ok('no card draws a cue of its own over its content, at rest' + (cueOnFitting.length ? ': ' + cueOnFitting.join('; ') : ''), cueOnFitting.length === 0);
  ok('no card draws a cue at the end of the scroll either' + (bad.cueStale.length ? ': ' + bad.cueStale.join('; ') : ''), bad.cueStale.length === 0);
  ok('at the end of the scroll a scrolling card keeps at least ' + MIN_AIR + 'px of air between its last line and the answer row (the design minimum)' + (bad.stranded.length ? ': ' + bad.stranded.join('; ') : ''), bad.stranded.length === 0);
  console.log('WALKED ' + walked + ' cards on ' + SIZES.length + ' sizes');
  console.log(fails ? 'CUE AND REACH FAILED ' + fails : 'CUE AND REACH ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t570 crashed: ' + ((e && e.message) || e));
  try { srv.close(); } catch (e2) {}
  process.exit(1);
});
