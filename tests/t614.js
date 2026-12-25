// t614: each mini game looks like itself, and opening one moves it into place once.
//
// His complaint on 15 Dec was that the mini games were one weak screen with no motion and one fixed theme:
// «شايف كمية العيوب الي في المينيجيمز ده غير الواجهة الضعيفة الي مفهاش اي حركات ابداعية لعرضهم ؟ ده غير الثيم الثابت ؟»
// Seven games were drawn by one template and nothing on the screen said which game you were in.
//
// Build 1070 gives the shell a data-g attribute and an accent per game, and one entry animation that runs when the game
// changes and not on every answer. What this proves: every game sets the attribute to its own name; the accent the
// player sees on the header (its underline and the title's colour) really is different per game, read as computed
// style rather than assumed from the stylesheet; the entry animation is present while the game opens, is gone 600 ms
// later, and is NOT re-added when the same game redraws an answer; and the animation rule sits inside the
// prefers-reduced-motion: no-preference block, so a device asking for less motion gets none of it.
// What it cannot prove: that the accents look good, or what a player feels about the motion - that is the pixel
// auditor's and the playtester's call, not this file's.
//
//   node t614.js <index.html>
//   FQ_PLANT=sameacc  forces every game to one accent, and the "each game looks like itself" assertion fails.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs = require('fs');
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
(async () => {
  const b = await launch(390, 844, PAGE, true);
  const J = b.ev;
  await sl(1500);
  await J("window.__skipCount=1;localStorage.clear();sample();S.names=['فريق الصقور','فريق النمور'];start();0");
  await sl(500);
  await J('miniOpen();0');
  await sl(400);
  if (PLANT === 'sameacc') {
    const pr = await J("(()=>{const st=document.createElement('style');st.id='fqplant';st.textContent='html.fq-lay #mini[data-g]{--fq-mg-acc:var(--fq-gold)!important}';document.head.appendChild(st);const e=document.querySelector('#mini .mt');return JSON.stringify({shadow:e?getComputedStyle(e).boxShadow:'no header'})})()");
    PG.assertApplied(JSON.parse(pr).shadow !== 'no header', 'sameacc', JSON.parse(pr));
  }
  const seen = {};
  const attrBad = [];
  for (const g of GAMES) {
    await J("mGo('" + g + "');0");
    await sl(350);
    const r = JSON.parse(
      await J("(()=>{const d=document.getElementById('mini');const mt=d.querySelector('.mt');const tt=d.querySelector('.mtt');const mc=d.querySelector('.mc');return JSON.stringify({g:d.getAttribute('data-g'),shadow:mt?getComputedStyle(mt).boxShadow:'none',color:tt?getComputedStyle(tt).color:'none',anim:mc?getComputedStyle(mc).animationName:'none',cls:d.className})})()"),
    );
    if (r.g !== g) attrBad.push(g + ' -> ' + r.g);
    seen[g] = r;
  }
  console.log('ACCENTS ' + JSON.stringify(Object.fromEntries(GAMES.map((g) => [g, seen[g].shadow]))));
  ok('every mini game says which game it is on the shell' + (attrBad.length ? ': ' + attrBad.join('; ') : ''), attrBad.length === 0);
  const shadows = new Set(GAMES.map((g) => seen[g].shadow));
  const colors = new Set(GAMES.map((g) => seen[g].color));
  ok('each game carries its own accent on the header, not one fixed theme (' + shadows.size + ' distinct header accents, ' + colors.size + ' distinct title colours across ' + GAMES.length + ' screens)', shadows.size >= 8 && colors.size >= 8);
  const missing = GAMES.filter((g) => !/rgb/.test(seen[g].shadow));
  ok('the accent is a drawn rule on the header, not a value nobody sees' + (missing.length ? ': missing on ' + missing.join(',') : ''), missing.length === 0);
  await J("mGo('tf');0");
  await sl(60);
  const on = await J("(()=>{const d=document.getElementById('mini');const c=document.querySelector('#mini .mc');return JSON.stringify({cls:d.className,anim:c?getComputedStyle(c).animationName:'none'})})()");
  const o = JSON.parse(on);
  ok('opening a game plays its entry motion', /mgin/.test(o.cls) && o.anim === 'fqmgin', on);
  await sl(800);
  const off = await J("(()=>{const d=document.getElementById('mini');const c=document.querySelector('#mini .mc');return JSON.stringify({cls:d.className,anim:c?getComputedStyle(c).animationName:'none'})})()");
  const of = JSON.parse(off);
  ok('the motion is over after 600 ms and the class is gone, so it is not left running', !/mgin/.test(of.cls) && of.anim === 'none', off);
  await J('mRender();0');
  await sl(80);
  const redraw = await J("document.getElementById('mini').className");
  ok('an answer redrawing the same game does not replay the entry motion', !/mgin/.test(redraw), redraw);
  const src = fs.readFileSync(PAGE, 'utf8');
  const at = src.indexOf('#mini.mgin .mc');
  const before = at > 0 ? src.slice(Math.max(0, at - 3000), at) : '';
  const lastMedia = before.lastIndexOf('@media');
  const guard = lastMedia >= 0 && /prefers-reduced-motion:\s*no-preference/.test(before.slice(lastMedia, lastMedia + 80));
  ok('with reduced motion asked for, none of it runs - the rule sits inside the no-preference block', at > 0 && guard, JSON.stringify({ foundRule: at > 0, guard }));
  const errs = await J('window.__e||""');
  ok('no page errors', errs === '', errs);
  b.close();
  console.log(fails ? 'MINI IDENTITY FAILED ' + fails : 'MINI IDENTITY ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t614 crashed: ' + ((e && e.message) || e));
  process.exit(1);
});
