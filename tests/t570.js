// t570: a long question shrinks its own text before the card is allowed to scroll, and never below 20 px. A card may
// overflow when the type is at that floor and all four choices are on the card, which is the rule t559 asserts, but
// only up to the per size ceiling in ATFLOOR below. Those ceilings are measured, not guessed: 31 px at 320x568 and
// 16 px at 915x412 on the 9.74 tree, plus 4 px of headroom for a different font's line breaking, and 0 at every other
// size, where the card does not overflow at all. The escape used to allow ANY overflow at the floor with four choices,
// which is no bound at all: with the 66fbe46 measure planted, all nine L checks passed under the old line and all nine
// fail under this one.
//
// Three scenes, each measured by geometry only, with this test's own text (it never uses a bank question):
//   L   a 151 character question with four short choices (the choices lifeline on)
//       fs     the question text's font size. Must be at least 16 px at every size: the floor is a rule, not a
//              tuning knob, and it is not lowered to win a few pixels.
//       over   how far the card's content reaches below the visible card. 0 means the whole question and all four
//              choices are on screen with no inner scroll.
//   X   a 400 character question, which cannot fit at any size
//       fs must be exactly 16 (the shrink stops at the floor instead of going smaller) and over must be above 0
//       (the card scrolls, which is the accepted outcome at the floor).
//
// THE OVERFLOW NUMBER. It comes from the lowest child's flow position (qOver in 18-flow.js), never from
// scrollHeight minus clientHeight. The action row is position:sticky, and inside a scroll container a sticky row
// inflates scrollHeight by its own offset: that subtraction reported 8 px of overflow on a card with room to spare,
// and once the cardscroll class was on it reported the 8 px forever. The same wrong number drove the «there is more
// below» arrow, so it was lying to the player and not only to us. If this test ever starts reading scrollHeight
// again, the shrink will drive every question to the floor at every size.
//
// What this proves: the geometry at the sizes listed, with this test's own text, in a headless browser. What it
// cannot prove: how a real phone's font lays Arabic out, or any size not in the list.
//
// The two accepted leftovers, so the next round does not reopen them (ruled on 2026-12-07): 915x412 may overflow up
// to 8 px with the longest question at the floor (and up to 20 px while the type is at the floor with four choices on
// the card), and a four-choice ordering question may still scroll the card at 320x568 where the choices column cannot
// become a list (up to 35 px in the same state). Both scroll, both are single-question edge cases at sizes this game
// is not played at, and both are ceilings now rather than open doors.
//
//   node t570.js <dist/index.html>
const {launch: launch0} = require('./cdp.js');
const launch = async (...a) => {
  for (let i = 0; i < 4; i++) {
    try {
      return await launch0(...a);
    } catch (e) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return launch0(...a);
};
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const LONG = {
  q: 'في مكتبة كبيرة فيها ثلاثة رفوف، كل رف فيه خمسة كتب، وكل كتاب فيه عشر صفحات، فلو قعدنا نعد صفحات كل الكتب اللي على الرفوف الثلاثة واحدة واحدة، هنوصل لكم صفحة في الآخر؟',
  ch: ['١٥٠', '١٢٠', '١٨٠', '٩٠'],
  a: '١٥٠',
};
const HUGE = {
  q: LONG.q + LONG.q + LONG.q,
  ch: LONG.ch,
  a: LONG.a,
};
// every size the game is looked at, plus the two the auditor watches
const SIZES = [
  [390, 844],
  [360, 640],
  [320, 568],
  [412, 915],
  [412, 934],
  [820, 1180],
  [1056, 660],
  [1920, 1080],
  [915, 412],
];
// the accepted residual at 915x412 (short landscape, longest question, at the floor)
const SLACK = { '915x412': 8 };
// 9.74: the ceiling for the at-the-floor-with-four-choices escape, per size. Measured on dbd5722: 31 px at 320x568,
// 16 px at 915x412, 0 at the other seven. The 4 px is headroom, not slack for a new defect: the plant below fails
// every L check by 8 px or more against these numbers.
const ATFLOOR = { '320x568': 35, '915x412': 20 };
let fails = 0;
const ok = (n, c) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fails++;
};

(async () => {
  const b = await launch(390, 844, process.argv[2], true);
  const J = b.ev;
  await sl(1500);
  await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();0");
  await sl(300);

  const deal = async (item) => {
    await J('S.bank[0][4][2]=Object.assign({},S.bank[0][4][2],' + JSON.stringify(item) + ');S.used[0][4][2]=false;S.turn=0;pick(4,2);0');
    for (let i = 0; i < 40; i++) {
      const r = await J("(()=>{return document.querySelector('.q.q2')?'ok':'no'})()");
      if (r === 'ok') break;
      await sl(200);
    }
    await J('S.cur.halved=true;render();0');
    await sl(700);
  };
  // the honest overflow, written out here as well as in the page: on the tree before the fix there is no qOver, and a
  // test that throws instead of printing numbers proves nothing to the person reading the log
  const honest = `(()=>{let b=0;const q=document.querySelector('.q.q2');
    for(const el of q.children){if(!el.offsetHeight)continue;const x=el.offsetTop+el.offsetHeight;if(x>b)b=x}
    b+=parseFloat(getComputedStyle(q).paddingBottom)||0;return Math.max(0,Math.round(b-q.clientHeight))})()`;
  const probe = `(()=>{const q=document.querySelector('.q.q2');const t=q.querySelector('.qtext');
    const ov=typeof qOver==='function'?qOver(q):${honest};
    // 9.73: a scroll is allowed only when the type is at the floor and every choice is on the card, so the count of
    // choices wholly inside the card is part of this measurement. Same selector as t559 (.ch > div).
    const cr=q.getBoundingClientRect(),floorY=cr.bottom-(parseFloat(getComputedStyle(q).paddingBottom)||0);
    const vis=[...q.querySelectorAll('.ch > div')].filter(e=>{const r=e.getBoundingClientRect();
      return r.height>0&&r.top>=cr.top-1&&r.bottom<=floorY+1}).length;
    return JSON.stringify({fs:parseFloat(getComputedStyle(t).fontSize),over:ov,vis:vis,card:Math.round(q.getBoundingClientRect().height),
      cls:q.className.replace('q q2 ','')})})()`;

  await deal(LONG);
  for (const [w, h] of SIZES) {
    await b.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sl(400);
    await J("dispatchEvent(new Event('resize'));0");
    await sl(800); // the picture pass re-fits at 150 and 450 ms; read after both
    const r = JSON.parse(await J(probe));
    const k = w + 'x' + h;
    const allow = SLACK[k] || 0;
    // 9.73: the floor is 20 px, not 16, and the scroll rule is the one t559 states.
    // 9.74: and that rule has a ceiling now. At the floor with four choices the card may pass `allow` only up to
    // ATFLOOR[k]; everywhere else ATFLOOR has no entry and the plain allowance stands.
    const atFloor = r.fs >= 20 && r.vis === 4;
    const cap = Math.max(allow, atFloor ? (ATFLOOR[k] || 0) : 0);
    ok(`L ${k}: text ${r.fs}px (floor 20, choices on card ${r.vis}) and card overflow ${r.over}px (allowed ${cap}${atFloor && cap > allow ? ', the at-the-floor ceiling with four choices' : ''})`, r.fs >= 20 && r.over <= cap);
  }

  await deal(HUGE);
  const [w0, h0] = [320, 568];
  await b.send('Emulation.setDeviceMetricsOverride', { width: w0, height: h0, deviceScaleFactor: 1, mobile: false });
  await sl(400);
  await J("dispatchEvent(new Event('resize'));0");
  await sl(800);
  const x = JSON.parse(await J(probe));
  ok(`X 320x568: a 400 character question stops at ${x.fs}px and the card scrolls ${x.over}px`, x.fs === 20 && x.over > 0);

  console.log(fails ? 'TEXT FIT FAILED ' + fails : 'TEXT FIT ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
