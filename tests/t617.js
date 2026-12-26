// t617: «الطريق»'s play card keeps its four answers inside itself and inside the screen, and its width is the column's.
//
// The defects this exists for, both found by the auditor on the served 1078 build:
//   1. AT 320 THE FOURTH ANSWER WAS OFF-SCREEN. host scrollHeight 512 against clientHeight 477, the card's bottom at 560
//      and the fourth answer running 563 to 603 - outside its own card and below the edge of a 568 px screen, so it
//      could not be tapped. Three different questions gave identical numbers, so it was not question-dependent.
//      The cause was the answers: `flex: 1 1 0` with a 40 px min-height cannot shrink, so the overflow left the card.
//   2. THE CARD'S WIDTH FOLLOWED THE QUESTION TEXT. At 360 a short question gave card 173.5 and lanes 78.5 where a long
//      one gave 344 and 189.3 - the whole column collapsed to a strip in the middle of the phone, because the root had
//      no width and sized to its content. The content sizing was meant for HEIGHT only.
//
// The lane's own check missed defect 1 because it asked the host whether the host scrolled while a CHILD overflowed it.
// This asks the question the player asks: is any answer's bottom past its card, and is any answer's bottom past the
// screen. And it asks it with a short question and a long one, not just the one the game dealt, because defect 2 only
// showed on a short question.
//
//   node t617.js <index.html>
require('./crashguard.js');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
const SIZES = [[320, 568], [360, 640], [390, 844]];
const SHORT = 'ما ناتج 7 × 8؟';
const LONG = 'رتب خطوات تنظيم السكر في الدم من الأول: (إفراز الإنسولين - ارتفاع السكر بعد الأكل - رجوع السكر لطبيعته - استشعار البنكرياس للسكر) (اختر الترتيب الصحيح)';
const MEASURE = `(()=>{
  const panelEl=document.getElementById('roadhost');
  const host=(panelEl&&panelEl.querySelector('.fq-road-root'))||panelEl;
  if(!host) return JSON.stringify({err:'no road'});
  const R=e=>{const r=e.getBoundingClientRect();return {t:r.top,b:r.bottom,l:r.left,r:r.right,w:r.width,h:r.height}};
  const card=host.querySelector('.fq-road-card');
  const panel=host;  // 1083: the scroll area is the root; the panel only clips
  const opts=[...host.querySelectorAll('.fq-road-opt')];
  if(!card||!opts.length) return JSON.stringify({err:'no card or no answers'});
  const cs=getComputedStyle(host);
  const padL=parseFloat(cs.paddingLeft)||0, padR=parseFloat(cs.paddingRight)||0;
  const cr=R(card), rr=R(host);
  return JSON.stringify({
    vh: window.innerHeight,
    cardW: Math.round(cr.w*10)/10, cardH: Math.round(cr.h*10)/10,
    columnW: Math.round((host.clientWidth-padL-padR)*10)/10, rootW: Math.round(rr.w*10)/10,
    panelClientW: panel.clientWidth, panelScrollW: panel.scrollWidth,
    panelScrollH: panel.scrollHeight, panelClientH: panel.clientHeight,
    pastCard: opts.map(o=>Math.round((o.getBoundingClientRect().bottom-cr.b)*10)/10),
    pastScreen: opts.map(o=>Math.round((o.getBoundingClientRect().bottom-window.innerHeight)*10)/10),
    cardPastScreen: Math.round((cr.b-window.innerHeight)*10)/10,
    n: opts.length, q: (host.querySelector('.fq-road-q')||{}).textContent||'',
    minAnswerH: Math.round(Math.min.apply(null, opts.map(o=>o.getBoundingClientRect().height))*10)/10,
    qFont: parseFloat(getComputedStyle(host.querySelector('.fq-road-q')).fontSize),
    arrange: getComputedStyle(host.querySelector('.fq-road-ans')).display === 'grid' ? '2x2' : 'column',
    tag: (()=>{const tg=host.querySelector('.fq-road-tag'); if(!tg) return null;
      const b=tg.getBoundingClientRect(); return {txt:(tg.textContent||'').trim(), fs:parseFloat(getComputedStyle(tg).fontSize),
        onScreen: b.top>=0 && b.bottom<=window.innerHeight && b.width>0};})()
  });})()`;
(async () => {
  for (const [W, H] of SIZES) {
    const b = await launch(W, H, PAGE, true);
    const J = b.ev;
    await sl(1500);
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await sl(400);
    await J("MF.close();miniOpen();MF.go('road');0");
    await sl(700);
    const chooser = JSON.parse(await J(`(()=>{const r=document.querySelector('#roadhost .fq-road-rule');
      if(!r) return JSON.stringify({err:'no rule line on the chooser'});
      const b=r.getBoundingClientRect(); const cs=getComputedStyle(r);
      return JSON.stringify({txt:(r.textContent||'').trim(), fs:parseFloat(cs.fontSize), h:Math.round(b.height),
        onScreen: b.top>=0 && b.bottom<=window.innerHeight && b.width>0 && cs.display!=='none'});})()`));
    await J("(()=>{const t=[...document.querySelectorAll('#roadhost .fq-road-tier')];if(t[1])t[1].click();return 1})()");
    await sl(900);
    const rows = [];
    for (const label of ['dealt', 'short', 'long']) {
      if (label !== 'dealt') {
        const txt = label === 'short' ? SHORT : LONG;
        await J("(()=>{const q=document.querySelector('#roadhost .fq-road-q');if(q)q.textContent=" + JSON.stringify(txt) + ";return 1})()");
        await sl(300);
      }
      const r = JSON.parse(await J(MEASURE));
      if (r.err) { rows.push({ label, err: r.err }); continue; }
      r.label = label;
      rows.push(r);
    }
    const good = rows.filter((r) => !r.err);
    const outside = good.filter((r) => r.pastCard.some((v) => v > 0.5));
    const offscreen = good.filter((r) => r.pastScreen.some((v) => v > 0.5) || r.cardPastScreen > 0.5);
    const narrow = good.filter((r) => Math.abs(r.cardW - r.columnW) > 1.5 || r.panelScrollW > r.panelClientW + 0.5);
    const scrolls = good.filter((r) => r.panelScrollH > r.panelClientH + 0.5);
    const show = (rs) => rs.map((r) => r.label + ' ' + r.pastCard.join('/') + ' ' + r.cardW + 'of' + r.columnW).join('; ');
    ok(W + 'x' + H + ': every answer stays inside the card it belongs to (' + (good.length ? good.map((r) => r.label + ' ' + r.pastCard.join('/')).join('; ') : 'not measured') + ')',
      outside.length === 0 && good.length === 3, outside.length ? show(outside) : '');
    ok(W + 'x' + H + ': no answer and no card edge is past the bottom of the screen (' + (good.length ? good.map((r) => r.label + ' ' + r.pastScreen.join('/') + ' card ' + r.cardPastScreen).join('; ') : 'not measured') + ')',
      offscreen.length === 0 && good.length === 3, offscreen.length ? show(offscreen) : '');
    ok(W + 'x' + H + ': the card is the column\'s width, not the question\'s, and the column is the panel\'s (' + (good.length ? good.map((r) => r.label + ' ' + r.cardW + ' of ' + r.columnW + ', root ' + r.rootW + ' of ' + r.panelClientW).join('; ') : 'not measured') + ')',
      narrow.length === 0 && good.length === 3, narrow.length ? show(narrow) : '');
    const lowTap = good.filter((r) => r.minAnswerH < 43.5);
    const lowText = good.filter((r) => r.qFont < 15.5);
    ok(W + 'x' + H + ': the rule line is on the chooser, on screen and at 13 px or more (' + (chooser.err || (chooser.fs + 'px, ' + chooser.h + ' tall, ' + (chooser.onScreen ? 'on screen' : 'off screen'))) + ')',
      !chooser.err && chooser.onScreen && chooser.fs >= 12.5 && chooser.h > 0);
    const tag = good.length ? good[0].tag : null;
    ok(W + 'x' + H + ': the tier chip states the cost in play, on screen and at 13 px or more (' + (tag ? tag.txt + ' at ' + tag.fs + 'px, ' + (tag.onScreen ? 'on screen' : 'off screen') : 'not measured') + ')',
      !!tag && tag.onScreen && tag.fs >= 12.5);
    ok(W + 'x' + H + ': every answer is at least 44 px tall to hit (' + (good.length ? good.map((r) => r.label + ' ' + r.minAnswerH).join('; ') : 'not measured') + ')',
      lowTap.length === 0 && good.length === 3, lowTap.length ? show(lowTap) : '');
    ok(W + 'x' + H + ': the question never drops below 16 px (' + (good.length ? good.map((r) => r.label + ' ' + r.qFont).join('; ') : 'not measured') + ')',
      lowText.length === 0 && good.length === 3, lowText.length ? show(lowText) : '');
    ok(W + 'x' + H + ': the play column does not scroll (' + (good.length ? good.map((r) => r.label + ' ' + r.panelScrollH + '/' + r.panelClientH).join('; ') : 'not measured') + ')',
      scrolls.length === 0 && good.length === 3, scrolls.length ? show(scrolls) : '');
    // 1083: THE WORST QUESTION BY OPTION LENGTH, DEALT FOR REAL. The proof that let 1080 through asked about the longest
    // QUESTION; the thing that breaks the card is a long OPTION. This deals the pool's worst and asserts the two things
    // that were never asserted: no answer's bottom past the card's, and no answer's bottom past the screen's - unless the
    // card is measured to overflow, in which case the panel must SAY so (fq-road-over plus a visible strip) instead of
    // scrolling silently while answers sit off the screen. Red on 1080: no class, no strip, two answers 150 px below.
    await J("MF.go('road');0"); await sl(700);
    const worstDeal = await J(`(()=>{
      const B=roadBank(); const cats=Object.keys(B); const n=cats.length; const T=['easy','medium','hard'];
      let best=null;
      for(const c of cats) for(let t=0;t<3;t++){ const pool=B[c][T[t]]||[];
        pool.forEach((p,i)=>{ const m=Math.max.apply(null,(p.ch||[]).map(x=>String(x).length));
          if(!best||m>best.m) best={m,i,t,c}; }); }
      const idx=cats.indexOf(best.c); const orig=Math.random; let k=0;
      Math.random=()=>{k++; if(k===1) return (idx+0.5)/n; if(k===2) return (best.i+0.5)/((B[best.c][T[best.t]]||[]).length); return orig();};
      const t=[...document.querySelectorAll('#roadhost .fq-road-tier')]; if(!t[best.t]){Math.random=orig;return JSON.stringify({err:'no tier'})}
      t[best.t].click(); Math.random=orig;
      return JSON.stringify({m:best.m, cat:best.c, q:(document.querySelector('#roadhost .fq-road-q')||{}).textContent||''})})()`);
    await sl(600);
    const W2 = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
      const host=(panelEl&&panelEl.querySelector('.fq-road-root'))||panelEl;
      const card=host.querySelector('.fq-road-card'); const panel=host;
      const opts=[...host.querySelectorAll('.fq-road-opt')]; const strip=(panelEl||host).querySelector('.fq-road-more');
      const cr=card.getBoundingClientRect(), pr=panel.getBoundingClientRect();
      const sr=strip?strip.getBoundingClientRect():null;
      return JSON.stringify({over:host.classList.contains('fq-road-over'),
        stripShown:!!strip&&getComputedStyle(strip).display!=='none',
        stripOnScreen:!!sr&&sr.height>0&&sr.top>=0&&sr.bottom<=window.innerHeight+1,
        pastCard:opts.map(o=>Math.round((o.getBoundingClientRect().bottom-cr.bottom)*10)/10),
        pastScreen:opts.map(o=>Math.round((o.getBoundingClientRect().bottom-window.innerHeight)*10)/10),
        pastPort:opts.map(o=>Math.round((o.getBoundingClientRect().bottom-(pr.bottom-(parseFloat(getComputedStyle(panelEl).paddingBottom)||0)))*10)/10),
        overflow:Math.round((cr.bottom-pr.bottom)*10)/10,
        scrollable:panel.scrollHeight-panel.clientHeight,
        minAnswerH:Math.round(Math.min.apply(null,opts.map(o=>o.getBoundingClientRect().height))*10)/10})})()`));
    const wd = JSON.parse(worstDeal);
    // 1087: THE STRIP IS DECIDED BY AN ANSWER, NOT BY THE CARD. 1086 asked whether the CARD's box ran past the port, and
    // the card's padding and shadow are allowed to run past it: on the 131-character question and on every picture row
    // the strip fired with all four answers on screen, then took 28 px off the port and made the content scroll. So the
    // guard now asks what the player sees: is any ANSWER outside the port? If none is, the strip must be absent even
    // when the card's box runs past the edge. If one is, the strip must be there AND scrolling must bring the last
    // answer fully inside the port, because a strip with no reachable answer is the same lie in the other direction.
    const anyAnswerPast = W2.pastPort.some((v) => v > 0.5);
    if (!anyAnswerPast) {
      ok(W + 'x' + H + ': the worst option question (' + (wd.m || '?') + ' chars) keeps every answer inside the port (' + W2.pastPort.join('/') + '), so no strip - the card box may run past it by ' + W2.overflow + ' px',
        !W2.over && !W2.stripShown, 'a strip is shown while every answer is inside the port');
    } else {
      const S = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
        const sc=panelEl.querySelector('.fq-road-scroll');
        const before=sc.scrollTop; sc.scrollTop=sc.scrollHeight;
        const opts=[...panelEl.querySelectorAll('.fq-road-opt')];
        const last=opts[opts.length-1].getBoundingClientRect();
        const sr=sc.getBoundingClientRect();
        const portBottom=sr.bottom-(parseFloat(getComputedStyle(sc).paddingBottom)||0);
        return JSON.stringify({lastBottom:Math.round(last.bottom*10)/10,portBottom:Math.round(portBottom*10)/10,
          h:Math.round(last.height*10)/10,from:Math.round(before),to:Math.round(sc.scrollTop)})})()`));
      ok(W + 'x' + H + ': the worst option question (' + (wd.m || '?') + ' chars) puts an answer ' + W2.pastPort.join('/') + ' px past the port, and the panel SAYS SO - fq-road-over set, the strip visible and on screen, the panel scrolls by ' + W2.scrollable + ' px, and scrolling to the end puts the last answer ' + (S.portBottom - S.lastBottom) + ' px inside the port at ' + S.h + ' px tall',
        W2.over && W2.stripShown && W2.stripOnScreen && W2.scrollable > 0 && S.lastBottom <= S.portBottom + 1 && S.h >= 43.5,
        'no visible fallback, or the last answer is not reachable by scrolling');
    }
    ok(W + 'x' + H + ': every answer is still at least 44 px tall on the worst question (' + W2.minAnswerH + ')', W2.minAnswerH >= 43.5, '');
    await b.close();
  }
  console.log(fails ? 'ROAD FIT FAILED ' + fails : 'ROAD FIT ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t617 crashed: ' + ((e && e.message) || e)); process.exit(1); });
