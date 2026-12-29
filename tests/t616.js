// t616: «من أنا»'s word is sized to the outcome, not to a search.
//
// The defect this exists for: on 1075 the word settled 9% smaller than on 1073 (auditor: 138 / 94 / 83 at 320 became
// 126 / 82 / 71), and worse than the 9%, the same word read 69 px in one browser session and 71 in another. The fit was
// a decrement loop over boxes that had not been laid out yet - the card read 244 wide where it settles at 296, and the
// band read 110 where it settles at 365 - so the size depended on when the fit happened to run.
//
// What this proves, for the shortest, a middle and the longest word of the 102, at 320x568, 360x640 and 390x844:
//   1. the settled ink keeps at least 8% of the card on every side (the rule the fit exists to satisfy),
//   2. the card fits inside the band it is given,
//   3. the card is one size per width across the three words, and that width is the viewport less the paddings,
//   4. the same word lands on the same size twice in a row, so the answer does not depend on when the fit ran.
// The ink is read from canvas actualBoundingBox - the only non-pixel measure of the paint on this face. A Range would
// report the line box, about 1.9x the ink, and would call every word an overflow while the paint is inside.
//
//   node t616.js <index.html>
require('./crashguard.js');
const { settle } = require('./settle');
// 1113: THE MINI PANEL IS WAITED FOR, NOT SLEPT AT. This test measured the card 400-900 ms after each drive, with the
// panel animating in, so a loaded runner measured it while it was still moving - the shape that reddened t615, t571 and
// t617. Every sleep that stands between a drive and a measurement is now a settle on the panel's own state: its data-g,
// its scroll sizes, the text it is drawing and that text's computed size, the who card's own box (which is what the ink
// share and the one-size-per-width assertions read, and which the first attempt left out - it settled on the text's size
// while the card was still being fitted), plus the font state. A visible splash or beat
// overlay is a NOT-READY return rather than a value, because the assertion reads what is on top. The bound is 12000 ms,
// measured with FQ_SETTLE_LOG=1 (see the commit for the numbers). No assertion, threshold or size list changed.
const PAGE_SIG=`(() => {if(typeof S==='undefined'||!document.body)return '__NOTREADY__';return [document.fonts?document.fonts.status:'-',document.body.scrollHeight,document.querySelectorAll('*').length].join('|')})()`;
const MINI_SIG=`(() => {if(document.querySelectorAll('.splash,.beat').length)return '__NOTREADY__';const m=document.getElementById('mini');if(!m)return '__NOTREADY__';const leaf=[...m.querySelectorAll('*')].filter(e=>!e.children.length&&(e.textContent||'').trim().length>0);const t=leaf.length?leaf[leaf.length-1]:null;const card=m.querySelector('.fq-who-card');const cr=card?card.getBoundingClientRect():null;return [document.fonts?document.fonts.status:'-',m.getAttribute('data-g')||'',m.scrollWidth,m.scrollHeight,m.querySelectorAll('*').length,t?t.textContent.trim().length:0,t?getComputedStyle(t).fontSize:'-',cr?Math.round(cr.width*10)/10:0,cr?Math.round(cr.height*10)/10:0].join('|')})()`;
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const SIZES = [[320, 568], [360, 640], [390, 844]];
const WORDS = ['جدو', 'البطيخ', 'مصباح علاء الدين'];
const MEASURE = (w) => `(()=>{const card=document.querySelector('#mini .fq-who-card');if(!card)return JSON.stringify({err:'no card'});
  const cs=getComputedStyle(card);const fs=parseFloat(cs.fontSize);const cr=card.getBoundingClientRect();
  const mini=document.getElementById('mini');const head=mini.querySelector('.mt');const mb=card.closest('.mb');
  const panelPad=parseFloat(getComputedStyle(mb).paddingLeft)||0;const colPad=parseFloat(getComputedStyle(card.parentElement).paddingLeft)||0;
  const band=mini.clientHeight-head.offsetHeight-2*(parseFloat(getComputedStyle(mb).paddingTop)||0);
  const cv=document.createElement('canvas').getContext('2d');
  const fam=cs.fontFamily,wt=cs.fontWeight,stl=cs.fontStyle,lh=parseFloat(cs.lineHeight)/fs||1.3;
  const meas=(t,px)=>{cv.font=stl+' '+wt+' '+px+'px '+fam;return cv.measureText(t)};
  const maxW=parseFloat(cs.width)-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  const ws=${JSON.stringify(w)}.split(/\\s+/);const lines=[];let cur='';
  for(const x of ws){const t=cur?cur+' '+x:x;if(cur&&meas(t,fs).width>maxW){lines.push(cur);cur=x}else cur=t}
  if(cur)lines.push(cur);
  let wmax=0,asc=0,desc=0;
  for(const ln of lines){const k=meas(ln,fs);if(k.width>wmax)wmax=k.width;const a=k.actualBoundingBoxAscent,d=k.actualBoundingBoxDescent;if(a>asc)asc=a;if(d>desc)desc=d}
  const inkH=(lines.length-1)*fs*lh+asc+desc;
  const up=fs+3;const upBox=(px)=>{const ls=[];let c2='';
    for(const x of ws){const t=c2?c2+' '+x:x;if(c2&&meas(t,px).width>maxW){ls.push(c2);c2=x}else c2=t}
    if(c2)ls.push(c2);let w2=0,a2=0,d2=0;
    for(const ln of ls){const k=meas(ln,px);if(k.width>w2)w2=k.width;const a=k.actualBoundingBoxAscent,d=k.actualBoundingBoxDescent;if(a>a2)a2=a;if(d>d2)d2=d}
    return {w:w2,h:(ls.length-1)*px*lh+a2+d2}};
  const ub=upBox(up);const upSide=(cr.width-ub.w)/2/cr.width;
  return JSON.stringify({fs:fs,cardW:Math.round(cr.width*10)/10,cardH:Math.round(cr.height*10)/10,band:band,inkW:wmax,inkH:inkH,
    shareTop:(cr.height-inkH)/2/cr.height,shareSide:(cr.width-wmax)/2/cr.width,
    upFs:up,upSide:upSide,upWider:ub.w>maxW,
    derived:document.documentElement.clientWidth-2*(panelPad+colPad)});})()`;
(async () => {
  for (const [W, H] of SIZES) {
    const b = await launch(W, H, PAGE, true);
    const J = b.ev;
    await settle(J, PAGE_SIG, W + 'x' + H + ' the page', { timeout: 12000 });
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await settle(J, PAGE_SIG, W + 'x' + H + ' the dealt board', { timeout: 12000 });
    await J("MF.close();miniOpen();MF.go('who');MF2.whostart();mStop();0");
    await settle(J, MINI_SIG, W + 'x' + H + ' the panel', { timeout: 12000 });
    const rows = [];
    const tight = [];
    const bands = [];
    const widths = new Set();
    const drift = [];
    for (const w of WORDS) {
      const seen = [];
      for (let i = 0; i < 2; i++) {
        await J("M.t.words=[" + JSON.stringify(w) + "];M.t.wi=0;MF2.whook();0");
        await settle(J, MINI_SIG, W + 'x' + H + ' the word', { timeout: 12000 });
        const r = JSON.parse(await J(MEASURE(w)));
        if (r.err) { tight.push(w + ': ' + r.err); break; }
        seen.push(r);
        rows.push(r);
        widths.add(r.cardW);
        if (r.shareTop < 0.08 || r.shareSide < 0.08) tight.push(w + ' ' + Math.round(r.shareTop * 1000) / 10 + '%/' + Math.round(r.shareSide * 1000) / 10 + '%');
        if (r.cardH > r.band + 0.5) bands.push(w + ' ' + r.cardH + ' > ' + r.band);
      }
      if (seen.length === 2 && seen[0].fs !== seen[1].fs) drift.push(w + ' ' + seen[0].fs + ' then ' + seen[1].fs);
    }
    ok(W + 'x' + H + ': the settled ink keeps at least 8% of the card on every side for all three words (tightest ' +
      (rows.length ? Math.round(Math.min.apply(null, rows.map((r) => Math.min(r.shareTop, r.shareSide))) * 1000) / 10 + '%' : 'not measured') + ')' +
      (tight.length ? ': ' + tight.join('; ') : ''), tight.length === 0 && rows.length === WORDS.length * 2);
    ok(W + 'x' + H + ': the card fits inside the band it is given (' + (rows.length ? rows.map((r) => r.cardH + '<=' + r.band).join(', ') : 'not measured') + ')', bands.length === 0 && rows.length === WORDS.length * 2);
    ok(W + 'x' + H + ': the card is one size per width across the three words and it is the viewport less the paddings (' +
      (rows.length ? [...widths].join(' / ') + ' against derived ' + rows[0].derived : 'not measured') + ')',
      widths.size === 1 && rows.length === WORDS.length * 2 && Math.abs(rows[0].cardW - rows[0].derived) < 1.5);
    const under = rows.filter((r) => !r.upWider && r.upSide >= 0.08).map((r) => r.fs + ' could be ' + r.upFs);
    ok(W + 'x' + H + ': every word is at its ceiling - three pixels larger would break the rule' + (under.length ? ': ' + under.join('; ') : ''),
      under.length === 0 && rows.length === WORDS.length * 2);
    ok(W + 'x' + H + ': the same word lands on the same size twice in a row' + (drift.length ? ': ' + drift.join('; ') : ''), drift.length === 0 && rows.length === WORDS.length * 2);
    await b.close();
  }
  console.log(fails ? 'WHO FIT FAILED ' + fails : 'WHO FIT ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t616 crashed: ' + ((e && e.message) || e)); process.exit(1); });
