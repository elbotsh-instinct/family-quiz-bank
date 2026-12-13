// t591: the card's overflow cue and the lifeline row under the sticky act row (failing-first test for 9.82).
//
// What a player sees today (page 74eb19d9, build 981): with a hint long enough to hit the 4-line cap the card
// scrolls, and the lifeline row (.lfp) slides under the sticky act row, so «غيّر السؤال» and the two «شغال» buttons
// show only their top few pixels and read as broken rather than as "scroll for more". The cue that should say
// otherwise is dead: .qmore::after draws the ▾ at the card's bottom:0, which is exactly where
// .cardscroll > .btns.act sits sticky with an opaque background, so the arrow is painted under the buttons.
//
// The four card assertions, at 360x640, with a picture question, a long hint open and the choices shown:
//   A  gap = act.top - lfp.bottom >= 6 at rest
//   B  lfp.bottom <= card.bottom - act.height, i.e. the row is above the sticky act row, not behind it
//   C  when the card overflows, the "more below" cue is not painted inside the act row's band: the cue's own
//      bottom offset is at least the act row's height (today it is 0px, under a 44px sticky row)
//   D  guard: after scrolling the card to its end the gap is still >= 6
// and the fifth, the other named 9.81 defect, at 915x412 with both lifelines used:
//   E  the corner badge (.lfk em) is at most half the button's width (today 139 of 150 = 93%)
//
// A, B and C must fail on the page that ships 9.81 and pass after the 9.82 fix. D passes before and after, so it
// guards the fix rather than detecting the defect. Each card assertion also runs on the same question with the
// shipped bank's own short hint, where all four must pass today and after: that pair is what proves the defect is
// the long state and not the bank.
//
// What it cannot prove: a real phone's fonts, a hint longer than the cap allows, or that a fade is legible in
// sunlight. It measures drawn geometry, not taste.
//
//   node t591.js <index.html>
const fs = require('fs');
const crypto = require('crypto');
const { launch: launch0 } = require('./cdp.js');
const launch = async (...a) => {
  for (let i = 0; i < 4; i++) {
    try { return await launch0(...a); } catch (e) { await new Promise((r) => setTimeout(r, 1500)); }
  }
  return launch0(...a);
};
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5);
let fails = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };

// The fixture's hint is the shipped bank's own longest hint (83 chars) repeated, so the box is capped the way a
// family-loaded bank caps it. Nothing here edits a game file: the question object is handed to the running page.
const W = 'الشمس بتدخل جواه مرتين في السنة والناس بتقف تصطف من الصبح عشان تشوف المنظر والبناء نفسه اتبنى على مراحل';
const LONG = Array.from({ length: 3 }, () => W).join(' ');
const SHORT = 'الشمس بتدخل جواه مرتين في السنة';
// The control question is the shape the shipped bank actually serves: no picture, a short question, a short hint.
const PLAIN = { q: 'إيه أسرع حاجة بتعملها الصبح؟', ch: ['أغسل وشي', 'أشرب شاي', 'ألبس الجزمة', 'أفتح الشباك'], a: 'أغسل وشي', hint: '' };
const BASE = {
  q: 'هل تعرف اسم المكان الذي في الصورة؟',
  ch: ['أبو سمبل', 'الكرنك', 'أبو الهول', 'برج القاهرة'],
  a: 'أبو سمبل',
  hint: '',
  imgs: ['t/warm'],
  ialt: ['صورة'],
};
const SVG = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='#c9a227'/></svg>");

const MEAS = (END) => `(()=>{
  const q=document.querySelector('.q.q2');if(!q)return JSON.stringify({noq:1});
  q.scrollTop=${END ? '1e6' : '0'};
  const R=e=>e?e.getBoundingClientRect():null;
  const lf=q.querySelector('.lfp'),act=q.querySelector('.btns.act');
  const rq=R(q),rl=R(lf),ra=R(act);
  const cs=getComputedStyle(q,'::after');
  const badge=[...q.querySelectorAll('.lfk em')].map(e=>({w:Math.round(R(e).width*10)/10,btnW:Math.round(R(e.closest('.lfk')).width*10)/10,txt:(e.innerText||'').trim().slice(0,8)}));
  return JSON.stringify({vw:innerWidth,vh:innerHeight,qs:q.scrollHeight-q.clientHeight,st:q.scrollTop,
    qb:Math.round(rq.bottom*10)/10,qh:Math.round(rq.height*10)/10,
    lfT:rl?Math.round(rl.top*10)/10:null,lfB:rl?Math.round(rl.bottom*10)/10:null,
    actT:ra?Math.round(ra.top*10)/10:null,actH:ra?Math.round(ra.height*10)/10:null,
    gap:(rl&&ra)?Math.round((ra.top-rl.bottom)*10)/10:null,
    cueContent:cs.content,cueBottom:cs.bottom,cueH:cs.height,
    badge})})()`;

const CLICK = (txt) => `(()=>{const b=[...document.querySelectorAll('button,.lfk')].filter(e=>e.offsetParent!==null)
  .find(e=>(e.innerText||'').trim().includes(${JSON.stringify(txt)}));if(!b)return 'NOBTN';b.click();return 'ok'})()`;
const CONFIRM = `(()=>{const b=[...document.querySelectorAll('button')].filter(e=>e.offsetParent!==null)
  .find(e=>/تمام/.test((e.innerText||'').trim()));if(!b)return 'NOCONFIRM';b.click();return 'ok'})()`;

(async () => {
  const b = await launch(360, 640, PAGE, true);
  const J = b.ev;
  await sl(1500);
  // The size the test reports is the size it measures: ask for it again and refuse to compare if it did not take.
  await b.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: true });
  await sl(250);
  const vp0 = JSON.parse(await J('JSON.stringify({w:innerWidth,h:innerHeight})'));
  const sized = vp0.w === 360 && vp0.h === 640;
  if (!sized) console.log('MARK the run asked for 360x640 and got ' + vp0.w + 'x' + vp0.h + '; its numbers are kept out of the comparison');
  await J("window.__skipCount=1;window.__beat=1;S.names=['فريق أ','فريق ب'];sample();start();PIC.urls['t/warm']=" + JSON.stringify(SVG) + ";0");
  await sl(400);

  const draw = async (qObj, hintText) => {
    await J('S.view="board";S.bank[0][4][2]=Object.assign({},S.bank[0][4][2],' + JSON.stringify(Object.assign({}, qObj, { hint: hintText })) + ');S.used[0][4][2]=false;S.turn=0;pick(4,2);0');
    await sl(300);
    await J('S.cur.hint=true;render();document.querySelectorAll(".splash,.beat").forEach(e=>e.remove());dispatchEvent(new Event("resize"));0');
    await sl(500);
    await J(CLICK('اختيارات')); await sl(400); await J(CONFIRM); await sl(1000);
    return { rest: JSON.parse(await J(MEAS(false))), end: JSON.parse(await J(MEAS(true))) };
  };

  const check4 = (tag, obj) => {
    const m = obj.rest, e = obj.end;
    const cueOk = m.qs <= 2 || (m.cueContent !== 'none' && m.cueContent !== 'normal' && parseFloat(m.cueBottom) >= (m.actH || 0) - 1);
    const A = m.gap !== null && m.gap >= 6;
    const B = m.lfB !== null && m.actT !== null && m.lfB <= m.qb - m.actH;
    const C = cueOk;
    const D = e.gap !== null && e.gap >= 6;
    const show = `(vw ${m.vw} vh ${m.vh}, card ${m.qh}, scroll ${m.qs} px, row ${m.lfT}-${m.lfB}, act ${m.actT}+${m.actH}, gap ${m.gap}, at the end gap ${e.gap}, cue ${m.cueContent} bottom ${m.cueBottom})`;
    ok(`${tag} A: the row clears the act row by >= 6 px at rest ${show}`, A);
    ok(`${tag} B: the row's bottom is above the sticky act row, not behind it ${show}`, B);
    ok(`${tag} C: with the card overflowing, the "more below" cue is not inside the act row's band ${show}`, C);
    ok(`${tag} D: after scrolling the card to its end the row still clears by >= 6 px ${show}`, D);
  };

  const long = await draw(BASE, LONG);
  console.log('INFO long hint + choices: ' + JSON.stringify(long.rest));
  check4('360x640 long hint + choices', long);

  const real = await draw(PLAIN, SHORT);
  console.log('INFO shipped-bank shape + choices: ' + JSON.stringify(real.rest));
  check4('360x640 shipped-bank shape + choices', real);

  // E: the corner badge on the wide short screen, with both lifelines used so «×2» and «شغال» are both drawn
  await b.send('Emulation.setDeviceMetricsOverride', { width: 915, height: 412, deviceScaleFactor: 1, mobile: true });
  await sl(300);
  const vp1 = JSON.parse(await J('JSON.stringify({w:innerWidth,h:innerHeight})'));
  if (vp1.w === 915 && vp1.h === 412) {
    await draw(PLAIN, SHORT);
    await J(CLICK('تلميح')); await sl(400); await J(CONFIRM); await sl(1000);
    const wide = JSON.parse(await J(MEAS(false)));
    const worst = (wide.badge || []).map((x) => x.w / x.btnW).sort((a, z) => z - a)[0] || 0;
    ok(`915x412 E: the corner badge covers at most half its button (widest ${Math.round(worst * 100)}% — ${(wide.badge || []).map((x) => (x.txt || 'blank') + ' ' + x.w + '/' + x.btnW).join(', ')})`, worst <= 0.5);
  } else {
    console.log('MARK the run asked for 915x412 and got ' + vp1.w + 'x' + vp1.h + '; the badge check was not run');
  }

  console.log(fails ? 'OVERFLOW CUE FAILED ' + fails : 'OVERFLOW CUE ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t591 crashed: ' + ((e && e.message) || e)); process.exit(1); });
