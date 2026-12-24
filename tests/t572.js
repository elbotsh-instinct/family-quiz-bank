// t572: the app's first screen, on a clean load with no parameters and no saved game.
//
// What it proves:
//   HOME     #home exists after a clean load, it is drawn (a box with height, not display:none / visibility:hidden),
//            its side panel holds the menu, and the game name «مسابقة العيلة» is drawn inside that panel. This is
//            the screen the family sees first; on the 9.68 tree before this fix #home was never built at all,
//            because the boot called openHome() while the page was still parsing, before 21-room-scene.js had
//            assigned FQ.hScene. openHome() threw, the catch filed it in DIAG, and the setup screen stayed.
//   LOUD     nothing was swallowed on the way there: DIAG carries no entry from the boot, and the page printed no
//            console.error during load. The catch that hid the bug above was silent, so a silent catch is itself a
//            failure now. The DIAG check matches any entry filed by 19-board-and-turns.js under any label, and any
//            entry that reads like a TypeError, because the pre-fix tree filed it under a line number that did not
//            even exist.
//   TITLE    the panel is never scrolled past its own top: at every size the menu's first block (the logo and the
//            game name) sits inside the panel's box and its top is not above the panel's top edge. The 9.68 tree
//            pushed it 56.1 px above at 320x568, 97.1 px at 360x440 and 33.1 px at 360x640 (justify-content:center
//            on a panel whose content is taller than the panel), and no scroll can reach a negative offset. When the
//            content is taller than the panel, the panel must still reach its last pixel.
//
// How it runs, at every size:
//   load 1  a plain load, nothing injected: the contract, measured on the screen a first-time visitor gets
//   load 2  the same page with a recorder injected before the document: the same contract again, plus the console
//           check, because an error printed at load is only visible to a script that was already running
// A plant changes load 2 and only load 2, so the contract assertions that pass on load 1 are the same ones that
// fail with a plant in place. A plant that shows up in the numbers but leaves the run green proves nothing.
// The ordering defect itself has no plant: neither FQ.hScene nor openHome can be replaced from outside the app's own
// scope (a plant that tried both left this test green, so it was removed rather than kept as decoration). It is
// proved by running this test against the 9.68 tree before the fix: 7 FAIL at 320x568, 12 FAIL over two sizes.
//
// What it cannot prove: how a real phone's font wraps the Arabic title (the browser's own text is measured, at the
// sizes listed, so the wrap at those sizes is real), the effect of a saved game on the menu, any size not listed, or
// anything about the room scene's artwork.
//
// Plants, each of which must make this test fail (a test never seen failing is not a test):
//   FQ_PLANT=center   forces the panel back to justify-content:center            -> TITLE fails
//   FQ_PLANT=nohome   removes #home after it is built                            -> HOME fails
//   FQ_PLANT=err      prints one console.error at load                           -> LOUD fails
//
//   node t572.js <dist/index.html> [sizes-json]
// 9.72: this test measures the first screen itself, so it asks the harness to leave it alone: KEEP_HOME stops the one
// real click on «لعبة جديدة» that the harness now makes for every other test, the way a person starts the game.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
process.env.KEEP_HOME = '1';
const { launch: launch0 } = require('./cdp.js');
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
const { sizes } = require('./sizes.js'); // the shared list, see tests/sizes.js
const PG = require('./plantguard.js');
const SIZES = sizes(process.argv);
const PLANT = process.env.FQ_PLANT || '';
const page = process.argv[2];
if (!page) {
  console.log('FAIL no page given');
  process.exit(1);
}

// injected before load 2's document: an error recorder, and the plant, which always runs before the app's own boot
const PRE = `window.__errs=[];
var __oe=console.error;
console.error=function(){try{window.__errs.push([].join.call(arguments,' '))}catch(e){};__oe.apply(console,arguments)};
addEventListener('error',function(e){try{window.__errs.push('onerror: '+e.message)}catch(x){}});
${PLANT === 'center' ? "addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.id='fqplant-center';s.textContent='#home .hside{justify-content:center !important}';document.head.appendChild(s);var e=document.querySelector('#home .hside');window.__plantCheck=e?getComputedStyle(e).justifyContent:'no .hside'});" : ''}
${PLANT === 'nohome' ? "addEventListener('DOMContentLoaded',function(){setTimeout(function(){var h=document.getElementById('home');if(h)h.remove();window.__plantCheck=document.getElementById('home')?'still there':'removed'},60)});" : ''}
${PLANT === 'err' ? "addEventListener('DOMContentLoaded',function(){console.error('planted error');window.__plantCheck=(window.__errs||[]).length});" : ''}`;

const MEASURE = `(()=>{
  const R=e=>{const r=e.getBoundingClientRect();return {t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),h:+r.height.toFixed(1),w:+r.width.toFixed(1)}};
  const home=document.getElementById('home');
  const out={home:!!home,view:document.documentElement.getAttribute('data-view')};
  if(home){
    const cs=getComputedStyle(home);
    out.drawn=cs.display!=='none'&&cs.visibility!=='hidden'&&+cs.opacity>0.01&&R(home).h>1;
    const hs=home.querySelector('.hside');
    const h1=home.querySelector('.hbrand h1');
    const logo=home.querySelector('.hbrand > :first-child');
    out.panel=hs?R(hs):null;
    out.kids=hs?hs.children.length:0;
    out.kidH=hs&&hs.children[0]?R(hs.children[0]).h:0;
    out.h1txt=h1?h1.textContent.trim():'';
    out.h1=h1?R(h1):null;
    out.logo=logo?R(logo):null;
    if(hs){
      out.scrollH=hs.scrollHeight;out.clientH=hs.clientHeight;
      const pr=R(hs);
      if(h1){const hr=R(h1);out.h1In=hr.t>=pr.t-0.5&&hr.b<=pr.b+0.5;}
      if(logo){const lr=R(logo);out.logoIn=lr.t>=pr.t-0.5&&lr.b<=pr.b+0.5;}
      out.sw=hs.scrollWidth;out.cw=hs.clientWidth;
      out.noSideways=hs.scrollWidth<=hs.clientWidth+1;
      hs.scrollTop=hs.scrollHeight;
      out.reachedBottom=hs.scrollTop+hs.clientHeight>=hs.scrollHeight-1;
      hs.scrollTop=0;
    }
  }
  out.diag=(window.DIAG&&DIAG.list||[]).map(function(x){return x.w+' | '+x.m});
  out.bootDiag=out.diag.filter(function(s){return s.indexOf('19-board-and-turns.js')===0||/is not a function|TypeError/.test(s)});
  return JSON.stringify(out)})()`;

function contract(tag, m, errs) {
  ok(tag + ' HOME #home exists after a clean load', m.home === true, m.home ? '' : 'no #home, data-view=' + m.view);
  ok(tag + ' HOME it is drawn, with a menu in its side panel', m.home && m.drawn === true && m.kids > 0 && m.kidH > 1, JSON.stringify({ drawn: m.drawn, kids: m.kids, kidH: m.kidH }));
  ok(tag + ' HOME the game name is drawn inside the panel', m.home && !!m.h1txt && m.h1In === true, JSON.stringify({ text: m.h1txt, h1: m.h1, panel: m.panel }));
  ok(tag + ' TITLE the logo is inside the panel, not above its top edge', m.home && m.logoIn === true, JSON.stringify({ logo: m.logo, panel: m.panel }));
  ok(tag + ' TITLE the panel reaches its last pixel', m.home && m.reachedBottom === true, JSON.stringify({ scrollH: m.scrollH, clientH: m.clientH }));
  ok(tag + ' TITLE nothing is cut off sideways', m.home && m.noSideways === true, JSON.stringify({ scrollW: m.sw, clientW: m.cw }));
  ok(tag + ' LOUD nothing was swallowed at boot', m.bootDiag.length === 0, m.bootDiag.join(' ; '));
  if (errs) ok(tag + ' LOUD the page printed no console error on load', errs.length === 0, errs.slice(0, 2).join(' ; '));
}

(async () => {
  for (const [W, H] of SIZES) {
    const tag = W + 'x' + H;
    let b;
    try {
      b = await launch(W, H, page);
    } catch (e) {
      ok(tag + ' browser', false, String(e).slice(0, 120));
      continue;
    }
    try {
      await sl(1200);
      contract(tag, JSON.parse(await b.ev(MEASURE)), null);
      await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PRE });
      await b.send('Page.navigate', { url: page.startsWith('http') ? page : 'file://' + page });
      await sl(1800);
      const errs = JSON.parse(await b.ev('JSON.stringify(window.__errs||[])'));
      // 10.3 (1068): the plant reports what it achieved inside the page, and the guard refuses the run if it achieved nothing
      if (PLANT) {
        const got = JSON.parse(await b.ev('JSON.stringify(window.__plantCheck===undefined?null:window.__plantCheck)'));
        const want = PLANT === 'center' ? 'center' : PLANT === 'nohome' ? 'removed' : null;
        PG.assertApplied(PLANT === 'err' ? got > 0 : got === want, PLANT, { plantCheck: got });
      }
      contract(tag + ' (recorder)', JSON.parse(await b.ev(MEASURE)), errs);
    } catch (err) {
      ok(tag + ' run', false, String(err).slice(0, 160));
    } finally {
      try {
        b.close();
      } catch (e) {}
    }
  }
  console.log(fails ? 'HOME SCREEN FAILED ' + fails : 'HOME SCREEN ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
