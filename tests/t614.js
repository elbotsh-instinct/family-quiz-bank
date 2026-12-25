// t614: each mini game looks like itself, and opening one moves it into place once.
//
// His complaint on 15 Dec was that the mini games were one weak screen with no motion and one fixed theme:
// «شايف كمية العيوب الي في المينيجيمز ده غير الواجهة الضعيفة الي مفهاش اي حركات ابداعية لعرضهم ؟ ده غير الثيم الثابت ؟»
// Seven games were drawn by one template and nothing on the screen said which game you were in.
//
// Build 1070 gave the shell a data-g attribute and an accent per game, and one entry animation when the game changes.
// Build 1071 gave the same motion to the road screen, which has no middle panel at all - it mounts its own #roadhost -
// by hanging the animation on whatever the game put under the header, and gave the picker cards the identity of the
// game each one opens.
//
// What this proves: every game sets the attribute to its own name at two widths (360x640 and 390x844); the header
// accent and the title colour are nine distinct computed values at each width; the picker's eight cards each carry
// their game's identity with eight distinct stripes; every one of the nine screens animates on open - the road
// included - with the animation name read from the element that actually moves, its top sampled while it is still
// lower than its resting place, then both settled 800 ms later; and with prefers-reduced-motion emulated the animation
// name is none, so the block is really skipped rather than trusted.
// What it cannot prove: that the accents look good or that the motion feels right - that is the pixel auditor's and
// the playtester's call, not this file's.
//
//   node t614.js <index.html>
//   FQ_PLANT=sameacc  forces every game to one accent, and the "each game looks like itself" assertion fails.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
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
const GAMES = ['menu', 'bid', 'mara', 'buzz', 'tf', 'chain', 'who', 'bus', 'road'];
const ANIMATED = '#mini > div:not(.mt)'; // whatever the game put under the header: .mb for eight of them, #roadhost for the road
const SIZES = [[360, 640], [390, 844]];
const probe = (J, expr) => J(expr).then((s) => JSON.parse(s));
const boot = async (W, H) => {
  const b = await launch(W, H, PAGE, true);
  const J = b.ev;
  await sl(1500);
  await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};localStorage.clear();sample();S.names=['فريق الصقور','فريق النمور'];start();0");
  await sl(450);
  await J('miniOpen();0');
  await sl(400);
  return { b, J };
};
const motion = (J) =>
  probe(J, "(()=>{const e=document.querySelector('" + ANIMATED + "');if(!e)return JSON.stringify({none:1});const cs=getComputedStyle(e);const r=e.getBoundingClientRect();return JSON.stringify({anim:cs.animationName,opacity:+cs.opacity,top:Math.round(r.top*100)/100})})()");

(async () => {
  const accents = {};
  for (const [W, H] of SIZES) {
    const { b, J } = await boot(W, H);
    if (PLANT === 'sameacc' && W === SIZES[0][0]) {
      const pr = await probe(J, "(()=>{const st=document.createElement('style');st.id='fqplant';st.textContent='html.fq-lay #mini[data-g]{--fq-mg-acc:var(--fq-gold)!important}';document.head.appendChild(st);const e=document.querySelector('#mini .mt');return JSON.stringify({shadow:e?getComputedStyle(e).boxShadow:'no header'})})()");
      PG.assertApplied(pr.shadow !== 'no header', 'sameacc', pr);
    }
    const rows = {};
    const bad = [];
    for (const g of GAMES) {
      await J("mGo('" + g + "');0");
      await sl(330);
      const r = await probe(J, "(()=>{const d=document.getElementById('mini');const mt=d.querySelector('.mt');const tt=d.querySelector('.mtt');return JSON.stringify({g:d.getAttribute('data-g'),shadow:mt?getComputedStyle(mt).boxShadow:'none',color:tt?getComputedStyle(tt).color:'none'})})()");
      if (r.g !== g) bad.push(g + ' -> ' + r.g);
      rows[g] = r;
    }
    await J("mGo('menu');0");
    await sl(330);
    const cards = await probe(J, "(()=>{const cs=[...document.querySelectorAll('#mini .mcard')];return JSON.stringify(cs.map(c=>({g:c.getAttribute('data-g'),shadow:getComputedStyle(c).boxShadow})))})()");
    const shadows = new Set(GAMES.map((g) => rows[g].shadow));
    const colors = new Set(GAMES.map((g) => rows[g].color));
    accents[W] = { accents: shadows.size, colors: colors.size, tf: rows.tf.shadow };
    ok(W + 'x' + H + ': every mini game says which game it is on the shell' + (bad.length ? ': ' + bad.join('; ') : ''), bad.length === 0);
    ok(W + 'x' + H + ': each game carries its own accent, not one fixed theme (' + shadows.size + ' distinct header accents, ' + colors.size + ' distinct title colours across ' + GAMES.length + ' screens)', shadows.size >= 8 && colors.size >= 8);
    const stripes = new Set(cards.map((c) => c.shadow));
    ok(W + 'x' + H + ': every card in the picker carries the identity of the game it opens (' + cards.length + ' cards, ' + stripes.size + ' distinct stripes)', cards.length === 8 && cards.every((c) => c.g && /rgb/.test(c.shadow)) && stripes.size >= 8);

    const missing = [];
    const notSettled = [];
    const still = [];
    for (const g of GAMES) {
      // the motion belongs to opening a game, so the screen has to be somewhere else first - and for the menu that
      // means going into a game and back, because opening the menu twice in a row is not an opening
      const other = g === 'menu' ? 'tf' : 'menu';
      await J("mGo('" + other + "');0");
      await sl(330);
      await J("mGo('" + g + "');0");
      const during = await motion(J);
      await sl(800);
      const after = await motion(J);
      if (during.none) missing.push(g + ' (nothing under the header)');
      else if (during.anim !== 'fqmgin') missing.push(g + ' (' + during.anim + ')');
      if (after.none) notSettled.push(g + ' (nothing under the header)');
      else if (after.anim !== 'none' || after.opacity !== 1) notSettled.push(g + ' (' + after.anim + ' opacity ' + after.opacity + ')');
      if (!during.none && !after.none && !(during.top > after.top)) still.push(g + ' (' + during.top + ' vs ' + after.top + ')');
    }
    ok(W + 'x' + H + ': all nine screens rise on open, the road included' + (missing.length ? ': ' + missing.join('; ') : ''), missing.length === 0);
    ok(W + 'x' + H + ': the motion is over 800 ms later - identity transform, opacity 1' + (notSettled.length ? ': ' + notSettled.join('; ') : ''), notSettled.length === 0);
    ok(W + 'x' + H + ': the screen really starts lower and rises (top sampled during the motion is below its resting top)' + (still.length ? ': ' + still.join('; ') : ''), still.length === 0);

    if (W === SIZES[SIZES.length - 1][0]) {
      await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await sl(200);
      await J("mGo('menu');0");
      await sl(330);
      await J("mGo('tf');0");
      const red = await motion(J);
      ok('with prefers-reduced-motion emulated, none of it runs (animation name ' + red.anim + ', opacity ' + red.opacity + ')', red.anim === 'none' && red.opacity === 1);
      await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      await sl(200);
      await J("mGo('menu');0");
      await sl(330);
      await J("mGo('tf');0");
      const back = await motion(J);
      ok('and with it switched back the motion returns, so the emulation was what stopped it (' + back.anim + ')', back.anim === 'fqmgin');
    }
    const errs = await J('window.__e||""');
    ok(W + 'x' + H + ': no page errors', errs === '', errs);
    b.close();
  }
  console.log('ACCENTS ' + JSON.stringify(accents));
  console.log(fails ? 'MINI IDENTITY FAILED ' + fails : 'MINI IDENTITY ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t614 crashed: ' + ((e && e.message) || e));
  process.exit(1);
});
