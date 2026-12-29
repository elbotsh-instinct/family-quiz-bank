// t618: the road's emoji category is answerable - the stimulus is its own element, it paints big enough to tell one
// emoji from another, and it stays on one row inside the card.
//
// The defect this exists for, measured on the served 1080 build: on an emoji question the stimulus was a character
// inside the question sentence at the question's own size - 16 px at 320, 17 px at 390 - and one emoji cannot be told
// from another at 16 px across a table. The category was not answerable, not badly laid out.
//
// What it asserts, at 320, 360 and 390: a .fq-road-stim element exists on an emoji question; its painted font-size is
// at least 40 px; it paints on ONE row (its box is no taller than 1.2 of its own size); its box is inside the card and
// the card inside the screen; the label is still at the 16 px floor and carries no emoji characters; the four answers
// are still 44 px tall. Then one targeted case at 320: the six-codepoint ZWJ question (✈️👨‍✈️) paints on one row too,
// which is the case that a width-based size has to step down for if the device's emoji font is wide.
//
//   node t618.js <index.html>
require('./crashguard.js');
const { settle } = require('./settle');
// 1113: THE MINI PANEL IS WAITED FOR, NOT SLEPT AT. This test measured the card 400-900 ms after each drive, with the
// panel animating in, so a loaded runner measured it while it was still moving - the shape that reddened t615, t571 and
// t617. Every sleep that stands between a drive and a measurement is now a settle on the panel's own state: its data-g,
// its scroll sizes, the text it is drawing and that text's computed size, plus the font state. A visible splash or beat
// overlay is a NOT-READY return rather than a value, because the assertion reads what is on top. The bound is 12000 ms,
// measured with FQ_SETTLE_LOG=1 (see the commit for the numbers). No assertion, threshold or size list changed.
const PAGE_SIG=`(() => {if(typeof S==='undefined'||!document.body)return '__NOTREADY__';return [document.fonts?document.fonts.status:'-',document.body.scrollHeight,document.querySelectorAll('*').length].join('|')})()`;
const MINI_SIG=`(() => {if(document.querySelectorAll('.splash,.beat').length)return '__NOTREADY__';const m=document.getElementById('mini');if(!m)return '__NOTREADY__';const leaf=[...m.querySelectorAll('*')].filter(e=>!e.children.length&&(e.textContent||'').trim().length>0);const t=leaf.length?leaf[leaf.length-1]:null;return [document.fonts?document.fonts.status:'-',m.getAttribute('data-g')||'',m.scrollWidth,m.scrollHeight,m.querySelectorAll('*').length,t?t.textContent.trim().length:0,t?getComputedStyle(t).fontSize:'-'].join('|')})()`;
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const SIZES = [[320, 568], [360, 640], [390, 844]];
const EMOJI_RE = '/[\\u{1F000}-\\u{1FAFF}\\u{2190}-\\u{21FF}\\u{2300}-\\u{23FF}\\u{2460}-\\u{24FF}\\u{25A0}-\\u{27BF}\\u{2900}-\\u{297F}\\u{2B00}-\\u{2BFF}\\u{3030}\\u{303D}\\u{3297}\\u{3299}\\uFE0F\\u200D]/gu';
// pin Math.random to a constant so deal() lands on the emoji category, then (optionally) on one question in its pool
const DEAL = (poolIdx, tierIdx) => `(()=>{
  const cats=Object.keys(roadBank()); const idx=cats.indexOf('إيموجي');
  if(idx<0) return JSON.stringify({err:'no emoji category in the bank'});
  const n=cats.length; const TIERS=['easy','medium','hard'];
  const pool=roadBank()['إيموجي'][TIERS[${tierIdx}]]||[];
  const m=pool.length;
  if(!m) return JSON.stringify({err:'empty pool'});
  const catC=(idx+0.5)/n;
  const poolC=(${poolIdx} >= 0) ? (${poolIdx}+0.5)/m : 0.5;
  // deal() asks for the category first and the question second, so the stub answers those two calls and leaves the rest
  // (the shuffle) to the page's own randomness.
  const orig=Math.random; let k=0;
  Math.random=()=>{ k++; if(k===1) return catC; if(k===2) return poolC; return orig(); };
  const t=[...document.querySelectorAll('#roadhost .fq-road-tier')];
  if(!t[${tierIdx}]){Math.random=orig;return JSON.stringify({err:'no tier button'})}
  t[${tierIdx}].click(); Math.random=orig;
  const tag=document.querySelector('#roadhost .fq-road-tag');
  return JSON.stringify({tag:tag?tag.textContent:'', q:(document.querySelector('#roadhost .fq-road-q')||{}).textContent||''});
})()`;

const MEASURE = `(()=>{
  const host=document.getElementById('roadhost');
  if(!host) return JSON.stringify({err:'no road'});
  const card=host.querySelector('.fq-road-card');
  const stim=host.querySelector('.fq-road-stim');
  const q=host.querySelector('.fq-road-q');
  const opts=[...host.querySelectorAll('.fq-road-opt')];
  if(!card) return JSON.stringify({err:'no card'});
  if(!stim) return JSON.stringify({err:'no stimulus element'});
  const cs=getComputedStyle(stim);
  const size=parseFloat(cs.fontSize);
  const sr=stim.getBoundingClientRect(), cr=card.getBoundingClientRect(), qr=q?q.getBoundingClientRect():null;
  const re=new RegExp(${JSON.stringify(EMOJI_RE.slice(1, -3))},'gu');
  return JSON.stringify({
    size:Math.round(size*10)/10, stimH:Math.round(sr.height*10)/10, stimW:Math.round(sr.width*10)/10,
    oneRow: sr.height <= size*1.2,
    inCard: sr.top >= cr.top-1 && sr.bottom <= cr.bottom+1 && sr.left >= cr.left-1 && sr.right <= cr.right+1,
    cardBottom: Math.round(cr.bottom*10)/10, vh: window.innerHeight,
    label: q?(q.textContent||'').trim():'', labelHasEmoji: q?re.test(q.textContent||''):true,
    labelFont: q?parseFloat(getComputedStyle(q).fontSize):0,
    minAns: opts.length?Math.round(Math.min.apply(null,opts.map(o=>o.getBoundingClientRect().height))*10)/10:0,
    n: opts.length
  });})()`;

const PILOT_IDX = `(()=>{
  const B=roadBank()['إيموجي']||{}; const TIERS=['easy','medium','hard'];
  for(let t=0;t<TIERS.length;t++){ const pool=B[TIERS[t]]||[];
    const i=pool.findIndex(p=>/✈️👨‍✈️/.test(p.q||''));
    if(i>=0) return JSON.stringify({tier:t, idx:i, n:pool.length, q:pool[i].q}); }
  return JSON.stringify({tier:-1, idx:-1, q:''});
})()`;

(async () => {
  for (const [W, H] of SIZES) {
    const b = await launch(W, H, PAGE, true);
    const J = b.ev;
    await settle(J, PAGE_SIG, W + 'x' + H + ' the page', { timeout: 12000 });
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await settle(J, PAGE_SIG, W + 'x' + H + ' the dealt board', { timeout: 12000 });
    await J("MF.close();miniOpen();MF.go('road');0");
    await settle(J, MINI_SIG, W + 'x' + H + ' the chooser', { timeout: 12000 });
    const dealt = JSON.parse(await J(DEAL(-1, 0)));
    await settle(J, MINI_SIG, W + 'x' + H + ' the panel', { timeout: 12000 });
    const r = JSON.parse(await J(MEASURE));
    const tagOk = dealt.tag && dealt.tag.indexOf('إيموجي') >= 0;
    ok(W + 'x' + H + ': the dealt question is an emoji question and paints a stimulus element (' + (dealt.err || dealt.tag) + ')',
      !dealt.err && tagOk && !r.err, r.err || '');
    if (!r.err) {
      ok(W + 'x' + H + ': the stimulus paints at 40 px or more (' + r.size + ' px, ' + r.stimW + 'x' + r.stimH + ')', r.size >= 39.5, '');
      ok(W + 'x' + H + ': the stimulus paints on one row (' + r.stimH + ' tall at ' + r.size + ' px)', r.oneRow, '');
      ok(W + 'x' + H + ': the stimulus is inside the card and the card inside the screen (' + r.cardBottom + ' of ' + r.vh + ')',
        r.inCard && r.cardBottom <= r.vh + 0.5, '');
      ok(W + 'x' + H + ': the label keeps the words, has no emoji left in it, and stays at 16 px or more (' + JSON.stringify(r.label) + ' at ' + r.labelFont + ')',
        !r.labelHasEmoji && r.labelFont >= 15.5 && r.label.length > 0, '');
      ok(W + 'x' + H + ': the four answers are still 44 px tall (' + r.minAns + ', ' + r.n + ' answers)', r.n === 4 && r.minAns >= 43.5, '');
      // 1084: THE STIMULUS MUST NOT COST THE SCREEN A SCROLL. BLIND SPOT, named rather than hidden: every label in the
      // emoji pool is 30-40 characters, so the settle loop has never been exercised by a label long enough to wrap; if one
      // ever enters the bank this assertion catches it as a scroll rather than the layout going quiet. fitStim used to compare the card's bottom with
      // window.innerHeight, which let a size through that left the panel scrolling 3 px at 320 (480 of 477) - the card was
      // inside the screen but outside the scroll area's content box. Red on the 1081 build, green from 1084.
      const sc = JSON.parse(await J(`(()=>{const panel=document.getElementById('roadhost');
        const root=panel.querySelector('.fq-road-root')||panel;
        return JSON.stringify({scroll:root.scrollHeight, client:root.clientHeight,
          panelScroll:panel.scrollHeight, panelClient:panel.clientHeight})})()`));
      ok(W + 'x' + H + ': the emoji stimulus costs the road no scroll (' + sc.scroll + '/' + sc.client + ' in the scroll area, ' + sc.panelScroll + '/' + sc.panelClient + ' in the panel)',
        sc.scroll <= sc.client + 1 && sc.panelScroll <= sc.panelClient + 1, 'the stimulus leaves the road scrolling');
    }
    await b.close();
  }
  // the ZWJ case, at the narrowest screen: the widest row in the bank is three glyphs, but this one is the six-codepoint
  // sequence a width-based size has to survive.
  const b2 = await launch(320, 568, PAGE, true);
  const J2 = b2.ev;
  await settle(J2, PAGE_SIG, '320x568 the page', { timeout: 12000 });
  await J2("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
  await settle(J2, PAGE_SIG, '320x568 the dealt board', { timeout: 12000 });
  await J2("MF.close();miniOpen();MF.go('road');0");
  await settle(J2, MINI_SIG, '320x568 the chooser', { timeout: 12000 });
  const pi = JSON.parse(await J2(PILOT_IDX));
  let pilot = { err: 'pilot question not in the easy pool' };
  if (pi.idx >= 0) {
    const d = JSON.parse(await J2(DEAL(pi.idx, pi.tier)));
    await settle(J2, MINI_SIG, '320x568 the panel', { timeout: 12000 });
    pilot = JSON.parse(await J2(MEASURE));
    pilot.dealt = d;
  }
  ok('320: the six-codepoint ZWJ question (✈️👨‍✈️) paints a stimulus on one row at 40 px or more (' +
    (pilot.err || (pilot.size + ' px, ' + pilot.stimW + 'x' + pilot.stimH + ', label ' + JSON.stringify(pilot.label))) + ')',
    !pilot.err && pilot.size >= 39.5 && pilot.oneRow && pilot.inCard && !pilot.labelHasEmoji, pilot.err || '');
  await b2.close();
  console.log(fails ? 'EMOJI STIMULUS FAILED ' + fails : 'EMOJI STIMULUS ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t618 crashed: ' + ((e && e.message) || e)); process.exit(1); });
