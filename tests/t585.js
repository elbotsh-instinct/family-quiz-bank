// t585: a lifeline that this row cannot sell must not say it was used.
//
// The defect, measured on the served 1032 on natural rows: on a row with no hint the hint lifeline is disabled and its
// corner read «تلميح اتستخدم» - "hint used" - when no hint ever existed. 3,114 of the 5,763 rows in v612 carry no hint,
// so that was the word on 54% of the bank. A control must not claim something untrue, and the app fixed exactly this in
// 0.2.5, so the site was behind the app on a fix the player had already been told about.
//
// What it proves, at 320x568 on the built page:
//   (1) A HINTLESS ROW: the hint tile is disabled and its corner says «مش متاح», never «اتستخدم».
//   (2) A SPENT HINT: when the team has already spent its hint and this row has one, the corner still says «اتستخدم» -
//       the honest case the word exists for is not collateral damage. (A hint bought on THIS card turns the tile into a
//       toggle, which is a third state and reads as one.)
//   (3) THE ROW DOES NOT MOVE: the hint tile keeps its slot, so its drawn box on a hintless row and on a hinted one is
//       the same width and the same height. Only the word changes.
//   (4) A ROW WITH NO OPTIONS DOES NOT DRAW THE CHOICES TILE AT ALL. 10.3 (1068) replaced the old third state here: the
//       tile used to sit disabled reading «مش متاح», and the ruling of Dec 24 is that a row the lifeline cannot help does
//       not offer it - absent, not greyed - because the bar is where a team reads its budget. No row in the bank reaches
//       this state naturally (all 325 empty-`ch` rows are «من أنا», where the tile is not drawn), so the row is made by
//       emptying `ch` on a row in another category, the way (2) writes a hint into one.
//   (4b) A ROW WITH TWO OPTIONS IS THE SAME RULING, and it is the class that matters: 357 of the bank's 5,698 rows are
//       «صح أم خطأ», their two options are already in the stem, and buying the lifeline there sold a player back what the
//       card had just said for half the points (measured on the served 1067: c10-0001, 10 points to 5). The tile is
//       absent on those rows too. t613 measures that class in full; this is the second guard, so the class is not
//       guarded by one file alone.
//   (5) A SPENT CHOICES LIFELINE on a row that does have options still says «اتستخدم» - the honest case again.
//   (6) THE ROW KEEPS THE TILES IT DOES HAVE when the choices tile is gone: the hint and the change tiles, which is what
//       «من أنا» has always drawn.
//
//   node t585.js <index.html>
//   FQ_T585_PLANT=twostates  puts the shared corner's two-state expression back (no 'na'), which is the tree the hint
//                            defect was on -> (1) must fail. It cannot reach (4) or (4b) any more, and that is the point:
//                            a row with two options or fewer no longer draws a corner to read.
//   FQ_T585_PLANT=tileback   draws the choices tile again on every row that is not «من أنا», which is the tree (4) and
//                            (4b) exist for -> (4), (4b) and (6) must fail and (1), (2), (3) and (5) stay green. Until
//                            1068 this slot held a plant that patched the choices tile's two-state corner; once the tile
//                            stopped being drawn on those rows the plant patched a branch nothing reached, and the test
//                            went green with the plant on - a plant that does not plant, which is worse than none.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs = require('fs');
const path = require('path');
const PG = require('./plantguard.js');
const http = require('http');
const crypto = require('crypto');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const PLANT = process.env.FQ_T585_PLANT || '';
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5 + (PLANT ? ' PLANT ' + PLANT : ''));
const dir = path.dirname(path.resolve(PAGE));
let file = path.basename(PAGE);
if (PLANT === 'twostates') {
  const src = fs.readFileSync(PAGE, 'utf8');
  const from = "st === 'na' ? STR('board.lf.na') : ";
  if (src.indexOf(from) < 0) { console.log('FAIL t585: the plant could not find the three-state expression, so it planted nothing'); process.exit(1); }
  file = 't585-plant.html';
  const patched = src.split(from).join('');
  PG.assertPlanted(src, patched, 'twostates');
  fs.writeFileSync(path.join(dir, file), patched);
  console.log('PLANT twostates: the corner can only say «اتستخدم» again');
}
if (PLANT === 'tileback') {
  // 10.3 (1068): the tile is drawn again on every row that is not «من أنا» - the tree (4) and (4b) exist for. This
  // patches the render condition itself, because the state expression it used to patch is now only reached by rows that
  // can still sell the lifeline.
  const src = fs.readFileSync(PAGE, 'utf8');
  const from = "who || !(Array.isArray(q.ch) && q.ch.length > 2)";
  if (src.indexOf(from) < 0) { console.log('FAIL t585: the plant could not find the render condition, so it planted nothing'); process.exit(1); }
  file = 't585-plant-tileback.html';
  const patched = src.split(from).join('who');
  PG.assertPlanted(src, patched, 'tileback');
  fs.writeFileSync(path.join(dir, file), patched);
  console.log('PLANT tileback: the choices tile is drawn again on every row that is not «من أنا»');
}
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = path.join(dir, w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(p).pipe(s); }
  else s.writeHead(404).end('no');
});
let fails = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };
const TILE = `(()=>{const t=[...document.querySelectorAll('.lfp .lfk')].find(b=>/تلميح/.test(b.textContent));if(!t)return 'null';const r=t.getBoundingClientRect();const em=t.querySelector('em');return JSON.stringify({dis:t.disabled,cls:t.className,em:em?em.textContent.trim():null,w:+r.width.toFixed(1),h:+r.height.toFixed(1),x:+r.x.toFixed(1)})})()`;
// The same reading for the choices tile. Its name is «اختيارات» and its subtitle «النقط تنزل للنص», so the tile is
// found by the name and never by the subtitle.
const CTILE = `(()=>{const t=[...document.querySelectorAll('.lfp .lfk')].find(b=>{const nm=b.querySelector('b');return nm&&/اختيارات/.test(nm.textContent)});if(!t)return 'null';const r=t.getBoundingClientRect();const em=t.querySelector('em');return JSON.stringify({dis:t.disabled,cls:t.className,em:em?em.textContent.trim():null,w:+r.width.toFixed(1),h:+r.height.toFixed(1),x:+r.x.toFixed(1)})})()`;
// The first row in a category that is not «من أنا» with real options and no alternate, so curItem() and the tile are
// both looking at the row this script edits. `post` runs AFTER pick(), because pick() rebuilds the turn's lifeline
// state (05-turn-flow.js resets S.lf to {ch:2, chg:1, hint:1}) and anything set before it is thrown away - the first
// version of this script set the counter before pick() and measured a full tile twice. The bank row pick() returns is
// the same object the card reads, so emptying its options here is what the next render sees (H8: the embedded bank is
// not the served one, but it is what this page plays).
const ROW = (post) => `(()=>{for(let cat=0;cat<S.bank[0].length;cat++){if(cat===WHO)continue;for(let d=0;d<7;d++){const row=S.bank[0][cat]&&S.bank[0][cat][d];if(row&&!row.ty&&!row.alt&&row.ch&&row.ch.length>=2){S.turn=0;S.used[0][cat][d]=false;pick(cat,d);${post};return JSON.stringify({cat:cat,d:d})}}}return 'null'})()`;
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await launch(320, 568, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
  const J = b.ev;
  await sl(1400);
  await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
  await sl(2400);
  // (1) a natural row with no hint: the app's own bank, no injection
  const none = await J(`(()=>{for(let cat=0;cat<21;cat++){for(let d=0;d<7;d++){const row=S.bank[0][cat]&&S.bank[0][cat][d];if(row&&!String(row.hint||'').trim()&&row.ch&&row.ch.length>=4){S.turn=0;S.used[0][cat][d]=false;pick(cat,d);return JSON.stringify({cat:cat,d:d})}}}return 'null'})()`);
  await sl(2200);
  const a = JSON.parse(await J(TILE));
  ok('(1) a hintless row says the hint is not available, not that it was used - corner «' + (a && a.em) + '», disabled ' + (a && a.dis) + ', row ' + none + (PLANT ? ' (plant ' + PLANT + ')' : ''), !!a && a.dis === true && a.em === 'مش متاح');
  // (2) the honest case the word exists for: the team has already spent its hint earlier, on a row that HAS a hint and
  // has not been hinted itself. (Buying the hint on this card turns the tile into a toggle, which is a different state
  // and reads as one - that is what the first version of this assertion measured, and it was measuring the wrong state.)
  await J(`(()=>{const row=S.bank[0][0][0];row.hint=row.hint||'تلميح تجريبي';S.turn=0;S.used[0][0][0]=false;pick(0,0);S.lf[S.cur.team].hint=0;render();return 1})()`);
  await sl(2400);
  const spent = JSON.parse(await J(TILE));
  ok('(2) a hint that was actually spent still says it was used - corner «' + (spent && spent.em) + '»', !!spent && spent.em === 'اتستخدم');
  // (3) the slot does not move
  ok('(3) the tile keeps its slot: ' + (a && a.w + 'x' + a.h + ' at x=' + a.x) + ' on a hintless row against ' + (spent && spent.w + 'x' + spent.h + ' at x=' + spent.x) + ' on a hinted one', !!a && !!spent && Math.abs(a.w - spent.w) < 0.6 && Math.abs(a.h - spent.h) < 0.6 && Math.abs(a.x - spent.x) < 0.6);
  // (5) and (4) in this order: (4) empties a row's options, and the bank row is the object pick() returns, so the
  // row it empties must be measured before it is emptied.
  const sold = await J(ROW('S.lf[S.cur.team].ch=0;render()'));
  await sl(2200);
  const cspent = JSON.parse(await J(CTILE));
  ok('(5) a choices lifeline that was actually spent still says it was used - corner «' + (cspent && cspent.em) + '», row ' + sold, !!cspent && cspent.em === 'اتستخدم');
  const noopt = await J(ROW('S.bank[0][cat][d].ch=[];S.lf[S.cur.team].ch=2;render()'));
  await sl(2200);
  // 10.3 (1068): A ROW WITH NO OPTIONS NO LONGER DRAWS THE TILE AT ALL. (4) used to hold the tile to a third state, «مش
  // متاح» and disabled, which was right while the tile was on every bar; the ruling of Dec 24 is that a row the choices
  // lifeline cannot help does not offer it - absent, not greyed - because the bar is where a team reads its budget. So
  // (4) is now the absence, and (6) is that the row keeps the tiles it does have (the hint and the change), which is what
  // «من أنا» has always done with two tiles instead of three.
  const cna = JSON.parse(await J(CTILE));
  ok('(4) a row with no options does not draw the choices tile at all - absent, not greyed - row ' + noopt + (PLANT ? ' (plant ' + PLANT + ')' : ''), cna === null);
  const ctiles = JSON.parse(await J(`(()=>JSON.stringify({n:document.querySelectorAll('.lfp .lfk').length,names:[...document.querySelectorAll('.lfp .lfk')].map((b)=>{const nm=b.querySelector('b');return nm?nm.textContent.trim():''})}))()`));
  // (4b) 10.3 (1068): the two-option row - the 357-row class - is the same absence. The row's own two options are drawn
  // with the question instead, which is what the free draw is for.
  // the row is DEALT AGAIN after the options are set, not just re-rendered: pick() is the route that decides which card
  // is on the screen, and the previous step left S.view on a question, so a bare render() would have measured the card
  // that was already there. (This is the same stale-card trap the by-id walk in t583 was fixed for.)
  const twoopt = await J(ROW("S.bank[0][cat][d].ch=['صح','خطأ'];S.lf[S.cur.team].ch=2;S.view='board';S.cur=null;S.changing=false;pick(cat,d);render()"));
  await sl(2200);
  const ctwo = JSON.parse(await J(CTILE));
  const drawnTwo = JSON.parse(await J(`(()=>{const q=document.querySelector('.q.q2');return JSON.stringify(q?[...q.querySelectorAll('.ch > div')].length:-1)})()`));
  ok('(4b) a row with two options does not draw the choices tile either, and draws its two options free instead - row ' + twoopt + ', options drawn ' + drawnTwo, ctwo === null && drawnTwo === 2);
  ok('(6) and the row keeps the tiles it does have: ' + ctiles.n + ' lifeline tiles left (' + ctiles.names.join(' / ') + ') with no choices among them', ctiles.n === 2 && !ctiles.names.some((n) => /اختيارات/.test(n)));
  await b.close();
  srv.close();
  console.log(fails ? 'LIFELINE TILE LABELS FAILED ' + fails : 'LIFELINE TILE LABELS ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t585 crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
