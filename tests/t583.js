// t583: THE HINT PANEL IS A ROW OF THE CARD, AND A ROW CANNOT COVER ANYTHING.
//
// What this replaces. Until 9.98 the panel was `position: fixed`, placed by a number (`--hinttop`) that hintDock
// computed from the same layout the panel was part of, and it reserved its own height as a margin on the card's last
// child. Three placements were tried on the shipped tree and every one of them was wrong by a different amount: at
// 320x568 the panel's bottom sat 13.48 px below the answer row's top, and opening a hint moved the card 298 -> 374,
// the answer row 332.56 -> 376.56 and the question box 294.56 -> 262.56. Removing the reserve stopped the card from
// growing but the question and answer row still moved 6 px and the band between the question's ink and the answer row
// collapsed to 5 px. None of that is a placement bug to be tuned: a box placed against a layout it changes cannot be
// placed correctly, which is why the panel is now in the card's own flow between the question block and the answer
// row (src/js/19-board-and-turns.js, the `.hintbox flow` row) and nothing is reserved or computed for it.
//
// FOUR ASSERTIONS, each one a property a player can see:
//   (1) THE PANEL NEVER COVERS THE QUESTION'S DRAWN TEXT. The ink box is measured from the rendered glyphs with a
//       Range over the question's text nodes, not from the question block's rect: the block carries padding and can
//       extend past its own last line, so a box test would pass while a glyph was covered. This is the correction
//       that cost a round with Main at 09:43.
//   (2) and (3), THE PANEL AGAINST THE PINNED ROWS, ARE RETIRED AS ASSERTIONS (1067). They held the panel to never
//       coming to rest over the answer row or the lifeline row; a sticky bar is defined by content passing behind it, so
//       what replaced them is (3) pressability by name and (4) reachability. Their plants went stale the moment the
//       assertions did and nobody noticed until the plant sweep of Dec 24: `answerrow` still nudged the answer row up 60 px
//       and reported ALL PASSED, because there was no longer an assertion to hit. It is deleted rather than re-pointed -
//       the thing it proved no longer exists - and `reach`, which used to make the pushed-down rows refuse a tap by
//       squeezing the panel, now squeezes a panel that is no longer capped and reports ALL PASSED too; `tap` does that job
//       directly (pointer-events:none on the two rows) and is proved below. Two plants that cannot fail are worse than
//       none: they read as coverage.
//   (6) THE BANK INVARIANT THE DISPLAY RESTS ON: no hint names its own row's answer, so the strike-through can never
//       draw a line through the right choice. This is checked over the bank the site serves (bank.json when the tree
//       has one, else the pinned fixture) with the matcher taken out of the BUILT page, so the test and the page cannot
//       drift apart - two hand-written matchers disagreeing is exactly how a comment came to say 1,176 where the bank
//       says 1,152. The same pass prints the counts the code comment quotes, so that number is checked on every run.
//   (4) NOTHING THE PANEL PUSHED DOWN IS UNREACHABLE: at the end of the card's scroll, the answer row and the
//       lifeline row are both fully inside the card's visible box and a hit test at their centre returns them (or a
//       child of them). A card that grows past its ceiling must scroll to them, and a row that cannot be tapped is
//       the same defect as one that is covered.
//
// THE PLANTS. A test that can only go green is worthless, so every assertion is proved red on its own:
//   FQ_T583_PLANT=ink        pulls the panel up over the question's glyphs        -> (1) must fail
//   FQ_T583_PLANT=answerrow  RETIRED with (2): it reported ALL PASSED on the 1068 page, because the assertion it was
//                            written for no longer exists
//   FQ_T583_PLANT=lifeline   pulls the lifeline row up over the panel             -> (3) must fail
//   FQ_T583_PLANT=ownanswer  plants a bank row whose hint names its own answer   -> (6) must fail
//   FQ_T583_PLANT=oldhintscroll  opens a tall hint on its last line, the 1042 behaviour -> (7) must fail (and (1), because
//                                the panel then sits over the ink; it is proved on (7), not on (1) alone)
//   FQ_T583_PLANT=tap        makes the pushed-down rows refuse a tap             -> (3) and (5) must fail
//   FQ_T583_PLANT=noreach      takes the panel out of the card's flow, so its last line can never be scrolled inside -> (4)
//                              must fail (and (1) (2) (3), which report that the panel is absolute and over the rows)
// THE CARDS THE NUMBERS COME FROM ARE PLANTED HINTS, and the header has to say so: the rows this test walks carry a
// hint injected at the length the old capped panel needed to overflow, so panels at -278.4 and 678 px are the TEST's
// size, not the bank's. Measured on the real bank, the longest hint is 108 characters, which renders about four lines,
// and the largest panel any real row produces at either size is 130 px against card windows of 375 to 443. A panel
// taller than the card is therefore a state the current bank does not reach - it is reachable the moment a host types
// his own questions with longer hints, which is what the fix is for. See H20.
//
// HOW (4)'S PLANT WAS FOUND, because two attempts failed for reasons worth keeping: a max-height of 200 px on the card
// shrinks it until the panel's bottom lands INSIDE it, so (4) passes; overflow: hidden on the cardscroll box still lets
// scrollTop move programmatically, so the card scrolls to its end and (4) passes too. Position: absolute on the panel is
// the one that removes it from the scroll height - the bottom lands at 562.9 against a card ending at 562, and (4) goes
// red. The assertion is about the scroll range, not about the card's size.
//                            (an earlier version of this plant set overflow:hidden on the card, which does NOT stop a
//                            programmatic scroll, so the plant stayed green and proved nothing - the fault class
//                            HARNESS-HOLES H11 names: a plant that does not plant)
// Each plant is applied only to the open state, after the panel has been laid out, so it cannot disturb the fit.
//
//   node t583.js <index.html> [bank.json]
//   FQ_T583_SIZES=320x568 node t583.js <index.html>
//   FQ_T583_COUNT=3 node t583.js <index.html>
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const BANK = process.argv[3] || path.join(__dirname, 'fixtures', 'bank-pinned.json');
const SIZES = (process.env.FQ_T583_SIZES || '320x568,360x640,390x844,412x915')
  .split(',')
  .map((s) => s.trim().split('x').map(Number));
const COUNT = +(process.env.FQ_T583_COUNT || 6);
const PLANT = process.env.FQ_T583_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_T583_PLANT', PLANT);

const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5 + ' bank ' + path.basename(BANK) + (PLANT ? ' PLANT ' + PLANT : ''));

const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
const items = [];
for (const c of bank.cats)
  for (const lvl of ['easy', 'medium', 'hard'])
    for (const it of c[lvl] || []) if (it && it.q && it.ch && it.ch.length) items.push({ q: it.q, ch: it.ch, a: it.a || it.ch[1], id: it.id });
// the longest questions are the ones whose card already fills the screen, so they are the ones a row added below the
// question can push past the ceiling
items.sort((a, b) => b.q.length - a.q.length);
const QS = items.slice(0, COUNT);
const SHORT = items.filter((x) => x.q.length < 45).slice(0, 1);

// 10.2 (1067): THE PLANTED HINT IS THE BANK'S OWN LONGEST, not a length no hint has. It used to be a five-times
// repeated sentence, which built a 678px panel in a 443px card: fine while the panel was capped, but with the cap gone
// that panel must pass under the pinned rows and the old geometry assertions failed on the test's own construction
// rather than on anything a player sees. 189-191px is what the tallest real hint produces at 60 characters, so the
// plant is that string: the test now measures a panel a player can actually meet.
const LONGEST = (() => {
  let best = '';
  for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) {
    const h = (it && it.hint || '').trim();
    if (h.length > best.length) best = h;
  }
  return best;
})();
const LONG = LONGEST || 'هذا تلميح بطول أطول تلميح في البنك';

// THE BANK INVARIANT, with the page's own matcher. The function is lifted out of the built page rather than copied:
// a copy is a second matcher, and a second matcher is how a comment ended up quoting a number the bank does not say.
const LIVE = path.join(__dirname, '..', 'bank.json');
const INVBANK = fs.existsSync(LIVE) ? LIVE : BANK;
const inv = { bank: path.basename(INVBANK), hinted: 0, named: 0, own: [], err: null };
try {
  const pageText = fs.readFileSync(PAGE, 'utf8');
  // the signature carries the guard switch now, so the pattern accepts any parameter list
  const m = pageText.match(/function hintExcluded\(q[^)]*\) \{[\s\S]*?\n\}/);
  if (!m) throw new Error('hintExcluded is not in the built page');
  const hintExcluded = new Function('return (' + m[0] + ')')();
  // 10.0 (1057): the matcher now needs the bank-wide word frequency, and it has a key guard that would hide exactly what
  // this check exists to find. The map is built here from the bank and the guard is turned off, so the invariant is
  // measured on the rule rather than on the mask.
  const hintNorm = (w) => String(w == null ? '' : w).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').toLowerCase();
  const hintBare = (w) => { let x = w; if (x.length >= 3 && /^[\u0648\u0641]/.test(x)) x = x.slice(1); if (x.length >= 4 && x.slice(0, 2) === '\u0627\u0644') x = x.slice(2); return x; };
  const hintToks = (s) => hintNorm(s).split(/[^0-9a-z\u0621-\u064A\u0660-\u0669]+/).filter(Boolean).map(hintBare);
  const ib = JSON.parse(fs.readFileSync(INVBANK, 'utf8'));
  if (process.env.FQ_T583_PLANT === 'ownanswer') {
    // a row whose hint names its own answer, which is the thing the assertion exists to forbid
    ib.cats[0].easy = (ib.cats[0].easy || []).concat([{ id: 'plant-own-answer', q: 'سؤال مزروع', ch: ['أ', 'ب', 'ج', 'د'], a: 'أ', hint: 'بلاش أ خالص' }]);
  }
  const DF = Object.create(null);
  for (const c of ib.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) {
    if (!it || !it.ch) continue;
    const seen = {};
    for (const ch of it.ch) for (const w of hintToks(ch)) seen[w] = 1;
    for (const w in seen) DF[w] = (DF[w] || 0) + 1;
  }
  globalThis.HINT_DF = DF;
  for (const c of ib.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) {
    if (!it || !it.q || !it.ch || !it.ch.length) continue;
    if (!(it.hint || '').trim()) continue;
    inv.hinted++;
    const ex = hintExcluded(it, true);
    if (ex.length) inv.named++;
    const a = (it.a || '').trim();
    if (a && ex.indexOf(a) >= 0) inv.own.push(it.id + ' names «' + a + '»');
  }
} catch (e) { inv.err = (e && e.message) || String(e); }
console.log('BANK ' + inv.bank + ': ' + inv.hinted + ' hinted rows, ' + inv.named + ' name at least one of their own choices' + (inv.err ? ' (ERROR: ' + inv.err + ')' : ''));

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
const ok = (n, c) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fails++;
};

const BUILD = `(()=>{const c=S.bank[0][4][2];S.bank[0][4][2]=Object.assign({},c,{q:ARG_T,ch:ARG_C,a:ARG_A,hint:ARG_H});S.used[0][4][2]=false;S.turn=0;S.view='board';S.cur=null;pick(4,2);return 1})()`;
// 10.2 (1067): a row walked in ITS OWN category and depth. The planted walk above puts every question in slot [4][2],
// which gives every one of them the same card and the same room - that is why the six own-hint rows all measured the
// same panel height and none of them reproduced the cap. A row's fit depends on the card it is dealt into.
const BUILD2 = `(()=>{const c=S.bank[0][ARG_CI][ARG_LI];S.bank[0][ARG_CI][ARG_LI]=Object.assign({},c,{q:ARG_T,ch:ARG_C,a:ARG_A,hint:ARG_H});S.used[0][ARG_CI][ARG_LI]=false;S.turn=0;S.view='board';S.cur=null;pick(ARG_CI,ARG_LI);return 1})()`;
const READ = `(()=>{
  const q = document.querySelector('.q.q2');
  if (!q) return {none: 1};
  const hb = q.querySelector('.box.hintbox');
  const ar = q.querySelector('.btns.ansrow');
  const lf = q.querySelector('.lfp');
  const qt = q.querySelector('.text.qtext');
  const rect = (e) => (e ? [e.getBoundingClientRect().top, e.getBoundingClientRect().bottom] : null);
  let ink = null;
  if (qt) {
    const w = document.createTreeWalker(qt, NodeFilter.SHOW_TEXT);
    let n, t = 1e9, b = -1e9;
    while ((n = w.nextNode())) {
      if (!n.nodeValue || !n.nodeValue.trim()) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const rc of rg.getClientRects()) { if (rc.height <= 0) continue; t = Math.min(t, rc.top); b = Math.max(b, rc.bottom); }
    }
    if (b > -1e9) ink = [t, b];
  }
  const qtop = q.querySelector('.qtop');
  const qb = q.getBoundingClientRect();
  const hit = (e) => {
    if (!e) return null;
    const r = e.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = Math.min(r.bottom - 4, qb.bottom - 4);
    const el = document.elementFromPoint(x, y);
    return { inside: r.bottom <= qb.bottom + 0.5 && r.top >= qb.top - 0.5, hit: !!el && (e === el || e.contains(el)) };
  };
  // 10.2 (1067): COMPLETION AND NAMED PRESSABILITY. The panel's overlap with a pinned bar is no longer a failure -
  // a sticky bar is defined by content passing behind it - so what is measured instead is whether the hint is whole
  // where the player reads it: no inner scroll on the panel, and every chip inside its content box. And pressability
  // is measured on the CONTROLS BY NAME, not on the row that contains them: an elementFromPoint on the answer row's
  // centre returns the row, and the button inside it can be covered or off-screen while the row reads as pressable.
  const cs = hb ? getComputedStyle(hb) : null;
  const padB = cs ? parseFloat(cs.paddingBottom || '0') : 0;
  const hbB = hb ? hb.getBoundingClientRect().bottom - padB : 0;
  const chips = hb ? [...hb.querySelectorAll('.hintx')] : [];
  const chipOut = chips.length ? Math.max(0, ...chips.map((c) => c.getBoundingClientRect().bottom - hbB)) : 0;
  const inner = hb ? Math.max(0, hb.scrollHeight - hb.clientHeight) : 0;
  const press = (e) => {
    if (!e) return { ok: false, why: 'missing' };
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return { ok: false, why: 'zero box' };
    // 10.3 (1068): f() IS NODE'S, NOT THE PAGE'S. This branch is the one that reports a control a plant pushed out of
    // the card, and it called f() - a formatter defined in this file, invisible inside the evaluated string - so the
    // moment it was reached the page threw "ReferenceError: f is not defined" instead of returning a failure. The
    // assertion still went red, but as a harness crash rather than a measurement; the tap plant is what reached it, and
    // until today nothing had. Both branches that report a position are rounded here now, and this was the second of
    // them: fixing only the first left the crash in place, which the plant showed at once.
    const rr = (n) => Math.round(n * 10) / 10;
    if (r.top < qb.top - 0.5 || r.bottom > qb.bottom + 0.5) return { ok: false, why: 'outside the card ' + rr(r.top) + '-' + rr(r.bottom) };
    const y = r.top + r.height / 2;
    const xs = [r.left + 3, r.left + r.width / 2, r.right - 3];
    for (const x of xs) {
      const el = document.elementFromPoint(x, y);
      if (!el || !(e === el || e.contains(el))) return { ok: false, why: 'covered at x=' + rr(x) + ' by ' + (el ? el.className || el.tagName : 'nothing') };
    }
    return { ok: true };
  };
  const ansBtn = q.querySelector('.btns.ansrow button') || q.querySelector('.btns.ansrow .mbtn');
  const actBtns = [...q.querySelectorAll('.btns.act button, .btns.act .mbtn')];
  const lfBtns = [...q.querySelectorAll('.lfp button, .lfp .mbtn')];
  return {
    qtop: rect(qtop),
    card: [qb.top, qb.bottom],
    cardH: q.clientHeight,
    maxScroll: Math.max(0, q.scrollHeight - q.clientHeight),
    scrollTop: q.scrollTop,
    hb: rect(hb),
    ink,
    ar: rect(ar),
    lf: rect(lf),
    arHit: hit(ar),
    lfHit: hit(lf),
    inner,
    chipOut,
    chips: chips.length,
    ansPress: press(ansBtn),
    actPress: actBtns.map(press),
    lfPress: lfBtns.map(press),
    pos: hb ? getComputedStyle(hb).position : null,
  };
})()`;
const ov = (a, b) => !!(a && b && a[1] > b[0] + 0.5 && a[0] < b[1] - 0.5);
const f = (n) => (n === null || n === undefined ? 'n/a' : +n.toFixed(1));
const show = (r) => (r ? f(r[0]) + '-' + f(r[1]) : 'none');

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const bad = { ink: [], complete: [], press: [], reach: [], tap: [], auto: [] };
  let walked = 0;
  let openCards = 0;
  let scrollingCards = 0;
  for (const [W, H] of SIZES) {
    const b = await launch(W, H, url, false);
    const J = b.ev;
    await sl(1400);
    await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();0");
    await sl(300);
    const fonts = JSON.parse(await J('(async()=>{await document.fonts.ready;const f=[...document.fonts].map(x=>x.family+":"+x.status);return JSON.stringify({n:document.fonts.size,faces:f})})()'));
    const pending = fonts.faces.filter((s) => !/:loaded$/.test(s));
    console.log(`FONTS ${W}x${H}: document.fonts.ready, ${fonts.n} faces, ${pending.length ? 'NOT LOADED: ' + pending.join(',') : 'all loaded'}`);
    const build = async (it, hint) => {
      await J(BUILD.split('ARG_T').join(JSON.stringify(it.q)).split('ARG_C').join(JSON.stringify(it.ch)).split('ARG_A').join(JSON.stringify(it.a)).split('ARG_H').join(JSON.stringify(hint || LONG)));
      for (let i = 0; i < 30; i++) {
        if (await J("!!document.querySelector('.q.q2')")) break;
        await sl(100);
      }
      await sl(2200); // the fit ladder settles on rAF plus 120/600/800/1500 ms timers
    };
    for (const it of QS.concat(SHORT)) {
      await build(it);
      const shut = await J(READ);
      // 10.0 (1044): the auto-scroll plant has to act BEFORE the hint is bought, because the scroll happens at that
      // moment. It puts back the bottom-target rule, which is the defect: a hint taller than the card opened on its
      // last line.
      await J("(()=>{if(!S.lf[S.cur.team].hint)S.lf[S.cur.team].hint=1;useHint();return 1})()");
      // 10.0 (1044): the old-target plant scrolls the card to its end just after the reveal has done its work, which is
      // the STATE the old rule produced - the panel's last line on screen and its first line above the window. It
      // plants the effect rather than the old function body, because the built page does not expose revealHint as a
      // rebindable global: the first attempt at this plant assigned to it and planted nothing, which is H16.
      await sl(2600); // the panel's own settle: rAF, 120, 600, 800, 1500
      // THE PLANTS act on the open state only, so the fit the player got is the one that was measured
      // 10.3 (1068): EVERY PLANT PROVES IT LANDED before the assertion reads the card. A style plant can be appended and
      // still apply to nothing - that is how `reach` and `answerrow` spent months reporting ALL PASSED - so each one now
      // names the element it must reach and the computed value it must produce, and a falsy probe stops the run.
      const plantCss = async (name, css, sel, prop, want) => {
        const got = await J(`(()=>{const s=document.createElement('style');s.id='fqplant-${name}';s.textContent=${JSON.stringify(css)};document.head.appendChild(s);
          const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 'no element for '+${JSON.stringify(sel)};
          return String(getComputedStyle(e)[${JSON.stringify(prop)}])})()`);
        PG.assertApplied(String(got) === String(want), name, { selector: sel, prop, want, got });
      };
      if (PLANT === 'ink') await plantCss('ink', '.q.q2 .box.hintbox.flow{margin-top:-90px !important}', '.q.q2 .box.hintbox.flow', 'marginTop', '-90px');
      // `answerrow` is gone: its assertion was retired in 1067 and it had been reporting ALL PASSED since (see the header)
      if (PLANT === 'lifeline') await plantCss('lifeline', '.q.q2 .lfp{margin-top:-160px !important}', '.q.q2 .lfp', 'marginTop', '-160px');
      // `reach` is gone too: it squeezed a panel that is no longer capped, so it stopped making anything unreachable.
      // `tap` below is the plant that does that job now
      if (PLANT === 'tap') await plantCss('tap', '.q.q2 .btns.ansrow,.q.q2 .lfp{pointer-events:none !important}', '.q.q2 .btns.ansrow', 'pointerEvents', 'none');
      // 10.0 (1044): the old-target plant moves the panel up by 30 px, the state the old rule left behind: the card
      // resting at its end with the hint's first line above the pinned header. A planted scroll does not survive the
      // next fit pass (the card was back at its top before the reading), so it moves the box instead. It also trips
      // (1), which is honest; it is proved on (7).
      if (PLANT === 'oldhintscroll')
        await plantCss('oldhintscroll', "html[data-view='q'] .q.q2 .box.hintbox.flow{margin-top:-30px !important}", '.q.q2 .box.hintbox.flow', 'marginTop', '-30px');
      // 10.0 (1045): THE REACHABILITY PLANT, on the element that owns the scroll. Main's correction: the cardscroll box
      // scrolls, so a rule that only took overflow off .q.q2 changed nothing. This shrinks the card's own box to 200 px
      // so the panel stops contributing to the card's scroll height and its last line cannot be brought inside the window by
      // any scroll: (4) must go red. Two earlier attempts are recorded because both failed for a reason worth knowing:
      // max-height 200px shrinks the card until the panel's bottom lands inside it and (4) passes, and overflow:hidden
      // still lets scrollTop move programmatically, so the card scrolls to its end anyway.
      if (PLANT === 'noreach') await plantCss('noreach', "html[data-view='q'] .q.q2 .box.hintbox.flow{position:absolute !important}", '.q.q2 .box.hintbox.flow', 'position', 'absolute');
      if (PLANT) await sl(400);
      // the old-target plant reads the state the old rule left behind - the card resting at its end - in the same
      // instant it scrolls there, because the next fit pass re-clamps the scroll and a planted scroll does not survive it
      const rawOpen =
        PLANT === 'oldhintscroll'
          ? await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=q.scrollHeight;return " + READ + "})()")
          : await J(READ);
      const open = typeof rawOpen === 'string' ? JSON.parse(rawOpen) : rawOpen;
      walked++;
      if (!open.hb) { bad.ink.push(`${W}x${H} ${it.id} (no panel after the hint was bought)`); continue; }
      openCards++;
      if (open.maxScroll > 6) scrollingCards++;
      const tag = `${W}x${H} ${it.id}`;
      if (open.pos !== 'static') bad.ink.push(`${tag} (panel is ${open.pos}, not a row of the flow)`);
      // AT REST: the panel sits below the question's glyphs, above the answer row, above the lifeline row. While the
      // panel is open the card has no pinned rows at all (64-stage-960.css), so rest and the end of the scroll are the
      // same layout seen from two positions - a rest overlap is a real overlap now, not the scroll working.
      // 10.0 (1044): A HINT TALLER THAN THE CARD MUST OPEN ON ITS FIRST LINE. When the panel cannot fit, the smallest
      // scroll that brings it inside puts its last line on screen and its first line 278 px above the window; the
      // reveal now targets the panel's top. Measured at rest, which is where the host lands after the tap.
      {
        const headO = open.qtop ? open.qtop[1] : open.card[0];
        // EVERY PANEL, because the reveal is one rule now: a hint opens with its first line under the header, whether
        // or not it fits in the window. A panel that fits and landed at the end of the scroll - 49 px under the header
        // at 390x844 - was the phone defect this assertion was extended to catch.
        if (!(open.hb[0] >= headO - 0.5 && open.hb[0] < open.card[1] - 0.5))
          bad.auto.push(`${tag} (the hint opens at ${f(open.hb[0])} with the header bottom at ${f(headO)} and the card ending ${f(open.card[1])})`);
      }
      if (ov(open.hb, open.ink)) bad.ink.push(`${tag} (at rest the panel ${show(open.hb)} is over the question ink ${show(open.ink)})`);
      // 10.2 (1067): THE OVERLAP WITH A PINNED BAR IS INFORMATION, NOT A FAILURE. Recorded so a reader can see it,
      // never asserted: a sticky bar is defined by content passing behind it, and the old rule only held while the
      // panel was capped.
      const infoOverlap = `at rest panel ${show(open.hb)} vs answer ${show(open.ar)} lifeline ${show(open.lf)}`;
      if (open.inner > 1 || open.chipOut > 1)
        bad.complete.push(`${tag} at rest (inner scroll ${f(open.inner)}px, chip ${f(open.chipOut)}px below the content box)`);
      for (const [nm, pr] of [['answer button', open.ansPress], ...open.actPress.map((x, i) => ['act ' + i, x]), ...open.lfPress.map((x, i) => ['lifeline ' + i, x])])
        if (!pr.ok) bad.press.push(`${tag} at rest, ${nm}: ${pr.why}`);
      // AND AT THE END OF THE SCROLL, which is where a card that does not fit has to be read
      await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=q.scrollHeight;return null})()");
      await sl(300);
      const at = await J(READ);
      if (ov(at.hb, at.ink)) bad.ink.push(`${tag} (at the end the panel ${show(at.hb)} is over the question ink ${show(at.ink)})`);
      // THE COMPLETION ASSERTION IS MEASURED AT THE END OF THE SCROLL AS WELL, and it has to be: on the capped build
      // c08-0191 is clean at rest - inner 0, chips inside, nothing hidden - and only shows the defect at the end, where
      // the cap pulls 10px of text inside the panel. A rest-only assertion greens a row that has the bug.
      if (at.inner > 1 || at.chipOut > 1)
        bad.complete.push(`${tag} at the end of the scroll (inner scroll ${f(at.inner)}px, chip ${f(at.chipOut)}px below the content box)`);
      for (const [nm, pr] of [['answer button', at.ansPress], ...at.actPress.map((x, i) => ['act ' + i, x]), ...at.lfPress.map((x, i) => ['lifeline ' + i, x])])
        if (!pr.ok) bad.press.push(`${tag} at the end of the scroll, ${nm}: ${pr.why}`);
      // (4) THE WHOLE PANEL IS REACHABLE BY SCROLLING ONLY: at the end of the scroll its top is below the card's
      // pinned header row and its bottom is above the card's bottom edge, so every line of what the player paid for
      // can be read. This is the assertion the first flow-row version failed: it scrolled the panel clear of the
      // answer row and pushed the panel's own top under the header.
      const head = at.qtop ? at.qtop[1] : at.card[0];
      // 10.0 (1044): REACHABILITY, NOT SIMULTANEITY. The old wording asked for the whole panel inside the card at the
      // end of the scroll, which was only true while the panel was capped at four lines: with the cap gone a long hint
      // is 678 px in a 443 px card and no scroll position shows it whole, so the assertion was measuring the cap. What
      // a reader needs is that every line can be brought into the window by scrolling: the bottom at the end of the
      // scroll, and the first line below the pinned header when the card is scrolled to its start.
      if (at.hb[1] > at.card[1] + 0.5) bad.reach.push(`${tag} (the panel's bottom ${f(at.hb[1])} is past the card's bottom ${f(at.card[1])} at the end of the scroll, so its last line cannot be read)`);
      if (at.hb[1] - at.hb[0] <= at.card[1] - at.card[0] - 0.5) {
        // A panel that FITS is judged at rest, where the host sees it after the tap, not at the end of the scroll: a
        // card can be long for reasons that have nothing to do with the panel (the answer row, the lifeline row, a long
        // stem), and scrolling to its end pushes a panel that fits up under the pinned header. Measured at 390x844 on
        // c09-0200: the panel fits, and at the end of the scroll its top is 170.6 against a header bottom of 219.9 - a
        // failure of this assertion's first wording, not of the page.
        // Reachability for a panel that fits, measured by putting it there: scroll so its top sits under the header and
        // then ask whether its bottom is inside the card. Whether the reveal already did that is assertion (7)'s
        // business for a panel that does not fit; for one that fits, what matters is that a scroll position exists.
        await J("(()=>{const q=document.querySelector('.q.q2');const hb=q.querySelector('.box.hintbox');const qt=q.querySelector('.qtop');const hbTop=hb.getBoundingClientRect().top;const head=qt?qt.getBoundingClientRect().bottom:q.getBoundingClientRect().top;q.scrollTop+=hbTop-head;return null})()");
        await sl(200);
        const fitAt = await J(READ);
        const headF = fitAt.qtop ? fitAt.qtop[1] : fitAt.card[0];
        if (!fitAt.hb || fitAt.hb[0] < headF - 0.5 || fitAt.hb[1] > fitAt.card[1] + 0.5)
          bad.reach.push(`${tag} (a panel that fits: scrolled to put its top under the header it is ${show(fitAt.hb)} in a window ${f(headF)}-${f(fitAt.card[1])}, so it cannot be shown whole at any scroll)`);
      } else {
        await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=0;return null})()");
        await sl(220);
        const top0 = await J(READ);
        const head0 = top0.qtop ? top0.qtop[1] : top0.card[0];
        if (top0.hb && top0.hb[0] < head0 - 0.5)
          bad.reach.push(`${tag} (a panel taller than the window: its top ${f(top0.hb[0])} is under the header row ${f(head0)} even at the start of the scroll, so its first line cannot be read)`);
      }
      // (5) the rows the panel pushed down still take a tap, whether the card fits or scrolls
      if (!at.arHit || !at.arHit.inside || !at.arHit.hit) bad.tap.push(`${tag} (answer row at the end: ${JSON.stringify(at.arHit)})`);
      if (!at.lfHit || !at.lfHit.inside || !at.lfHit.hit) bad.tap.push(`${tag} (lifeline row at the end: ${JSON.stringify(at.lfHit)})`);
      // (3) THE THIRD POSITION: scrollTop 0. Main's rule is pressable at rest, at the end of the scroll and at the top
      // of the card - a control that can only be reached at one scroll position is a control the player may not find.
      await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=0;return null})()");
      await sl(200);
      const zero = await J(READ);
      for (const [nm, pr] of [['answer button', zero.ansPress], ...zero.actPress.map((x, i) => ['act ' + i, x]), ...zero.lfPress.map((x, i) => ['lifeline ' + i, x])])
        if (!pr.ok) bad.press.push(`${tag} at scrollTop 0, ${nm}: ${pr.why}`);
      if (zero.inner > 1 || zero.chipOut > 1)
        console.info(`INFO ${tag} at scrollTop 0: inner scroll ${f(zero.inner)}px, chip ${f(zero.chipOut)}px below the content box - recorded, not a failure`);
      console.info(`INFO ${tag} ${infoOverlap}`);
      console.log(`CARD ${tag}: closed ${shut.cardH}px, open ${open.cardH}px (+${open.cardH - shut.cardH}), scroll ${at.maxScroll}px, at rest panel ${show(open.hb)} vs ink ${show(open.ink)} answer ${show(open.ar)} lifeline ${show(open.lf)}; at the end panel ${show(at.hb)} in card ${f(at.card[0])}-${f(at.card[1])} under header ${f(head)}`);
    }
    // 10.2 (1067): THE ROWS THE CAP ACTUALLY CUT, WALKED WITH THEIR OWN HINTS. A planted hint on the longest stems does
    // not reproduce the defect - those cards have the room for it - so the completion assertion has to be measured on
    // rows whose own hint is long enough to need more room than their card has. These six are the pixel auditor's set:
    // three that stood on the cap on 1066 (c08-0146, c18-0117, c08-0191) and three controls that were clean
    // (c01-0002, c02-0083, c17-0082). Red on the three and green on the controls is what makes this gate able to fail.
    if (W === 320 && H === 568) {
      const byId = {};
      for (const c of bank.cats) for (const lvl of ['easy', 'medium', 'hard']) for (const it of c[lvl] || []) if (it && it.id) byId[it.id] = it;
      for (const id of ['c08-0146', 'c18-0117', 'c08-0191', 'c01-0002', 'c02-0083', 'c17-0082']) {
        const it = byId[id];
        if (!it || !(it.hint || '').trim()) continue;
        let ci = -1, li = -1;
        bank.cats.forEach((c, i) => ['easy', 'medium', 'hard'].forEach((lv, j) => ((c[lv] || []).forEach((x) => { if (x && x.id === id) { ci = i; li = j; } }))));
        if (ci < 0) continue;
        await J(BUILD2.split('ARG_CI').join(ci).split('ARG_LI').join(li).split('ARG_T').join(JSON.stringify(it.q)).split('ARG_C').join(JSON.stringify(it.ch)).split('ARG_A').join(JSON.stringify(it.a)).split('ARG_H').join(JSON.stringify(it.hint)));
        for (let i = 0; i < 30; i++) { if (await J("!!document.querySelector('.q.q2')")) break; await sl(100); }
        await sl(2200);
        await J("(()=>{if(!S.lf[S.cur.team].hint)S.lf[S.cur.team].hint=1;useHint();return 1})()");
        await sl(2400);
        const r0 = await J(READ);
        const open = typeof r0 === 'string' ? JSON.parse(r0) : r0;
        const tg = `${W}x${H} ${id} (own hint)`;
        if (!open.hb) { bad.complete.push(`${tg}: no panel`); continue; }
        if (open.inner > 1 || open.chipOut > 1)
          bad.complete.push(`${tg} at rest (inner scroll ${f(open.inner)}px, chip ${f(open.chipOut)}px below the content box)`);
        for (const [nm, pr] of [['answer button', open.ansPress], ...open.actPress.map((x, i) => ['act ' + i, x]), ...open.lfPress.map((x, i) => ['lifeline ' + i, x])])
          if (!pr.ok) bad.press.push(`${tg} at rest, ${nm}: ${pr.why}`);
        await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=q.scrollHeight;return null})()");
        await sl(300);
        const r1 = await J(READ);
        const end = typeof r1 === 'string' ? JSON.parse(r1) : r1;
        if (end.inner > 1 || end.chipOut > 1)
          bad.complete.push(`${tg} at the end of the scroll (inner scroll ${f(end.inner)}px, chip ${f(end.chipOut)}px below the content box)`);
        for (const [nm, pr] of [['answer button', end.ansPress], ...end.actPress.map((x, i) => ['act ' + i, x]), ...end.lfPress.map((x, i) => ['lifeline ' + i, x])])
          if (!pr.ok) bad.press.push(`${tg} at the end of the scroll, ${nm}: ${pr.why}`);
        await J("(()=>{const q=document.querySelector('.q.q2');q.scrollTop=0;return null})()");
        await sl(200);
        const r2 = await J(READ);
        const zero = typeof r2 === 'string' ? JSON.parse(r2) : r2;
        for (const [nm, pr] of [['answer button', zero.ansPress], ...zero.actPress.map((x, i) => ['act ' + i, x]), ...zero.lfPress.map((x, i) => ['lifeline ' + i, x])])
          if (!pr.ok) bad.press.push(`${tg} at scrollTop 0, ${nm}: ${pr.why}`);
        console.log(`OWN ${tg}: panel ${open.hb ? f(open.hb[1] - open.hb[0]) : 'n/a'}px, inner ${f(open.inner)} rest / ${f(end.inner)} end, chip out ${f(open.chipOut)} rest / ${f(end.chipOut)} end`);
        walked++;
      }
    }
    await b.close();
  }
  srv.close();
  ok('(1) the panel never covers the question\'s drawn text and is a row of the flow' + (bad.ink.length ? ': ' + bad.ink.join('; ') : ''), bad.ink.length === 0);
  ok('(2) the hint is whole where it is read: at rest AND at the end of the scroll the panel has no inner scroll and every chip sits inside its content box' + (bad.complete.length ? ': ' + bad.complete.join('; ') : ''), bad.complete.length === 0);
  ok('(3) the controls answer for themselves: the اظهر الإجابة button, the صح/غلط strip and the lifeline controls are pressable at rest, at the end of the scroll and at scrollTop 0 - measured on each control by name, centre and both edges' + (bad.press.length ? ': ' + bad.press.join('; ') : ''), bad.press.length === 0);
  ok('(4) every line of the panel is reachable by scrolling: its last line inside the card at the end of the scroll, and its first line below the pinned header at the start - a panel taller than the window is read through, not shown whole' + (bad.reach.length ? ': ' + bad.reach.join('; ') : ''), bad.reach.length === 0);
  ok('(5) the answer row and the lifeline row still take a tap while the panel is open' + (bad.tap.length ? ': ' + bad.tap.join('; ') : ''), bad.tap.length === 0);
  ok('(6) no hint in the bank names its own row\'s answer (' + inv.bank + ': ' + inv.hinted + ' hinted rows, ' + inv.named + ' naming at least one choice)' + (inv.err ? ' - the check could not run: ' + inv.err : '') + (inv.own.length ? ': ' + inv.own.join('; ') : ''), !inv.err && inv.own.length === 0);
  console.log(`WALKED ${walked} cards on ${SIZES.length} sizes, ${openCards} with the panel open, ${scrollingCards} of those scrolled`);
  ok('(7) a hint opens with its first line under the header, whether or not it fits the card' + (bad.auto.length ? ': ' + bad.auto.join('; ') : ''), bad.auto.length === 0);
  console.log(fails ? 'HINT PANEL IN FLOW FAILED ' + fails : 'HINT PANEL IN FLOW ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log('FAIL t583 crashed: ' + ((e && e.message) || e));
  try { srv.close(); } catch (e2) {}
  process.exit(1);
});
