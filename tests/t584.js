// t584: what a right answer is worth, and the one expression that decides it.
//
// The defect this exists for, measured on 1032 at 320x568: a 10-point card with the hint and the choices bought read
// «صح +0» on the answer button, and the award paid nothing at all - scoreAdd refuses a zero. The dialog that sold the
// choices had promised 2. The label and the award were one expression (pts()); the PREVIEW in askLf was a second one
// that subtracted the hint's 5 before halving and floored at 1, so it disagreed with the card by the whole value. Two
// expressions for one price is the same fault as four build numbers that do not agree, and it survived because the
// 1027 fix only reached the preview.
//
// What it proves, on the built page:
//   (1) THE TABLE: for every difficulty, cardValue gives base / base-5 / base/2 / (base-5)/2, each floored at 1.
//   (2) ORDER CANNOT MATTER: hint-then-choices and choices-then-hint end on the same value, every difficulty.
//   (3) THE LABEL IS THE VALUE: with both lifelines bought, in both orders, the answer button's text carries pts().
//   (4) THE PREVIEW IS THE VALUE: what the dialog shows before each purchase equals the value after it.
//   (5) THE AWARD PAYS THE VALUE: scoreAdd(team, pts()) moves the score by pts(), and pts() is never 0.
//
//   node t584.js <index.html>
//   FQ_T584_PLANT=oldpts      puts the old value back (halve, then subtract 5, floor 0) -> (1)(2)(3)(5) must fail
//   FQ_T584_PLANT=zeroaward   makes the award pay 0 with the fixed handler        -> (6) must PASS (it books the card
//                             and says so); FQ_T584_PLANT=stuckaward puts the old silent return back -> (6) must FAIL
//   FQ_T584_PLANT=oldpair     the old value AND the dialog's own expression - the historical tree -> (4) must fail,
//                             and (1)(2)(3)(5) with it. oldpts alone leaves (4) green on purpose: with one expression
//                             the preview and the value agree, which is what (4) asks, and (1)/(3) ask whether the one
//                             expression is right.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs = require('fs');
const path = require('path');
const PG = require('./plantguard.js');
const http = require('http');
const crypto = require('crypto');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const PLANT = process.env.FQ_T584_PLANT || '';
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5 + (PLANT ? ' PLANT ' + PLANT : ''));
const dir = path.dirname(path.resolve(PAGE));
let file = path.basename(PAGE);
// THE PLANT IS A KNOWN-BAD PAGE, not a script that overwrites a function on the window. The first version of this
// plant did `window.pts = ...`, and pts is a const inside the bundle, so nothing changed and every assertion stayed
// green - a plant that plants nothing, HARNESS-HOLES H12. The old expression is written into a copy of the built page
// instead, which is the only way to make the page actually compute the old way.
if (PLANT === 'oldpts') {
  const src = fs.readFileSync(PAGE, 'utf8');
  const oldBody = 'const cardValue = (c, o) => { const hint = o && o.hint !== undefined ? o.hint : !!c.hint; const halved = o && o.halved !== undefined ? o.halved : !!c.halved; let v = halved ? Math.floor(BASE[c.d] / 2) : BASE[c.d]; return hint ? Math.max(0, v - 5) : v; };';
  const m = src.match(/const cardValue = \(c, o\) => \{[\s\S]*?\n\};/);
  if (!m) { console.log('FAIL t584: the plant could not find cardValue in the page, so it planted nothing'); process.exit(1); }
  file = 't584-plant.html';
  const patched1 = src.replace(m[0], oldBody);
  PG.assertPlanted(src, patched1, 'oldpts');
  fs.writeFileSync(path.join(dir, file), patched1);
}
// (4) needs its own plant: the historical defect was two expressions, so putting the old cardValue back makes both
// call sites agree again and (4) stays green, which is correct - (4) asks whether the preview and the value agree, not
// whether they are right. This plant restores the second expression at the choices dialog only.
// (6) THE PRESS ITSELF. A zero award must not leave the card unadvanceable: measured on 1032, a press on «صح» with a
// value of 0 took the click and returned - no score, no advance, no message, and «غلط» was the only way off the card.
// `zeroaward` makes award() pay 0 while pts() stays correct, so (1)-(5) stay green and only the handler is exercised;
// `stuckaward` puts the old silent return back, which is what (6) has to catch.
if (PLANT === 'zeroaward' || PLANT === 'stuckaward') {
  let src = fs.readFileSync(PAGE, 'utf8');
  const p0 = src.indexOf('  const t = S.cur.team,\n    p = pts();');
  if (p0 < 0) { console.log('FAIL t584: the plant could not find award()\'s value, so it planted nothing'); process.exit(1); }
  src = src.slice(0, p0) + '  const t = S.cur.team,\n    p = 0;' + src.slice(p0 + '  const t = S.cur.team,\n    p = pts();'.length);
  if (PLANT === 'stuckaward') {
    const fixed = src.indexOf("  scoreAdd(t, p, 'question');");
    const start = src.lastIndexOf('  // 10.0 (1033): A PRESS ON THIS BUTTON', fixed);
    if (fixed < 0 || start < 0) { console.log('FAIL t584: the plant could not find the handler to revert'); process.exit(1); }
    src = src.slice(0, start) + "  if (!scoreAdd(t, p, 'question')) return;" + src.slice(fixed + "  scoreAdd(t, p, 'question');".length);
  }
  file = 't584-plant.html';
  const origA = fs.readFileSync(PAGE, 'utf8');
  PG.assertPlanted(origA, src, PLANT);
  fs.writeFileSync(path.join(dir, file), src);
}
if (PLANT === 'oldpair') {
  const src = fs.readFileSync(PAGE, 'utf8');
  const from = 'a = cardValue(c, { halved: true });';
  const m2 = src.match(/const cardValue = \(c, o\) => \{[\s\S]*?\n\};/);
  if (src.indexOf(from) < 0 || !m2) { console.log('FAIL t584: the plant could not find what to plant on, so it planted nothing'); process.exit(1); }
  const oldVal = 'const cardValue = (c, o) => { const hint = o && o.hint !== undefined ? o.hint : !!c.hint; const halved = o && o.halved !== undefined ? o.halved : !!c.halved; let v = halved ? Math.floor(BASE[c.d] / 2) : BASE[c.d]; return hint ? Math.max(0, v - 5) : v; };';
  file = 't584-plant.html';
  const patched2 = src.replace(m2[0], oldVal).replace(from, 'a = Math.max(1, Math.floor((BASE[c.d] - (c.hint ? 5 : 0)) / 2));');
  PG.assertPlanted(src, patched2, 'oldpair');
  fs.writeFileSync(path.join(dir, file), patched2);
}
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = path.join(dir, w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(p).pipe(s); }
  else s.writeHead(404).end('no');
});
let fails = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await launch(320, 568, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
  const J = b.ev;
  await sl(1400);
  await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
  await sl(2400);
  const table = JSON.parse(await J("(()=>{const out=[];for(let d=0;d<7;d++){const c={d:d,hint:false,halved:false,cat:1};out.push([BASE[d],cardValue(c,{}),cardValue(c,{hint:true}),cardValue(c,{halved:true}),cardValue(c,{hint:true,halved:true})]);}return JSON.stringify(out)})()"));
  const want = (base) => [base, Math.max(1, base - 5), Math.max(1, Math.floor(base / 2)), Math.max(1, Math.floor(Math.max(1, base - 5) / 2))];
  const badTable = table.filter((r) => JSON.stringify(r.slice(1)) !== JSON.stringify(want(r[0])));
  ok('(1) the value table: base / hint / choices / both, each step floored at 1 - ' + table.map((r) => r[0] + ':' + r.slice(1).join('/')).join('  ') + (badTable.length ? ': WRONG for base ' + badTable.map((r) => r[0]).join(',') : ''), badTable.length === 0);
  const order = JSON.parse(await J(`(()=>{const out=[];for(let d=0;d<7;d++){
    const a={d:d,hint:false,halved:false,cat:1},b={d:d,hint:false,halved:false,cat:1};
    a.hint=true;const a1=cardValue(a,{});a.halved=true;const a2=cardValue(a,{});
    b.halved=true;const b1=cardValue(b,{});b.hint=true;const b2=cardValue(b,{});
    out.push([BASE[d],a1,a2,b1,b2]);}return JSON.stringify(out)})()`));
  const badOrder = order.filter((r) => r[2] !== r[4] || r[2] !== want(r[0])[3]);
  ok('(2) the order cannot matter: hint-then-choices ends on the same value as choices-then-hint, every difficulty' + (badOrder.length ? ': ' + badOrder.map((r) => r[0]).join(',') : ''), badOrder.length === 0);
  // (3) and (4) through the app's own purchases, both orders, on a real card that has choices and a hint. The card is
  // found through pick() - the app's own path - rather than assembled by hand, because a hand-made S.cur is a state
  // play never reaches (t570 learned that the hard way: its synthetic card was 373px where a real one is 450).
  const badLabel = [], badPreview = [];
  // the card is found in the bank the page loaded, then reached through pick() - the app's own path - so the state the
  // purchases run against is a state play reaches. If no such card exists the two assertions below FAIL rather than
  // pass on an empty loop: a check that passes because it never ran is the fault this file exists to avoid.
  // The page's embedded bank is not the served bank (H8: the app fetches the live one at runtime), and its rows carry
  // empty hint text, so the hint is written into the row before the pick - the same way t570 writes its question into
  // the bank before picking it. Everything after that is the app's own path: pick() builds the card, askLf() prices it,
  // useHint() and useCh() buy, pts() is what the label and the award read.
  const found = await J(`(()=>{for(let cat=0;cat<21;cat++){for(let d=0;d<7;d++){const row=S.bank[0][cat]&&S.bank[0][cat][d];if(row&&row.ch&&row.ch.length>=4){row.hint=row.hint||'تلميح تجريبي';S.turn=0;S.used[0][cat][d]=false;pick(cat,d);const it=curItem();if(it&&it.ch&&it.ch.length>=4&&String(it.hint||'').trim())return JSON.stringify({cat:cat,d:d,id:it.id,ch:it.ch.length});}}}return 'null'})()`);
  const card = JSON.parse(found);
  if (!card) { badLabel.push('no card with choices and a hint was reachable, so the purchase path was never driven'); badPreview.push('no card with choices and a hint was reachable, so the purchase path was never driven'); }
  else {
    console.log('CARD ' + card.id + ' in category ' + card.cat + ', ' + card.ch + ' choices');
    for (const order of ['hint-then-choices', 'choices-then-hint']) {
      // EACH ORDER GETS A FRESH PAGE. The first order leaves the app's lifeline counts and the card's flags where the
      // purchases put them, and the second order's askLf() then refuses on its own guards - a state play never sees,
      // measured here as a null preview. A reload is cheaper than reasoning about which flag to reset, and it makes the
      // two orders genuinely independent runs rather than one run twice.
      await J('location.reload(); 1');
      await sl(1600);
      await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
      await sl(2400);
      await J(`(()=>{const row=S.bank[0][${card.cat}][${card.d}];row.hint=row.hint||'تلميح تجريبي';return 1})()`);
      const r = JSON.parse(await J(`(()=>{S.turn=0;S.used[0][${card.cat}][${card.d}]=false;pick(${card.cat},${card.d});const c=S.cur;
        S.lf[c.team].hint=1;S.lf[c.team].ch=1;render();
        const steps=${JSON.stringify(order)}==='hint-then-choices'?['hint','ch']:['ch','hint'];
        const out={base:BASE[c.d],preview:{},value:{}};
        for(const s of steps){
          askLf(s==='hint'?1:0);
          const m=document.querySelector('.cfm .c2');
          out.preview[s]=m?+m.textContent.trim():null;
          closeModal();
          if(s==='hint') useHint(); else useCh();
          out.value[s]=pts();
        }
        const act=document.querySelector('.q.q2 .btns.act .ok');
        out.label=act?act.textContent.trim():null;
        out.pts=pts();
        out.flags={hint:!!c.hint,halved:!!c.halved};
        return JSON.stringify(out)})()`));
      const wantBoth = want(r.base)[3];
      for (const s of Object.keys(r.preview)) if (r.preview[s] !== r.value[s]) badPreview.push(`${order} base ${r.base} ${s}: preview ${r.preview[s]} vs value ${r.value[s]}`);
      if (r.pts !== wantBoth || (r.label !== null && !r.label.includes(String(r.pts)))) badLabel.push(`${order} base ${r.base}: pts ${r.pts}, label «${r.label}», expected ${wantBoth}, flags ${JSON.stringify(r.flags)}`);
    }
  }
  ok('(3) the answer button carries the value with both lifelines bought, in both orders' + (badLabel.length ? ': ' + badLabel.join('; ') : ''), badLabel.length === 0);
  ok('(4) the preview a dialog shows equals the value the card has after that purchase' + (badPreview.length ? ': ' + badPreview.join('; ') : ''), badPreview.length === 0);
  const pay = JSON.parse(await J(`(()=>{const out=[];for(const d of [0,2,6]){const c={d:d,cat:1,hint:true,halved:true,team:0};S.cur=c;S.score=[0,0];const p=cardValue(c,{});const okAdd=scoreAdd(0,p,'t584');out.push([BASE[d],p,okAdd,S.score[0]]);}return JSON.stringify(out)})()`));
  const badPay = pay.filter((r) => !r[2] || r[3] !== r[1] || r[1] < 1);
  ok('(5) the award pays the value: scoreAdd moves the score by the card value and that value is never 0 - ' + pay.map((r) => r[0] + ' pays ' + r[1] + (r[2] ? '' : ' (REFUSED)')).join(', ') + (badPay.length ? ': WRONG for base ' + badPay.map((r) => r[0]).join(',') : ''), badPay.length === 0);
  // (6) the press: a zero award must still move the card on, and say so
  const press = JSON.parse(await J(`(()=>{window.__beat=0;SPL=0;S.turn=0;S.used[0][0][0]=false;pick(0,0);window.__beat=0;SPL=0;const before={id:S.cur.cat+'-'+S.cur.d,log:S.log.length,score:S.score.slice()};S.cur.hint=true;S.cur.halved=true;render();const pv=pts();award();const after={log:S.log.length,score:S.score.slice()};const vis=!!document.querySelector('.toast,.modal,.overlay,[class*=toast]');return JSON.stringify({before,after,vis,pts:pv})})()`));
  const advanced = press.after.log > press.before.log;
  const paid = press.after.score.some((v, i) => v !== press.before.score[i]);
  ok('(6) a press on the answer button always moves the card on: with a value of ' + press.pts + ' it ' + (advanced ? 'booked the question' : 'LEFT THE CARD STUCK') + (paid ? ' and paid' : ' and paid nothing') + (press.vis ? ', with a message on screen' : ', with nothing said') + (PLANT ? ' (plant ' + PLANT + ')' : ''), advanced && (paid || press.vis));
  await b.close();
  srv.close();
  console.log(fails ? 'LIFELINE PRICE FAILED ' + fails : 'LIFELINE PRICE ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t584 crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
