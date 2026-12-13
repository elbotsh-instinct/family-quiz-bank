// t597: every control in a mini game can be reached on a phone.
//
// The defect this exists for: the mini-game play area could not scroll (overflow was visible) and the play screens
// were taller than a phone, so the controls below the fold were painted off the bottom of the screen with no way to
// reach them. Measured on the live 9.85 page, play area needed / available: at 320x568 the bid screen 647/477 with
// four buttons off-screen and unreachable, the true/false reveal 552/477 with two, the buzz answer 574/477 with two;
// at 360x640 the bid 677/549 with four, the true/false reveal 591/549 with two, the buzz answer 574/549 with two.
// The bid's +2/+5/أوقف and the true/false غلط could not be pressed at all, so those two games were unplayable on
// every phone up to about 640 px tall. No test looked at the play screens at a phone size, which is why it lived:
// t74 drives the games at 1280x800 and t568 measures only the header, at 320x568.
//
// What it checks, for every phone size in sizes.js and every mini-game state that shows controls: each enabled
// control is inside the viewport, or inside a scroll box that can scroll it into view (measured by scrolling that box
// to the control's own position, not by trusting scrollHeight); the overlay never overflows sideways; and every
// button is at least 44x44 to tap. A checkbox is exempt from the tap size because the label around it is the target.
//
// What it cannot prove: that the game is pleasant to play, that a thumb hits the right side, or anything about a real
// device. It is reachability and tap size, nothing more.
const {launchBrowser} = require('./cdp.js');
const {SIZES} = require('./sizes.js');
const fs = require('fs'), crypto = require('crypto');
const PAGE = process.argv[2] || '';
if (!PAGE || !fs.existsSync(PAGE)) { console.log('FAIL t597: no page at argv[2] (' + (PAGE || 'missing') + ')'); process.exit(1) }
const PAGE_MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
if (process.env.FQ_PAGE_MD5 && process.env.FQ_PAGE_MD5 !== PAGE_MD5) { console.log('FAIL t597: measured page md5 ' + PAGE_MD5 + ' but the run declared ' + process.env.FQ_PAGE_MD5); process.exit(1) }
let fails = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++ };
process.on('uncaughtException', e => { console.log('FAIL uncaught: ' + e.message); process.exit(1) });

// every state that puts controls on the screen. mStop() after the ones that start a clock, so one state cannot leave
// a timer running into the next measurement.
const OPEN = "MF.close();miniOpen();";
const STATES = [
  ['bid bidding', OPEN + "MF.go('bid')"],
  ['bid performing', OPEN + "MF.go('bid');M.t.bid=5;M.t.turn=0;MF.bidpass(0);mStop()"],
  ['mara playing', OPEN + "MF.go('mara');MF.tstart();mStop()"],
  ['chain playing', OPEN + "MF.go('chain');MF.tstart();mStop()"],
  ['buzz ready', OPEN + "MF.go('buzz')"],
  ['buzz answering', OPEN + "MF.go('buzz');mBuzzQ();M.t.phase='answer';M.t.buzzer=0;mStop();mRender()"],
  ['true/false playing', OPEN + "MF.go('tf');MF.fstart()"],
  ['true/false reveal', OPEN + "MF.go('tf');MF.fstart();M.t.phase='show';M.t.res='لاعب 1 جاوب صح · الإجابة: صح';mRender()"],
  ['who playing', OPEN + "MF.go('who');MF2.whostart();mStop()"],
  ['bus ready', OPEN + "MF.go('bus')"],
  ['bus playing', OPEN + "MF.go('bus');MF2.busstart();mStop()"],
  ['bus scoring', OPEN + "MF.go('bus');MF2.busstart();mStop();MF2.busstop()"],
  ['result with the +10 ask', "S.score=[0,0];S.view='board';" + OPEN + "MF.go('bid');M.t.bid=5;M.t.turn=0;MF.bidpass(0);mStop();MF.bidres(1)"],
];

// Reachability is measured, not assumed: for a control that is not on screen, the nearest scroll box is scrolled to
// the control's own position and the control is measured again. A box that cannot be scrolled that far leaves the
// control out of the viewport, which is the failure.
const AUDIT = `(() => {
  const mini = document.getElementById('mini');
  if (!mini) return JSON.stringify({ err: 'no #mini' });
  const vw = innerWidth, vh = innerHeight;
  const box = e => e.getBoundingClientRect();
  const inside = b => b.top >= -1 && b.bottom <= vh + 1 && b.left >= -1 && b.right <= vw + 1;
  const scroller = e => { let p = e.parentElement; while (p && p !== document.body) { const cs = getComputedStyle(p); if (/(auto|scroll)/.test(cs.overflowY) || /(auto|scroll)/.test(cs.overflowX)) return p; p = p.parentElement } return null };
  const name = e => ((e.textContent || e.placeholder || e.tagName) + '').trim().replace(/\\s+/g, ' ').slice(0, 18);
  const out = { hscroll: mini.scrollWidth - mini.clientWidth, unreachable: [], small: [], n: 0 };
  const ctrls = [...mini.querySelectorAll('button, input, select')].filter(e => {
    const b = box(e); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.disabled;
  });
  out.n = ctrls.length;
  for (const e of ctrls) {
    let b = box(e);
    if (!inside(b)) {
      const s = scroller(e);
      if (!s) { out.unreachable.push(name(e) + ' off screen with no scroll box'); continue }
      const sb = box(s);
      const delta = (b.top + b.height / 2) - (sb.top + sb.height / 2);
      s.scrollTop = Math.min(Math.max(s.scrollTop + delta, 0), Math.max(0, s.scrollHeight - s.clientHeight));
      b = box(e);
      if (!inside(b)) out.unreachable.push(name(e) + ' still off screen after scrolling its box (' + Math.round(b.top) + '..' + Math.round(b.bottom) + ' of ' + vh + ')');
    }
    if (e.tagName === 'BUTTON' && (b.height < 43.5 || b.width < 43.5)) out.small.push(name(e) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
  }
  return JSON.stringify(out);
})()`;

(async () => {
  const B = await launchBrowser();
  const sizes = SIZES.filter(s => s[0] <= 600);
  if (!sizes.length) { console.log('FAIL t597: sizes.js has no phone size'); process.exit(1) }
  for (const [w, h] of sizes) {
    const p = await B.page(w, h, PAGE, true);
    await p.ev("window.__e='';window.onerror=m=>{window.__e+=m+';'};0");
    await new Promise(r => setTimeout(r, 200));
    const bad = [];
    for (const [state, js] of STATES) {
      await p.ev(js + ';0');
      let r;
      try { r = JSON.parse(await p.ev(AUDIT)); } catch (e) { bad.push(state + ': audit threw ' + String(e).slice(0, 80)); continue }
      if (r.err) { bad.push(state + ': ' + r.err); continue }
      if (r.hscroll > 1) bad.push(state + ': the overlay is ' + r.hscroll + ' px wider than the screen');
      if (r.unreachable.length) bad.push(state + ': ' + r.unreachable.join(' | '));
      if (r.small.length) bad.push(state + ': under 44 px to tap: ' + r.small.join(' | '));
    }
    const err = await p.ev('window.__e||""');
    if (err) bad.push('page error: ' + err);
    ok('every mini-game control is reachable and 44 px to tap at ' + w + 'x' + h + ' (' + STATES.length + ' states' + (bad.length ? '' : ', all pass') + ')', bad.length === 0);
    if (bad.length) bad.slice(0, 6).forEach(x => console.log('       ' + x));
    await p.close();
  }
  await B.close();
  console.log(fails ? 'FAILED ' + fails : 'MINI PHONE ALL PASSED (page md5 ' + PAGE_MD5 + ')');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL t597 crashed: ' + ((e && e.message) || e)); process.exit(1) });
