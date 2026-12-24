// t573: a picture question on a short phone, where the chip is the picture's only door.
//
// The design this tests, in one line: at 635 px of stage height or less the picture row leaves the card on purpose
// (64-stage-960.css, and its comment records why: 29 px of the lifeline row pushed into the answer bar at 915x412,
// 63 px of empty card under the bar at 320x568), and the header chip opens the picture in an overlay. Above that
// height the picture is inline in the card and the chip is not shown.
//
// What it proves:
//   SHORT (320x568, 360x440)  the picture is drawn at 96x72 or more, contain, and a tap on it opens the overlay
//                             (an <img> with a src and a drawn box), so a player can see there is a picture behind the
//                             button. Tapping it opens the overlay, the picture inside is drawn with a box that is not
//                             zero, and the overlay's ✕ closes it again: 1 overlay, then 0.
//   TALL  (360x640, 390x844)  the picture is inline in the card and drawn with a non-zero box, and no chip is shown.
//
// Why this test exists at all: t571 asked about a picture question at these sizes and was green while the picture was
// 0x0 on 320x568, because at 320 the app takes the chip path and t571 measured the chip, not a drawn image. The test
// was asking a different question than the one we believed it asked, the same way every test in the tree ran with
// a flag that switched the first screen off, and never saw the home screen. A green line only means what the test actually measured.
//
// What it cannot prove: a real bank picture's file size or ratio (this one is 400x300), how a real phone's font changes
// the room above the card, whether the overlay is readable to a person, or any size not listed.
//
// Plants, each of which must make this test fail:
//   FQ_PLANT=nochip     hides the chip on the short screens                          -> SHORT fails
//   FQ_PLANT=nothumb    removes the thumbnail's src                                  -> SHORT fails
//   FQ_PLANT=noopen     stops the chip's tap from opening the overlay                -> SHORT fails
//
//   node t573.js <dist/index.html>
// 9.72: no switch needed, see the note in t572.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const { launch: launch0 } = require('./cdp.js');
const PG = require('./plantguard.js');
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
let fails = 0;
const ok = (n, c, extra) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
  if (!c) fails++;
};
const PLANT = process.env.FQ_PLANT || '';
const page = process.argv[2];
if (!page) {
  console.log('FAIL no page given');
  process.exit(1);
}
const SHORT = [[320, 568], [360, 440]];
const TALL = [[360, 640], [390, 844]];
const SVG = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='#f2efe6'/><circle cx='200' cy='150' r='80' fill='#7a3b2e'/></svg>");
const PLANT_CSS =
  PLANT === 'nochip' ? '.q.q2 .pics.one img.pic{display:none!important}' : PLANT === 'nothumb' ? '.q.q2 .pictap .pthmb{display:none!important}' : '';

async function deal(b) {
  const J = b.ev;
  await sl(1800);
  await J("window.__skipCount=1;S.names=['فريق النجوم','فريق الصقور'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");
  let splashGone = false;
  for (let i = 0; i < 40; i++) {
    if (!(await J("!!document.querySelector('.splash')"))) {
      splashGone = true;
      break;
    }
    await sl(100);
  }
  await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();0");
  await sl(600);
  await J(
    "(()=>{PIC.urls['t/g']=" + JSON.stringify(SVG) + ";const q=S.bank[S.turn][0][0];q.q='ما هذا الشيء في الصورة؟';q.imgs=['t/g'];q.ialt=[];render();if(typeof fitCard==='function')fitCard();return 0})()"
  );
  await sl(1400);
  // 10.3 (1068): every plant proves it landed before the measurement reads the card
  if (PLANT === 'noopen') {
    PG.guardEnv('FQ_PLANT', PLANT);
    const left = await J("(()=>{document.querySelectorAll('.q.q2 .pictap').forEach(function(b){b.dataset.pid='x';});const p=document.querySelector('.q.q2 img.pic');if(p)p.removeAttribute('src');const p2=document.querySelector('.q.q2 img.pic');return p2?(p2.getAttribute('src')||'').length:-1})()");
    PG.assertApplied(left === 0, 'noopen', { pictureSrcLength: left });
  }
  if (PLANT_CSS) {
    PG.guardEnv('FQ_PLANT', PLANT);
    const sel = PLANT === 'nochip' ? '.q.q2 .pics.one img.pic' : '.q.q2 .pictap .pthmb';
    // PLANT is Node's, not the page's: interpolated here, because the first version of this line read it inside the
    // evaluated string and threw ReferenceError instead of measuring - the same mistake as t583's f()
    const got = await J("(()=>{const st=document.createElement('style');st.id='fqplant-"+PLANT+"';st.textContent=" + JSON.stringify(PLANT_CSS) + ";document.head.appendChild(st);const e=document.querySelector(" + JSON.stringify(sel) + ");return e?String(getComputedStyle(e).display):'no element for '+ " + JSON.stringify(sel) + "})()");
    await sl(300);
    PG.assertApplied(String(got) === 'none', PLANT, { selector: sel, display: got });
  }
  return splashGone;
}

const MEASURE = `(()=>{const c=document.querySelector('.q.q2');if(!c)return JSON.stringify({n:0});
  const g=e=>{if(!e)return null;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return {w:Math.round(r.width),h:Math.round(r.height),disp:cs.display,vis:cs.visibility,fit:cs.objectFit}};
  const chip=c.querySelector('.pictap'),th=chip?chip.querySelector('.pthmb'):null,row=c.querySelector('.pics.one'),img=row?row.querySelector('img.pic'):null;
  return JSON.stringify({n:1,chip:g(chip),chipShown:!!(chip&&chip.getBoundingClientRect().width>0&&chip.getBoundingClientRect().height>0),
    thumb:g(th),thumbSrc:!!(th&&th.getAttribute('src')),
    row:g(row),img:g(img),nat:img?img.naturalWidth+'x'+img.naturalHeight:null})})()`;

(async () => {
  for (const [W, H] of SHORT) {
    const tag = W + 'x' + H;
    let b;
    try {
      b = await launch(W, H, page, false);
    } catch (e) {
      ok(tag + ' browser', false, String(e).slice(0, 120));
      continue;
    }
    try {
      ok(tag + ': the turn splash leaves the screen', await deal(b));
      const m = JSON.parse(await b.ev(MEASURE));
      // 9.86: on a short stage the picture no longer leaves the row. It is drawn at 72 px on its short side and the
      // card takes the scroll, because a picture question the player cannot see the picture for is not a picture
      // question. The chip stands down while the row draws, so the drawn picture is the way in.
      // 1021: the door is one of two, and which one is the card's decision, not the test's. 18-flow.js marks the card
      // picthumb when it overflows with the picture row in it; the row then gives way to the chip, and the chip opens the
      // same overlay. 360x440 overflows with the row in, so it takes the chip; 320x568 does not, so it draws the row.
      // What must hold at every short size is that the player has exactly one door and that the door opens a drawn
      // picture. The assertion this replaces demanded the drawn row at both sizes and called the page wrong at 440.
      const drawn = !!m.img && m.img.disp !== 'none' && m.img.w >= 96 && m.img.h >= 72;
      const chipped = m.chipShown === true && !!m.chip && m.chip.w >= 44 && m.chip.h >= 44 && m.thumbSrc === true && !!m.thumb && m.thumb.w > 0 && m.thumb.h > 0;
      ok(tag + ' SHORT the picture has a door (' + (drawn ? 'row ' + m.img.w + 'x' + m.img.h : chipped ? 'chip ' + m.chip.w + 'x' + m.chip.h : 'neither') + ')', drawn || chipped, JSON.stringify({ img: m.img, chip: m.chip, row: m.row, nat: m.nat }));
      ok(tag + ' SHORT exactly one door: the row draws xor the chip is shown', drawn !== m.chipShown, JSON.stringify({ drawn: drawn, chipShown: m.chipShown }));
      ok(tag + ' SHORT a drawn picture is not cropped (object-fit ' + (m.img ? m.img.fit : 'none') + ')', !drawn || m.img.fit === 'contain', JSON.stringify(m.img));
      const open = JSON.parse(
        await b.ev("(()=>{const im=document.querySelector('.q.q2 .pics.one img.pic');const chip=document.querySelector('.q.q2 .pictap');const ch=(im&&im.getBoundingClientRect().width>1)?im:chip;if(ch)ch.dispatchEvent(new MouseEvent('click',{bubbles:true}));return new Promise(function(r){setTimeout(function(){const oz=document.querySelectorAll('.picoz');const im=oz[0]?oz[0].querySelector('img'):null;const rr=im?im.getBoundingClientRect():null;r(JSON.stringify({overlays:oz.length,img:rr?Math.round(rr.width)+'x'+Math.round(rr.height):null,close:!!(oz[0]&&oz[0].querySelector('.picozx'))}))},700)})})()")
      );
      ok(tag + ' SHORT tapping the door opens the overlay', open.overlays === 1, JSON.stringify(open));
      ok(tag + ' SHORT the opened picture is drawn, not a zero box (' + open.img + ')', !!open.img && open.img !== '0x0', JSON.stringify(open));
      ok(tag + ' SHORT the overlay has a close button', open.close === true);
      const closed = JSON.parse(
        await b.ev("(()=>{const x=document.querySelector('.picozx');if(x)x.click();return new Promise(function(r){setTimeout(function(){r(JSON.stringify({overlays:document.querySelectorAll('.picoz').length}))},400)})})()")
      );
      ok(tag + ' SHORT the close button closes it again', closed.overlays === 0, JSON.stringify(closed));
    } catch (err) {
      ok(tag + ' run', false, String(err).slice(0, 160));
    } finally {
      try {
        b.close();
      } catch (e) {}
    }
  }
  for (const [W, H] of TALL) {
    const tag = W + 'x' + H;
    let b;
    try {
      b = await launch(W, H, page, false);
    } catch (e) {
      ok(tag + ' browser', false, String(e).slice(0, 120));
      continue;
    }
    try {
      ok(tag + ': the turn splash leaves the screen', await deal(b));
      const m = JSON.parse(await b.ev(MEASURE));
      ok(tag + ' TALL the picture is inline in the card (' + (m.img ? m.img.w + 'x' + m.img.h : 'none') + ')', !!m.img && m.img.w > 0 && m.img.h > 0, JSON.stringify({ img: m.img, row: m.row, nat: m.nat }));
      ok(tag + ' TALL no chip is shown', m.chipShown === false, JSON.stringify(m.chip));
    } catch (err) {
      ok(tag + ' run', false, String(err).slice(0, 160));
    } finally {
      try {
        b.close();
      } catch (e) {}
    }
  }
  console.log(fails ? 'PICTURE CHIP FAILED ' + fails : 'PICTURE CHIP ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
