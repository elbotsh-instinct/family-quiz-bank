// t604: a questions file the app cannot read is refused instead of quietly emptying the bank.
//
// The hole, found on the served build 1035 by walking the real picker rather than reading the code: `imp` validates
// only that `j.bank` exists and has length 2. The inner shape is never checked, and `normBank` indexes it positionally
// as b[team][cat][row]. A file with the right envelope and rows in another shape - the online bank.json shape,
// {cats:[{name,easy,medium,hard}]}, is the one a host is most likely to hand it, because that is the file the app
// itself fetches - passes the check, sets the team names, and leaves every row empty. Measured on the served page
// before the fix: the card it dealt had no question on it, no message was shown, and the board just redrew empty.
//
// It does not heal itself either: after such an import neither a reload nor «تحديث» brings the questions back, because
// the imported bank is saved into the state and the online fetch only writes fqebank. The host would have to clear the
// app's data. That is why the refusal has to happen before anything is written, not after.
//
// The rule now: `imp` normalises the incoming bank first, and if the result holds no row carrying question text it
// throws the same refusal a malformed file gets - «ده مش ملف أسئلة» - before S.names, S.pl, S.bank or save() are
// touched. A file it can read still imports, and now says so: «الأسئلة اتحملت», which is Main's wording, chosen on
// 21 Dec 2026, not copy that was already in the app.
//
// The measure is the card a player gets, not the array: the app fills S.bank's rows from the bank it loaded, so
// counting non-empty rows in S.bank at rest counts nothing even on a healthy page. What is asserted is the question
// text on the dealt card - the same question before and after the refused import - plus the words the host is shown.
//
// What it proves: the refused import leaves the page dealing the same question, it is still the same question after a
// reload, the refusal is spoken, a readable file imports, and the confirmation is still readable 2.5 s after it
// appears - the lifetime, not one instant, because 1040 held it 1804 ms and a redraw erased it sooner.
// What it cannot prove: the real file picker (this constructs the File and calls imp() with it, the same entry point
// the input's onchange reaches), a host's own set arriving in some third shape, or the served v612 bank specifically -
// the page loads the bank its own directory holds, which under the gate is dist/bank.json.
//
//   node t604.js <index.html>
//   FQ_PLANT=shortisland  puts back the 1800 ms hold that a redraw cannot survive, and the lifetime assertion fails.
//   FQ_PLANT=oldimp   reproduces the pre-fix effect - the bad bank is normalised and saved without the check - and the
//                     "same question" assertions and the reload one fail. It plants the effect, not the old function
//                     body, because the old body is what the commit removed.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const http = require('http');
const fs = require('fs');
const path = require('path');
const {launch} = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PLANT = process.env.FQ_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT', PLANT);
const NOTQ = 'ده مش ملف أسئلة';
const IMPORTED = 'الأسئلة اتحملت';
let fails = 0;
const ok = (n, c, extra) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
  if (!c) fails++;
};
// The question on the card after dealing the first row of the first category. Wrapped, because on a bank with no rows
// pick() throws - which is exactly the broken state this test is about, and a throw is a FAIL here, not a crash.
const PICKQ =
  "(()=>{try{S.turn=0;S.used[0][0][0]=false;S.view='board';S.cur=null;pick(0,0);tStop();render();const q=document.querySelector('.q .text.qtext');const t=q?String(q.textContent||'').trim():'';return JSON.stringify({ok:!!t,txt:t.slice(0,60)})}catch(e){return JSON.stringify({ok:false,err:String(e.message).slice(0,80)})}})()";
// The message can land in the toolbar island (#ist) or, on a screen with no toolbar, in the .fx copy under it; the
// island also holds the menu label when nothing has been said, so both are read and the assertion looks for the words.
const MSG =
  "(()=>{const i=document.getElementById('ist');const f=document.querySelector('.fx');return JSON.stringify({ist:i?i.textContent.trim():null,fx:f?f.textContent.trim():null})})()";
const said = (m, w) => m.ist === w || m.fx === w;
// The rows are the online bank's own shape - {name,easy,medium,hard} - wrapped in the {names,pl,bank} envelope `imp`
// checks for. The bare online file is already refused today (it has no `bank` key), so it is the envelope with the
// wrong rows inside that reaches normBank, which is the file this test is about.
const ONLINE_ROWS = "{name:'دين',easy:[{q:'كم عدد أركان الإسلام؟',a:'5',ch:['5','6']}],medium:[],hard:[]}";
const BADSHAPE =
  "(()=>{const bad={version:'v612',names:['أ','ب'],pl:[[],[]],bank:[" +
  "[{cats:[" + ONLINE_ROWS + "]}],[{cats:[" + ONLINE_ROWS + "]}]" +
  "]};imp(new File([JSON.stringify(bad)],'bank.json',{type:'application/json'}));return 0})()";
const OLDIMP =
  "(()=>{const bad={bank:[" +
  "[{cats:[" + ONLINE_ROWS + "]}],[{cats:[" + ONLINE_ROWS + "]}]" +
  "]};S.bank=normBank(bad.bank);save();render();return 0})()";
const OLDISLAND =
  "(()=>{islandMsg=function(m){const t=document.getElementById('ist');if(t){t.textContent=m;t.parentNode.classList.add('flash');}clearTimeout(window.__ist);window.__ist=setTimeout(()=>{const u=document.getElementById('ist');if(u){u.textContent=STR('mini.header.menu');u.parentNode.classList.remove('flash');}},1800);};return 0})()";
const GOODFILE =
  "(()=>{const g={names:S.names,pl:S.pl,bank:S.bank};imp(new File([JSON.stringify(g)],'quiz-questions.json',{type:'application/json'}));return 0})()";
// Served over http, the way t585 serves it: the built page fetches bank.json from its own directory and a file://
// page cannot, so without a server the page starts with nothing to preserve.
const PAGE = path.resolve(process.argv[2] || 'index.html');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = path.join(dir, w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    const ct = /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript' : 'text/html';
    s.writeHead(200, {'content-type': ct + '; charset=utf-8'});
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404).end('no');
});
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await launch(390, 844, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
  const J = b.ev;
  await sl(1400);
  // The same preamble t585 uses: sample() and start() are what build S.used and the turn state, so without them pick()
  // has nothing to deal into and throws for a reason that has nothing to do with this test.
  await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
  await sl(2400);
  let base = {ok: false, txt: ''};
  for (let i = 0; i < 40; i++) {
    try {
      base = JSON.parse(await J(PICKQ));
    } catch (e) {
      base = {ok: false, txt: ''};
    }
    if (base.ok) break;
    await sl(250);
  }
  ok('the page starts with a bank it can deal (' + JSON.stringify(base) + ')', base.ok === true);
  if (PLANT === 'oldimp') {
    // 10.3 (1068): the plant must have replaced what it claims to replace - the card's bank is now the online-shaped one
    // before and after: the claim is that the card's bank is now the one the plant normalised and saved, so the bank must
    // differ from what it was a moment ago. A probe that only said "there is a bank" would pass on a page the plant never
    // touched, which is the fault this guard exists to catch.
    const pair = await J("(()=>{const before=JSON.stringify(S.bank).slice(0,120);" + OLDIMP + ";return JSON.stringify({before:before,after:JSON.stringify(S.bank).slice(0,120)})})()");
    await sl(400);
    const pr = JSON.parse(pair);
    PG.assertApplied(pr.before !== pr.after, 'oldimp', pr);
  }
  await J(BADSHAPE);
  await sl(700);
  const msg = JSON.parse(await J(MSG));
  const after = JSON.parse(await J(PICKQ));
  ok(
    'a file in the online bank shape leaves the same question on the card (' + JSON.stringify(after) + ')',
    after.ok === true && after.txt === base.txt,
  );
  ok('the refusal is spoken (' + JSON.stringify(msg) + ')', said(msg, NOTQ));
  await b.send('Page.reload', {});
  await sl(1500);
  let reloaded = {ok: false, txt: ''};
  for (let i = 0; i < 40; i++) {
    try {
      reloaded = JSON.parse(await J(PICKQ));
    } catch (e) {
      reloaded = {ok: false, txt: ''};
    }
    if (reloaded.ok) break;
    await sl(250);
  }
  ok(
    'the same question is dealt after a reload (' + JSON.stringify(reloaded) + ')',
    reloaded.ok === true && reloaded.txt === base.txt,
  );
  if (PLANT === 'shortisland') {
    // the 1040 behaviour: a fixed 1800 ms hold, and nothing a redraw can bring back
    await J(OLDISLAND);
    await sl(200);
    // 10.3 (1068): the island function the page runs must be the planted one, and its hold must be the 1800 ms it claims
    const held = await J("(()=>String(islandMsg).indexOf('1800')>=0)()");
    PG.assertApplied(held === true, 'shortisland', { islandMsgHas1800: held });
  }
  await J(GOODFILE);
  // 10.0 (1041): POLL TO A DEADLINE, AND REQUIRE THE WORDS TO STILL BE THERE 2.5 s AFTER THEY APPEAR. The old read was
  // one shot at 700 ms: it passed six times out of six locally and failed in the gate, where the island had already
  // gone back to «القائمة». Neither version said anything about how long a player can read the confirmation, which is
  // the property the fix is about, so the measure is now the lifetime and not the instant.
  let first = null,
    atFirst = 0;
  for (let i = 0; i < 40; i++) {
    const m = JSON.parse(await J(MSG));
    if (said(m, IMPORTED)) {
      first = m;
      atFirst = Date.now();
      break;
    }
    await sl(100);
  }
  ok('a successful import says so (' + JSON.stringify(first) + ')', !!first);
  // THE TOOLBAR IS REBUILT FROM A TEMPLATE ON EVERY RENDER, and that template used to hardcode the menu label into
  // #ist, so any redraw during the hold erased the confirmation. That is what the gate caught: the words were gone at
  // 700 ms with no timer expired. Asserted here as a redraw and not as an elapsed time, because the redraw is the
  // mechanism and a second of waiting proves nothing about it.
  await J("(()=>{render();return 1})()");
  await sl(200);
  const afterRedraw = JSON.parse(await J(MSG));
  ok('the confirmation survives a redraw (' + JSON.stringify(afterRedraw) + ')', said(afterRedraw, IMPORTED));
  let held = null,
    went = null;
  for (let i = 0; i < 40; i++) {
    const m = JSON.parse(await J(MSG));
    if (!said(m, IMPORTED)) {
      went = m;
      break;
    }
    if (Date.now() - atFirst >= 2500) {
      held = m;
      break;
    }
    await sl(100);
  }
  const good = JSON.parse(await J(PICKQ));
  ok('a file the app can read still imports (' + JSON.stringify(good) + ')', good.ok === true);
  ok(
    'the confirmation is still on the island 2.5 s after it appeared (' + JSON.stringify(held || went) + ')',
    !!held,
  );
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'IMPORT REFUSAL FAILED ' + fails : 'IMPORT REFUSAL ALL PASSED'));
  srv.close();
  process.exit(fails ? 1 : 0);
})();
