// t615: the mini panel never scrolls, and a sized glyph's paint stays inside the box it was sized to.
//
// The defect this exists for: on build 1075 «الحروف»'s letter was sized to fill a 322 px square, but this face gives a
// glyph a layout box 1.87 of its size (fontBoundingBoxAscent 391 and descent 171 at 300 px), so the letter carried an
// 1120 px box inside a 322 px square. The picture was clean - the paint was inside the square - and the panel's
// scrollHeight was 833 against a clientHeight of 775, so a player could drag the panel by 58 px it should not have.
// Six of the twenty-two letters scrolled at 390 and twelve at 320 and at 360. A screenshot never showed it.
//
// What this proves, for every phone size in SIZES: the panel's scrollWidth equals its clientWidth and its middle
// panel's scrollHeight equals its clientHeight in ten states across the games; and for all twenty-two letters of
// «الحروف», the glyph's painted pixels, drawn at the size the page set, fit inside the square with margin on every side
// (read back from a canvas by pixel, not from a font metric).
// What it cannot prove: that a future game will not scroll for a reason this does not touch - it asserts the states it
// opens, not every state that exists.
//
//   node t615.js <index.html>
//   FQ_PLANT=noclip  removes the letter's overflow clip -> the panel-scroll assertion fails
//   FQ_PLANT=huge    sizes every letter to twice its box  -> the paint-inside-the-box assertion fails
require('./crashguard.js');
const { launch } = require('./cdp.js');
const PLANT = process.env.FQ_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT', PLANT);
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const { settle } = require('./settle');
const PAGE = process.argv[2];
let fails = 0;
const ok = (n, c, extra) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
  if (!c) fails++;
};
const SIZES = [[320, 568], [360, 640], [390, 844]];
const STATES = [
  ['menu', "MF.close();miniOpen();"],
  ['who ready', "MF.close();miniOpen();MF.go('who')"],
  ['who playing', "MF.close();miniOpen();MF.go('who');MF2.whostart();mStop()"],
  ['bus ready', "MF.close();miniOpen();MF.go('bus')"],
  ['bus playing', "MF.close();miniOpen();MF.go('bus');MF2.busstart();mStop()"],
  ['bus scoring', "MF.close();miniOpen();MF.go('bus');MF2.busstart();mStop();MF2.busstop()"],
  ['bus results', "MF.close();miniOpen();MF.go('bus');MF2.busstart();mStop();MF2.busstop();M.t.phase='end';mRender()"],
  ['bid bidding', "MF.close();miniOpen();MF.go('bid')"],
  ['true/false playing', "MF.close();miniOpen();MF.go('tf');MF.fstart();mStop()"],
  ['chain playing', "MF.close();miniOpen();MF.go('chain');MF.tstart();mStop()"],
];
// THE PANEL THAT CAN SCROLL IS THE ONE THAT MUST BE MEASURED. This read .mc - the content column inside the panel - and
// compared it with itself, which can never see an overflow .mc itself causes: on 1075 «الحروف»'s results state had a
// .mc of 506 inside a panel content box of 499, the panel's scrollHeight was 522 against 515, and this guard passed
// because it was asking .mc whether .mc scrolled. It now asks the panel (.mb) and the screen (#mini) as well, and takes
// the worst of the three, so a child that overflows its parent is a red line here.
const SCROLL = `(() => {
  const mini = document.getElementById('mini');
  if (!mini) return JSON.stringify({ err: 'no #mini' });
  const mb = mini.querySelector('.mb');
  const mc = mini.querySelector('.mc') || mini;
  const h = Math.max(
    mc.scrollHeight - mc.clientHeight,
    mini.scrollHeight - mini.clientHeight,
    mb ? mb.scrollHeight - mb.clientHeight : 0
  );
  return JSON.stringify({ w: mini.scrollWidth - mini.clientWidth, h: h, mc: mc.clientHeight, mb: mb ? mb.clientHeight : null });
})()`;
// THE PROXY AND ITS ASSUMPTION. The paint below is drawn into a canvas at the size the page set, with the baseline that
// centres the ink, rather than read off the live DOM - a canvas read is cheap and a screenshot per letter per width is
// not. That is sound only because the canvas and the DOM were measured agreeing on every letter's width tonight
// (150/150, 392/392, 257/256, 98/98, 260/260, 203/203 at 300 px). If a future face or a future CSS change breaks that
// agreement this guard would keep passing while the page painted something else, so the agreement is asserted here
// every run, on every letter, as the second half of the same test: the canvas width and the DOM's own advance width
// have to stay within a pixel of each other.
const PLANTFONT = PLANT === 'fontdiff' ? 'serif' : '';
const PAINT = `(() => {
  const el = document.querySelector("#mini[data-g='bus'] .fq-bus-letter");
  if (!el) return JSON.stringify({ err: 'no letter' });
  const cs = getComputedStyle(el);
  const side = Math.round(parseFloat(el.style.width) || el.getBoundingClientRect().width);
  const fs = parseFloat(cs.fontSize);
  const cv = document.createElement('canvas');
  cv.width = cv.height = side;
  const x = cv.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, side, side);
  x.fillStyle = '#fff';
  x.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + fs + 'px ' + ('${PLANTFONT}' || cs.fontFamily);
  // the page centres the PAINT in the square, not the font box: the baseline that centres the ink is half a square
  // plus the difference between the glyph's ascent and its descent, which is what the page's own padding does.
  const m = x.measureText(el.textContent.trim());
  const asc = typeof m.actualBoundingBoxAscent === 'number' ? m.actualBoundingBoxAscent : fs * 0.8;
  const desc = typeof m.actualBoundingBoxDescent === 'number' ? m.actualBoundingBoxDescent : fs * 0.2;
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.fillText(el.textContent.trim(), side / 2, side / 2 + (asc - desc) / 2);
  const cvW = x.measureText(el.textContent.trim()).width;
  const rng = document.createRange();
  rng.selectNodeContents(el);
  const rs = [...rng.getClientRects()].filter((q) => q.width || q.height);
  let dl = 1e9, dr = -1e9;
  for (const q of rs) { dl = Math.min(dl, q.left); dr = Math.max(dr, q.right); }
  const domW = rs.length ? dr - dl : -1;
  const d = x.getImageData(0, 0, side, side).data;
  let l = side, r = -1, t = side, b = -1;
  for (let y = 0; y < side; y++) for (let px = 0; px < side; px++) {
    if (d[(y * side + px) * 4] > 40) { if (px < l) l = px; if (px > r) r = px; if (y < t) t = y; if (y > b) b = y; }
  }
  return JSON.stringify({ side: side, fs: Math.round(fs), cvW: Math.round(cvW * 10) / 10, domW: Math.round(domW * 10) / 10, ink: r < 0 ? null : { l: l, r: side - 1 - r, t: t, b: side - 1 - b, w: r - l + 1, h: b - t + 1 } });
})()`;

(async () => {
  try {
    for (const [W, H] of SIZES) {
      const b = await launch(W, H, PAGE, true);
      const J = b.ev;
      await sl(1500);
      await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
      await sl(400);
      if (PLANT === 'noclip') { await J("document.head.insertAdjacentHTML('beforeend','<style>.fq-bus-letter{overflow:visible!important;line-height:1!important}</style>');0"); }
      const scrolled = [];
      // 1113: WAIT FOR THE STATE, DO NOT SLEEP AT IT. Each of these ten states was reached by driving the panel and then
      // sleeping 500 ms before measuring. On the gate's runner that sleep expired before the panel settled and the
      // measurement read a panel mid-render. Timed on this box with FQ_SETTLE_LOG=1: 30 settles across the three sizes, the
      // slowest 497 ms (the rest 244-497), and with the CPU deliberately saturated (8 spinners on a 1-core box) 96 settles,
      // slowest 767 ms. The bound below is 6000 ms, about eight times the slowest settle measured under saturation, and a
      // state that does not arrive inside it is reported as not reached rather than measured.
      for (const [name, open] of STATES) {
        await J(open + ';0');
        await settle(J, `(() => {
          const m = document.getElementById('mini');
          if (!m) return '__NOTREADY__';
          const inner = m.querySelector('.mmenu') || m.querySelector('.mc') || m;
          // 1113: THE SIGNATURE CARRIES THE FONT STATE. Under a saturated CPU this test settled on a panel that then grew
          // 1-8 px as the face finished loading, so a signature made of geometry alone went stable before the layout that
          // produces the geometry did. document.fonts.status is in the signature now: the panel has not settled until the
          // face it is drawn in has.
          return [m.getAttribute('data-g') || '', document.fonts ? document.fonts.status : '-', m.scrollWidth, m.scrollHeight, inner.scrollHeight, inner.querySelectorAll('*').length].join('|');
        })()`, W + 'x' + H + ' state ' + name, { timeout: 6000 });
        const s = JSON.parse(await J(SCROLL));
        if (s.err) { scrolled.push(name + ': ' + s.err); continue; }
        if (s.w > 0 || s.h > 0) scrolled.push(name + ' scrolls ' + s.w + 'x' + s.h);
      }
      ok(W + 'x' + H + ': the mini panel does not scroll in any of the ten states' + (scrolled.length ? ': ' + scrolled.join('; ') : ''), scrolled.length === 0);

      await J("MF.close();miniOpen();MF.go('bus');MF2.busstart();mStop();0");
      await sl(400);
      const letters = JSON.parse(await J('JSON.stringify(BUSL)'));
      const bad = [];
      const scrolling = [];
      const mismatch = [];
      for (const L of letters) {
        if (PLANT === 'huge')
          await J("(()=>{M.t.letter=" + JSON.stringify(L) + ";mRender();const e=document.querySelector('#mini .fq-bus-letter');e.style.fontSize=(parseFloat(getComputedStyle(e).fontSize)*2)+'px';return 1})()");
        else await J("M.t.letter=" + JSON.stringify(L) + ";mRender();0");
        // Settle before measuring: the letter arrives on a transition, and a measurement taken mid-animation reads a
        // smaller size than the page settles at, which would let both assertions below pass on a paint that is still
        // moving. Poll the letter's computed size until two reads 80 ms apart agree, then measure the page at rest.
        // 1113: THE LETTER IS SETTLED THE SAME WAY, AND IT WAS THE LAST SLEEP-BASED WAIT IN THIS FILE. Two reads 80 ms
        // apart agreeing was not enough under a saturated CPU: the canvas/DOM agreement assertion reddened at 320x568 and
        // 390x844 with the letter measured mid-transition (د canvas 240 dom 229.5). The signature now carries the font
        // state, the computed size and the drawn box, and it must hold for three consecutive reads.
        await settle(J, `(() => {
          const e = document.querySelector('#mini .fq-bus-letter');
          if (!e) return '__NOTREADY__';
          const r = e.getBoundingClientRect();
          return [document.fonts ? document.fonts.status : '-', getComputedStyle(e).fontSize, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10].join('|');
        })()`, W + 'x' + H + ' letter ' + L, { timeout: 6000, stable: 3 });
        const p = JSON.parse(await J(PAINT));
        const s = JSON.parse(await J(SCROLL));
        if (s.h > 0 || s.w > 0) scrolling.push(L + ' ' + s.w + 'x' + s.h);
        if (p.cvW != null && p.domW != null && Math.abs(p.cvW - p.domW) > 1) mismatch.push(L + ' canvas ' + p.cvW + ' dom ' + p.domW);
        if (!p.ink) { bad.push(L + ' paints nothing'); continue; }
        if (p.ink.l < 1 || p.ink.r < 1 || p.ink.t < 1 || p.ink.b < 1) bad.push(L + ' at ' + p.fs + 'px paints outside its ' + p.side + 'px square (margins l' + p.ink.l + ' r' + p.ink.r + ' t' + p.ink.t + ' b' + p.ink.b + ')');
      }
      ok(W + 'x' + H + ': all ' + letters.length + ' letters paint inside their square with margin on every side' + (bad.length ? ': ' + bad.join('; ') : ''), bad.length === 0);
      ok(W + 'x' + H + ': the canvas the paint is measured with still agrees with the DOM on every letter' + (mismatch.length ? ': ' + mismatch.join('; ') : ''), mismatch.length === 0);
      ok(W + 'x' + H + ': and none of them makes the panel scroll' + (scrolling.length ? ': ' + scrolling.join('; ') : ''), scrolling.length === 0);
      await b.close();
    }
    console.log(fails ? 'MINI PANEL FAILED ' + fails : 'MINI PANEL NEVER SCROLLS ALL PASSED');
    process.exit(fails ? 1 : 0);
  } catch (e) {
    // 1113: a state that never settled is a FAIL with its own words, not a crash and not a pass
    if (e && e.name === 'NotReached') { console.log('FAIL ' + e.message); process.exit(1); }
    console.log('CRASH ' + (e && e.stack || e));
    process.exit(1);
  }
})();
