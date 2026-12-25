// t615: the mini panel never scrolls, and a sized glyph's paint stays inside the box it was sized to.
//
// The defect this exists for: on build 1075 «الحروف»'s letter was sized to fill a 322 px square, but this face gives a
// glyph a layout box 1.87 of its size (fontBoundingBoxAscent 391 and descent 171 at 300 px), so the letter carried an
// 1120 px box inside a 322 px square. The picture was clean - the paint was inside the square - and the panel's
// scrollHeight was 833 against a clientHeight of 775, so a player could drag the panel by 58 px it should not have.
// Six of the twenty-two letters scrolled at 390 and twelve at 320 and at 360. A screenshot never showed it.
//
// What this proves, for every phone size in SIZES: the panel's scrollWidth equals its clientWidth and its middle
// panel's scrollHeight equals its clientHeight in nine states across the games; and for all twenty-two letters of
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
  ['bid bidding', "MF.close();miniOpen();MF.go('bid')"],
  ['true/false playing', "MF.close();miniOpen();MF.go('tf');MF.fstart();mStop()"],
  ['chain playing', "MF.close();miniOpen();MF.go('chain');MF.tstart();mStop()"],
];
const SCROLL = `(() => {
  const mini = document.getElementById('mini');
  if (!mini) return JSON.stringify({ err: 'no #mini' });
  const mc = mini.querySelector('.mc') || mini;
  return JSON.stringify({ w: mini.scrollWidth - mini.clientWidth, h: mc.scrollHeight - mc.clientHeight, mc: mc.clientHeight });
})()`;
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
  x.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
  // the page centres the PAINT in the square, not the font box: the baseline that centres the ink is half a square
  // plus the difference between the glyph's ascent and its descent, which is what the page's own padding does.
  const m = x.measureText(el.textContent.trim());
  const asc = typeof m.actualBoundingBoxAscent === 'number' ? m.actualBoundingBoxAscent : fs * 0.8;
  const desc = typeof m.actualBoundingBoxDescent === 'number' ? m.actualBoundingBoxDescent : fs * 0.2;
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.fillText(el.textContent.trim(), side / 2, side / 2 + (asc - desc) / 2);
  const d = x.getImageData(0, 0, side, side).data;
  let l = side, r = -1, t = side, b = -1;
  for (let y = 0; y < side; y++) for (let px = 0; px < side; px++) {
    if (d[(y * side + px) * 4] > 40) { if (px < l) l = px; if (px > r) r = px; if (y < t) t = y; if (y > b) b = y; }
  }
  return JSON.stringify({ side: side, fs: Math.round(fs), ink: r < 0 ? null : { l: l, r: side - 1 - r, t: t, b: side - 1 - b, w: r - l + 1, h: b - t + 1 } });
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
      for (const [name, open] of STATES) {
        await J(open + ';0');
        await sl(500);
        const s = JSON.parse(await J(SCROLL));
        if (s.err) { scrolled.push(name + ': ' + s.err); continue; }
        if (s.w > 0 || s.h > 0) scrolled.push(name + ' scrolls ' + s.w + 'x' + s.h);
      }
      ok(W + 'x' + H + ': the mini panel does not scroll in any of the nine states' + (scrolled.length ? ': ' + scrolled.join('; ') : ''), scrolled.length === 0);

      await J("MF.close();miniOpen();MF.go('bus');MF2.busstart();mStop();0");
      await sl(400);
      const letters = JSON.parse(await J('JSON.stringify(BUSL)'));
      const bad = [];
      const scrolling = [];
      for (const L of letters) {
        if (PLANT === 'huge')
          await J("(()=>{M.t.letter=" + JSON.stringify(L) + ";mRender();const e=document.querySelector('#mini .fq-bus-letter');e.style.fontSize=(parseFloat(getComputedStyle(e).fontSize)*2)+'px';return 1})()");
        else await J("M.t.letter=" + JSON.stringify(L) + ";mRender();0");
        await sl(140);
        const p = JSON.parse(await J(PAINT));
        const s = JSON.parse(await J(SCROLL));
        if (s.h > 0 || s.w > 0) scrolling.push(L + ' ' + s.w + 'x' + s.h);
        if (!p.ink) { bad.push(L + ' paints nothing'); continue; }
        if (p.ink.l < 1 || p.ink.r < 1 || p.ink.t < 1 || p.ink.b < 1) bad.push(L + ' at ' + p.fs + 'px paints outside its ' + p.side + 'px square (margins l' + p.ink.l + ' r' + p.ink.r + ' t' + p.ink.t + ' b' + p.ink.b + ')');
      }
      ok(W + 'x' + H + ': all ' + letters.length + ' letters paint inside their square with margin on every side' + (bad.length ? ': ' + bad.join('; ') : ''), bad.length === 0);
      ok(W + 'x' + H + ': and none of them makes the panel scroll' + (scrolling.length ? ': ' + scrolling.join('; ') : ''), scrolling.length === 0);
      await b.close();
    }
    console.log(fails ? 'MINI PANEL FAILED ' + fails : 'MINI PANEL NEVER SCROLLS ALL PASSED');
    process.exit(fails ? 1 : 0);
  } catch (e) {
    console.log('CRASH ' + (e && e.stack || e));
    process.exit(1);
  }
})();
