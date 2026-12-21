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
//
//   node t585.js <index.html>
//   FQ_T585_PLANT=twostates  puts the two-state expression back (no 'na'), which is the tree the defect was on
//                            -> (1) must fail
const fs = require('fs');
const path = require('path');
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
  fs.writeFileSync(path.join(dir, file), src.split(from).join(''));
  console.log('PLANT twostates: the corner can only say «اتستخدم» again');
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
  await b.close();
  srv.close();
  console.log(fails ? 'HINT TILE LABEL FAILED ' + fails : 'HINT TILE LABEL ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t585 crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
