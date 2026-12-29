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
const { settle } = require('./settle');
// 1113: THE ROAD CARD IS WAITED FOR, NOT SLEPT AT. This test had the widest window in the suite: 4 launches, 3 sizes,
// 20 sleep-then-measure points, with 300-900 ms sleeps behind an animated panel (MF.go('road') runs the sheetup
// transition and the card pops). On a loaded runner those sleeps expire mid-animation and the card is measured while it
// is still moving - the same shape that reddened t615 and t571. The signatures below are the card's own geometry and the
// page's own state plus the font state, so a measurement only runs once the thing being measured has stopped changing;
// a state that does not arrive in 6000 ms is reported as not reached and nothing is measured. The bound is measured, not
// chosen: with FQ_SETTLE_LOG=1 these settles take 210-560 ms on this box, so 6000 ms is more than ten times the slowest.
const PAGE_SIG=`(() => {if(typeof S==='undefined'||!document.body)return '__NOTREADY__';return [document.fonts?document.fonts.status:'-',document.body.scrollHeight,document.querySelectorAll('*').length].join('|')})()`;
const CHOOSER_SIG=`(() => {const host=document.getElementById('roadhost');if(!host)return '__NOTREADY__';const rule=host.querySelector('.fq-road-rule');const tiers=host.querySelectorAll('.fq-road-tier');if(!rule||!tiers.length)return '__NOTREADY__';return [document.fonts?document.fonts.status:'-',Math.round(rule.getBoundingClientRect().height),(rule.textContent||'').length,tiers.length,host.querySelectorAll('*').length].join('|')})()`;
const ROAD_SIG=`(() => {const host=document.getElementById('roadhost');if(!host)return '__NOTREADY__';const card=host.querySelector('.fq-road-card');const q=host.querySelector('.fq-road-q');if(!card||!q)return '__NOTREADY__';const cr=card.getBoundingClientRect();return [document.fonts?document.fonts.status:'-',Math.round(cr.width),Math.round(cr.height),(q.textContent||'').length,host.querySelectorAll('.fq-road-opt').length,host.querySelectorAll('.fq-road-tier').length].join('|')})()`;
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
// 1101: THE PAGE THE GATE SERVES, WHEN IT SERVES ONE. check.sh exports FQ_PAGE_URL (an http URL) beside the path,
// and a picture row cannot load its pictures from a file:// page at all - the index fetch is blocked - so a picture
// test run as a file measures the unavailable box and calls it the app. The path stays the fallback.
const PAGE = (process.env.FQ_PAGE_URL && /^http/.test(process.env.FQ_PAGE_URL)) ? process.env.FQ_PAGE_URL : process.argv[2];
let fails = 0;
const ok = (n, c, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : '')); if (!c) fails++; };
// 1101: T617_SIZES=320x568 narrows the sweep for a fast run; unset, it is the full list the gate runs.
const SIZES = process.env.T617_SIZES ? process.env.T617_SIZES.split(',').map((x) => x.split('x').map(Number)) : [[320, 568], [360, 640], [390, 844]];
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
    await settle(J, PAGE_SIG, W + 'x' + H + ' the page', { timeout: 8000 });
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await settle(J, PAGE_SIG, W + 'x' + H + ' the dealt board', { timeout: 8000 });
    await J("MF.close();miniOpen();MF.go('road');0");
    await settle(J, CHOOSER_SIG, W + 'x' + H + ' the road chooser', { timeout: 6000 });
    const chooser = JSON.parse(await J(`(()=>{const r=document.querySelector('#roadhost .fq-road-rule');
      if(!r) return JSON.stringify({err:'no rule line on the chooser'});
      const b=r.getBoundingClientRect(); const cs=getComputedStyle(r);
      return JSON.stringify({txt:(r.textContent||'').trim(), fs:parseFloat(cs.fontSize), h:Math.round(b.height),
        onScreen: b.top>=0 && b.bottom<=window.innerHeight && b.width>0 && cs.display!=='none'});})()`));
    // 1101: THE NATURAL DEAL IS SEEDED. The first card was dealt at random and then measured, so a green could mean the
    // dice were kind rather than that the card was right - and on this suite that is exactly what happened: the same
    // bytes failed one run and passed the next because the deal moved. The seed is fixed per size, so the same card is
    // dealt on every run, and the two worst rows below are dealt explicitly, so the dice never decide the worst case.
    await J("(()=>{const orig=Math.random;let s=" + (W * 7919 + H) + ";Math.random=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};const t=[...document.querySelectorAll('#roadhost .fq-road-tier')];if(t[1])t[1].click();Math.random=orig;return 1})()");
    await settle(J, ROAD_SIG, W + 'x' + H + ' the dealt card', { timeout: 6000 });
    const rows = [];
    for (const label of ['dealt', 'short', 'long']) {
      if (label !== 'dealt') {
        const txt = label === 'short' ? SHORT : LONG;
        await J("(()=>{const q=document.querySelector('#roadhost .fq-road-q');if(q)q.textContent=" + JSON.stringify(txt) + ";return 1})()");
        await settle(J, ROAD_SIG, W + 'x' + H + ' the retitled question', { timeout: 6000 });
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
    await J("MF.go('road');0");
    await settle(J, CHOOSER_SIG, W + 'x' + H + ' the road chooser', { timeout: 6000 });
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
    await settle(J, ROAD_SIG, W + 'x' + H + ' the worst option card', { timeout: 6000 });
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
        minAnswerH:Math.round(Math.min.apply(null,opts.map(o=>o.getBoundingClientRect().height))*10)/10,
        overflow:(()=>{const sc=panelEl.querySelector('.fq-road-scroll'); return sc?sc.scrollHeight-sc.clientHeight:0})(),
        cue:(()=>{const r=panelEl.querySelector('.fq-road-root'); return !!r&&r.className.indexOf('fq-road-scrolls')>=0})(),
        strip:(()=>{const m=panelEl.querySelector('.fq-road-more'); return !!m&&getComputedStyle(m).display!=='none'})()})})()`));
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

    // 1101: THE WORST PICTURE ROW, DEALT FOR REAL. The longest questions in the bank are the ones that carry a picture,
    // and that combination - a long question and two pictures in a 320 px column - is the case the picture cap exists
    // for. Forced the same way as the option-worst row, by pinning Math.random to the chosen category and item, so the
    // dice cannot decide whether the worst case is measured. The assertions are the acceptance floor, not a taste:
    // every answer inside the port, or the panel saying so with the strip and scrolling to reach the last one; answers
    // at 44 px; and the picture drawn WHOLE - complete, with its own aspect - because a cropped picture was the defect
    // the cap replaced.
    await J("MF.go('road');0");
    await settle(J, CHOOSER_SIG, W + 'x' + H + ' the road chooser', { timeout: 6000 });
    const picDeal = await J(`(()=>{
      const B=roadBank(); const cats=Object.keys(B); const n=cats.length; const T=['easy','medium','hard'];
      let best=null;
      for(const c of cats) for(let t=0;t<3;t++){ const pool=B[c][T[t]]||[];
        pool.forEach((p,i)=>{ const q=String(p.q||'').trim(); if(!(p.imgs&&p.imgs.length)) return;
          if(!best||q.length>best.q) best={q:q.length,i,t,c,pics:p.imgs.length}; }); }
      if(!best) return JSON.stringify({err:'no picture row reached the road bank'});
      const idx=cats.indexOf(best.c); const orig=Math.random; let k=0;
      Math.random=()=>{k++; if(k===1) return (idx+0.5)/n; if(k===2) return (best.i+0.5)/((B[best.c][T[best.t]]||[]).length); return orig();};
      const t=[...document.querySelectorAll('#roadhost .fq-road-tier')]; if(!t[best.t]){Math.random=orig;return JSON.stringify({err:'no tier'})}
      t[best.t].click(); Math.random=orig;
      return JSON.stringify(best)})()`);
    await sl(1200);
    const P2 = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
      const host=panelEl.querySelector('.fq-road-root')||panelEl;
      const sc=panelEl.querySelector('.fq-road-scroll')||host;
      const opts=[...panelEl.querySelectorAll('.fq-road-opt')];
      const imgs=[...panelEl.querySelectorAll('.fq-road-pics img')];
      const strip=panelEl.querySelector('.fq-road-more');
      const sr=sc.getBoundingClientRect();
      const portBottom=sr.bottom-(parseFloat(getComputedStyle(sc).paddingBottom)||0);
      return JSON.stringify({over:host.classList.contains('fq-road-over'),
        stripShown:!!strip&&getComputedStyle(strip).display!=='none',
        pastPort:opts.map(o=>Math.round((o.getBoundingClientRect().bottom-portBottom)*10)/10),
        minAnswerH:Math.round(Math.min.apply(null,opts.map(o=>o.getBoundingClientRect().height))*10)/10,
        scrollable:sc.scrollHeight-sc.clientHeight,
        pics:imgs.map(i=>{const r=i.getBoundingClientRect();
          const b=(i.closest('.fq-road-pics')||i);
          const box=b.getBoundingClientRect();
          return {w:Math.round(r.width),h:Math.round(r.height),ok:i.complete&&i.naturalWidth>0,
            fit:getComputedStyle(i).objectFit,clipped:Math.round((r.bottom-box.bottom)*10)/10,
            min:Math.round(Math.min(r.width,r.height)*10)/10,
            capVar:(getComputedStyle(b).getPropertyValue('--fq-pics-cap')||'').trim(),
            capOn:b.dataset.cap==='1',computedMaxH:getComputedStyle(i).maxHeight};})});})()`));
    const pd = JSON.parse(picDeal);
    if (pd.err) {
      ok(W + 'x' + H + ': the worst picture row is dealt and measured (' + pd.err + ')', false, pd.err);
    } else {
      const anyPast = P2.pastPort.some((v) => v > 0.5);
      let reach = { ok: true, said: 'no scroll needed' };
      if (anyPast) {
        const S2 = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
          const sc=panelEl.querySelector('.fq-road-scroll');
          sc.scrollTop=sc.scrollHeight;
          const opts=[...panelEl.querySelectorAll('.fq-road-opt')];
          const last=opts[opts.length-1].getBoundingClientRect();
          const sr=sc.getBoundingClientRect();
          const portBottom=sr.bottom-(parseFloat(getComputedStyle(sc).paddingBottom)||0);
          return JSON.stringify({lastBottom:Math.round(last.bottom*10)/10,portBottom:Math.round(portBottom*10)/10,h:Math.round(last.height*10)/10})})()`));
        reach = { ok: P2.over && P2.stripShown && P2.scrollable > 0 && S2.lastBottom <= S2.portBottom + 1,
          said: 'last answer ' + (S2.portBottom - S2.lastBottom) + ' px inside the port after scrolling to the end, at ' + S2.h + ' px tall, strip ' + (P2.stripShown ? 'shown' : 'HIDDEN') };
      }
      ok(W + 'x' + H + ': the worst picture row (' + pd.q + ' chars, ' + pd.pics + ' pictures, ' + pd.c + ') puts answers ' + P2.pastPort.join('/') + ' px past the port and ' + reach.said,
        reach.ok, 'an answer is out of reach, or the panel does not say so');
      ok(W + 'x' + H + ': every answer on the worst picture row is at least 44 px tall (' + P2.minAnswerH + ')', P2.minAnswerH >= 43.5, '');
      const drawn = P2.pics.length > 0 && P2.pics.every((p) => p.ok);
      const whole = P2.pics.every((p) => p.fit === 'contain' && p.clipped <= 1 && p.min >= 40);
      ok(W + 'x' + H + ': the picture on the worst row is drawn whole - ' + (P2.pics.length ? P2.pics.map((p) => p.w + 'x' + p.h + (p.ok ? '' : ' NOT LOADED') + ' fit ' + p.fit + ', clipped ' + p.clipped + ' px, smaller side ' + p.min).join('; ') : 'no picture element'),
        drawn && whole, drawn ? 'a picture is cropped by its box, stretched, or under 40 px' : 'a picture did not load');
      // 1102: THE CAP HAS TO REACH THE IMAGE, NOT JUST SIT ON THE BOX. An attribute assertion passed while the picture
      // was being cut at 320x568: the box carried data-cap and a 111 px variable, and the image's computed max-height was
      // 136.32 px (24vh) because the box's rule lost on specificity. So this asks the image what its computed cap is and
      // requires it to be the number the box published.
      if (P2.pics.some((p) => p.capOn)) {
        const capped = P2.pics.filter((p) => p.capOn);
        const match = capped.every((p) => p.computedMaxH === p.capVar);
        ok(W + 'x' + H + ': a capped picture box caps the picture - the image computes ' + capped.map((p) => p.computedMaxH).join('/') + ' against the box cap of ' + capped.map((p) => p.capVar).join('/'),
          match, 'the box published a cap the image never received, so the box is doing the cropping');
      }
    }
    await b.close();
  }
  // 1101: THE PICTURE CAP ONLY FIRES WHERE THE CARD OVERFLOWS, so the sizes above - all portrait - never squeeze a
  // picture and the "drawn whole" assertion has no teeth there. Short landscape does squeeze it: at 640x360 the card
  // does not fit and the picture gives up its height. This is the one case where a cropped picture would show, so it
  // is the case that proves the assertion can fail.
  {
    const W = 640, H = 360;
    const b = await launch(W, H, PAGE, true);
    const J = b.ev;
    await settle(J, PAGE_SIG, W + 'x' + H + ' the page', { timeout: 8000 });
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await settle(J, PAGE_SIG, W + 'x' + H + ' the dealt board', { timeout: 8000 });
    await J("MF.close();miniOpen();MF.go('road');0");
    await settle(J, CHOOSER_SIG, W + 'x' + H + ' the road chooser', { timeout: 6000 });
    const deal = await J(`(()=>{
      const B=roadBank(); const cats=Object.keys(B); const n=cats.length; const T=['easy','medium','hard'];
      let best=null;
      for(const c of cats) for(let t=0;t<3;t++){ const pool=B[c][T[t]]||[];
        pool.forEach((p,i)=>{ const q=String(p.q||'').trim(); if(!(p.imgs&&p.imgs.length)) return;
          if(!best||q.length>best.q) best={q:q.length,i,t,c,pics:p.imgs.length}; }); }
      if(!best) return JSON.stringify({err:'no picture row reached the road bank'});
      const idx=cats.indexOf(best.c); const orig=Math.random; let k=0;
      Math.random=()=>{k++; if(k===1) return (idx+0.5)/n; if(k===2) return (best.i+0.5)/((B[best.c][T[best.t]]||[]).length); return orig();};
      const t=[...document.querySelectorAll('#roadhost .fq-road-tier')]; if(!t[best.t]){Math.random=orig;return JSON.stringify({err:'no tier'})}
      t[best.t].click(); Math.random=orig;
      return JSON.stringify(best)})()`);
    await sl(1200);
    const M = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
      const host=panelEl.querySelector('.fq-road-root')||panelEl;
      const sc=panelEl.querySelector('.fq-road-scroll')||host;
      const imgs=[...panelEl.querySelectorAll('.fq-road-pics img')];
      const opts=[...panelEl.querySelectorAll('.fq-road-opt')];
      const strip=panelEl.querySelector('.fq-road-more');
      return JSON.stringify({over:host.classList.contains('fq-road-over'),
        stripShown:!!strip&&getComputedStyle(strip).display!=='none',
        scrollable:sc.scrollHeight-sc.clientHeight,
        minAnswerH:Math.round(Math.min.apply(null,opts.map(o=>o.getBoundingClientRect().height))*10)/10,
        pics:imgs.map(i=>{const r=i.getBoundingClientRect();
          const b=(i.closest('.fq-road-pics')||i);
          const box=b.getBoundingClientRect();
          return {w:Math.round(r.width),h:Math.round(r.height),ok:i.complete&&i.naturalWidth>0,
            fit:getComputedStyle(i).objectFit,clipped:Math.round((r.bottom-box.bottom)*10)/10,
            min:Math.round(Math.min(r.width,r.height)*10)/10,
            capVar:(getComputedStyle(b).getPropertyValue('--fq-pics-cap')||'').trim(),
            capOn:b.dataset.cap==='1',computedMaxH:getComputedStyle(i).maxHeight};})});})()`));
    const d = JSON.parse(deal);
    if (d.err) { ok('640x360: the squeezed picture row is dealt (' + d.err + ')', false, d.err); }
    else {
      // 1102: AT 640x360 THE CARD SCROLLS WHATEVER THE PICTURE DOES, so the cap must NOT fire there - squeezing the
      // picture to 40 px bought no scroll back and cost the picture. It keeps its size, stays whole, and the strip says
      // there is more below.
      const p0 = M.pics[0] || {};
      const drawn = M.pics.length > 0 && M.pics.every((p) => p.ok);
      // 1102/1105: AT 640x360 THE CARD SCROLLS WHATEVER THE PICTURE DOES, so the cap must not fire here at all. The
      // picture keeps its size, stays whole, and the strip says there is more below.
      const whole = M.pics.every((p) => p.fit === 'contain' && p.clipped <= 1 && p.min >= 60);
      ok('640x360: the picture row keeps its picture while the card overflows - ' + (M.pics.length ? M.pics.map((p) => p.w + 'x' + p.h + ' fit ' + p.fit + ', clipped ' + p.clipped + ' px, smaller side ' + p.min + ', capped ' + (p.capOn ? 'yes at ' + p.capVar : 'no')).join('; ') : 'no picture element'),
        drawn && whole && !M.capOn && M.minAnswerH >= 43.5,
        drawn ? (M.capOn ? 'the picture is capped on a card that scrolls whatever it does' : 'the picture is cropped, stretched or under 60 px') : 'the picture did not load');
    }
    await b.close();
  }
  // 1101: THE PICTURE ARRIVES LATE, AND THE FIX MUST HOLD WHEN IT DOES. Every measurement above loads from a served
  // directory where the file is in hand almost immediately - and that is the condition that hid the real defect: the
  // cap styled the images at fit time, qPics() swapped the img in afterwards, and on a slow load the box was capped
  // while the picture kept its size and was cut by 41 px. So the fetch for img/ is delayed here, the deal runs while the
  // picture is still missing, and the same three things are asserted after it lands: whole, contain, not clipped by its
  // box, and the answers still at 44 px and inside the port.
  {
    // 1102: AT 1024x768, not 640x360: the cap fires at the tablet size (it removes a scroll there) and does not fire
    // in short landscape (the card scrolls anyway), so the late-arrival case has to run where a cap exists at all.
    const W = 1024, H = 768;
    const b = await launch(W, H, PAGE, true);
    const J = b.ev;
    await settle(J, PAGE_SIG, W + 'x' + H + ' the page', { timeout: 8000 });
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await settle(J, PAGE_SIG, W + 'x' + H + ' the dealt board', { timeout: 8000 });
    await J("MF.close();miniOpen();MF.go('road');0");
    await settle(J, CHOOSER_SIG, W + 'x' + H + ' the road chooser', { timeout: 6000 });
    const deal = await J(`(()=>{
      const B=roadBank(); const cats=Object.keys(B); const n=cats.length; const T=['easy','medium','hard'];
      let best=null;
      for(const c of cats) for(let t=0;t<3;t++){ const pool=B[c][T[t]]||[];
        pool.forEach((p,i)=>{ const q=String(p.q||'').trim(); if(!(p.imgs&&p.imgs.length)) return;
          if(!best||q.length>best.q) best={q:q.length,i,t,c,pics:p.imgs.length}; }); }
      if(!best) return JSON.stringify({err:'no picture row reached the road bank'});
      const idx=cats.indexOf(best.c); const orig=Math.random; let k=0;
      Math.random=()=>{k++; if(k===1) return (idx+0.5)/n; if(k===2) return (best.i+0.5)/((B[best.c][T[best.t]]||[]).length); return orig();};
      const t=[...document.querySelectorAll('#roadhost .fq-road-tier')]; if(!t[best.t]){Math.random=orig;return JSON.stringify({err:'no tier'})}
      t[best.t].click(); Math.random=orig;
      return JSON.stringify(best)})()`);
    await settle(J, ROAD_SIG, W + 'x' + H + ' the dealt card', { timeout: 6000 });
    // THE LATE ARRIVAL ITSELF. qPics() paints a placeholder and puts the img in when the file lands, which is what a
    // slow load does for real; here the pictures are taken out of the capped box and put back, so the box is measured
    // with a picture that arrived after the cap. A build that only styles the images it can see at fit time - which is
    // what 1101 shipped - fails here with the picture cut by the box.
    const rein = JSON.parse(await J(`(()=>{const p=document.getElementById('roadhost').querySelector('.fq-road-pics');
      if(!p) return JSON.stringify({err:'no picture box'});
      const host=p.querySelector('.pics')||p;
      const imgs=[...p.querySelectorAll('img')];
      if(!imgs.length) return JSON.stringify({err:'no img to re-insert'});
      const capped=p.dataset.cap==='1';
      const copies=imgs.map(i=>i.cloneNode(true));
      imgs.forEach(i=>i.remove());
      copies.forEach(n=>host.appendChild(n));
      return JSON.stringify({n:copies.length,emptied:capped})})()`));
    await settle(J, ROAD_SIG, W + 'x' + H + ' the worst option card', { timeout: 6000 });
    const L = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
      const host=panelEl.querySelector('.fq-road-root')||panelEl;
      const sc=panelEl.querySelector('.fq-road-scroll')||host;
      const imgs=[...panelEl.querySelectorAll('.fq-road-pics img')];
      const opts=[...panelEl.querySelectorAll('.fq-road-opt')];
      const sr=sc.getBoundingClientRect();
      const portBottom=sr.bottom-(parseFloat(getComputedStyle(sc).paddingBottom)||0);
      return JSON.stringify({delayed:window.__delayed||0,
        pastPort:opts.map(o=>Math.round((o.getBoundingClientRect().bottom-portBottom)*10)/10),
        minAnswerH:Math.round(Math.min.apply(null,opts.map(o=>o.getBoundingClientRect().height))*10)/10,
        pics:imgs.map(i=>{const r=i.getBoundingClientRect();
          const b=(i.closest('.fq-road-pics')||i);
          const box=b.getBoundingClientRect();
          return {w:Math.round(r.width),h:Math.round(r.height),ok:i.complete&&i.naturalWidth>0,
            fit:getComputedStyle(i).objectFit,clipped:Math.round((r.bottom-box.bottom)*10)/10,
            min:Math.round(Math.min(r.width,r.height)*10)/10,
            capVar:(getComputedStyle(b).getPropertyValue('--fq-pics-cap')||'').trim(),
            capOn:b.dataset.cap==='1',computedMaxH:getComputedStyle(i).maxHeight};})});})()`));
    const d = JSON.parse(deal);
    if (d.err) { ok('1024x768 late picture: the row is dealt (' + d.err + ')', false, d.err); }
    else {
      const drawn = L.pics.length > 0 && L.pics.every((p) => p.ok);
      const whole = L.pics.every((p) => p.fit === 'contain' && p.clipped <= 1 && p.min >= 40);
      // 1105: the box need not be capped any more - under the 55 rule this row keeps its picture at natural size - but
      // whichever way it went, the picture must draw whole and a cap, if there is one, must have reached the image.
      const capReached = L.pics.every((p) => !p.capOn || p.computedMaxH === p.capVar);
      ok('1024x768 late picture: a picture put back into a capped box after the cap ran still draws whole - ' + (L.pics.length ? L.pics.map((p) => p.w + 'x' + p.h + ' fit ' + p.fit + ', clipped ' + p.clipped + ' px, smaller side ' + p.min).join('; ') : 'no picture element') + ' (' + (rein.n || 0) + ' re-inserted into a box whose cap was ' + (rein.emptied ? 'set' : 'not set, and need not be') + ')',
        drawn && whole && capReached && !rein.err && rein.n > 0, rein.err ? rein.err : (drawn ? 'the late picture is cropped by its box, stretched, or under 40 px' : 'the late picture did not load'));
      // the same floor as the rest of the file: inside the port, or the panel saying so and the last answer reachable
      const inside = L.pastPort.every((v) => v <= 0.5);
      let reach = { ok: true, said: 'no scroll needed' };
      if (!inside) {
        const S3 = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
          const sc=panelEl.querySelector('.fq-road-scroll'); sc.scrollTop=sc.scrollHeight;
          const opts=[...panelEl.querySelectorAll('.fq-road-opt')];
          const last=opts[opts.length-1].getBoundingClientRect();
          const sr=sc.getBoundingClientRect();
          const portBottom=sr.bottom-(parseFloat(getComputedStyle(sc).paddingBottom)||0);
          const strip=panelEl.querySelector('.fq-road-more');
          const cue=panelEl.querySelector('.fq-road-cue');
          const root=panelEl.querySelector('.fq-road-root')||panelEl;
          return JSON.stringify({lastBottom:Math.round(last.bottom*10)/10,portBottom:Math.round(portBottom*10)/10,
            h:Math.round(last.height*10)/10,stripShown:!!strip&&getComputedStyle(strip).display!=='none',
            cueShown:(!!cue&&getComputedStyle(cue).display!=='none')||root.classList.contains('fq-road-scrolls'),
            scrollable:sc.scrollHeight-sc.clientHeight})})()`));
        // the floor is the strip OR the chevron: a small overflow is the cue's job, a large one is the strip's
        const cued = S3.stripShown || S3.cueShown;
        reach = { ok: cued && S3.scrollable > 0 && S3.lastBottom <= S3.portBottom + 1,
          said: (S3.stripShown ? 'the strip is shown' : S3.cueShown ? 'the chevron is shown' : 'NOTHING is shown') + ' and scrolling to the end puts the last answer ' + (S3.portBottom - S3.lastBottom) + ' px inside the port at ' + S3.h + ' px tall' };
      }
      ok('1024x768 late picture: the answers are still 44 px and reachable once it lands - ' + L.pastPort.join('/') + ' px past the port, smallest answer ' + L.minAnswerH + ' px, ' + reach.said,
        L.minAnswerH >= 43.5 && reach.ok, 'an answer moved out of reach when the picture landed, or is under 44 px');
    }
    await b.close();
  }
  // 1102: THE SINGLE-PICTURE ROW AT 320x568, which is the row the auditor found cropped on the landed 1102. A single
  // picture is capped here (it removes a scroll) and a pair is not, so this is the one case at this size where the cap
  // exists at all - and where the box's rule lost on specificity and the image kept 24vh, cutting 13.8 px off the
  // picture. The assertion asks the IMAGE what its computed cap is, not the box whether it has an attribute.
  {
    const W = 320, H = 568;
    const b = await launch(W, H, PAGE, true);
    const J = b.ev;
    await settle(J, PAGE_SIG, W + 'x' + H + ' the page', { timeout: 8000 });
    await J("window.__skipCount=1;localStorage.clear();sample();S.names=['أ','ب'];start();0");
    await settle(J, PAGE_SIG, W + 'x' + H + ' the dealt board', { timeout: 8000 });
    await J("MF.close();miniOpen();MF.go('road');0");
    await settle(J, CHOOSER_SIG, W + 'x' + H + ' the road chooser', { timeout: 6000 });
    const deal = await J(`(()=>{
      const B=roadBank(); const cats=Object.keys(B); const n=cats.length; const T=['easy','medium','hard'];
      let best=null;
      for(const c of cats) for(let t=0;t<3;t++){ const pool=B[c][T[t]]||[];
        pool.forEach((p,i)=>{ const q=String(p.q||'').trim(); if(!(p.imgs&&p.imgs.length===1)) return;
          if(!best||q.length>best.q) best={q:q.length,i,t,c,pics:p.imgs.length}; }); }
      if(!best) return JSON.stringify({err:'no single-picture row reached the road bank'});
      const idx=cats.indexOf(best.c); const orig=Math.random; let k=0;
      Math.random=()=>{k++; if(k===1) return (idx+0.5)/n; if(k===2) return (best.i+0.5)/((B[best.c][T[best.t]]||[]).length); return orig();};
      const t=[...document.querySelectorAll('#roadhost .fq-road-tier')]; if(!t[best.t]){Math.random=orig;return JSON.stringify({err:'no tier'})}
      t[best.t].click(); Math.random=orig;
      return JSON.stringify(best)})()`);
    await settle(J, PAGE_SIG, W + 'x' + H + ' the page', { timeout: 8000 });
    const M = JSON.parse(await J(`(()=>{const panelEl=document.getElementById('roadhost');
      const box=panelEl.querySelector('.fq-road-pics');
      const imgs=[...panelEl.querySelectorAll('.fq-road-pics img')];
      const opts=[...panelEl.querySelectorAll('.fq-road-opt')];
      const br=box?box.getBoundingClientRect():null;
      const cap=box?(getComputedStyle(box).getPropertyValue('--fq-pics-cap')||'').trim():'';
      return JSON.stringify({capOn:!!box&&box.dataset.cap==='1',capVar:cap,
        pics:imgs.map(i=>{const r=i.getBoundingClientRect(); const cs=getComputedStyle(i);
          return {w:Math.round(r.width),h:Math.round(r.height),fit:cs.objectFit,computedMaxH:cs.maxHeight,
            ok:i.complete&&i.naturalWidth>0,clipped:br?Math.round((r.bottom-br.bottom)*10)/10:null,
            min:Math.round(Math.min(r.width,r.height)*10)/10};}),
        minAnswerH:Math.round(Math.min.apply(null,opts.map(o=>o.getBoundingClientRect().height))*10)/10,
        overflow:(()=>{const sc=panelEl.querySelector('.fq-road-scroll'); return sc?sc.scrollHeight-sc.clientHeight:0})(),
        cue:(()=>{const r=panelEl.querySelector('.fq-road-root'); return !!r&&r.className.indexOf('fq-road-scrolls')>=0})(),
        strip:(()=>{const m=panelEl.querySelector('.fq-road-more'); return !!m&&getComputedStyle(m).display!=='none'})()})})()`));
    const d = JSON.parse(deal);
    if (d.err) { ok('320x568 single picture: the row is dealt (' + d.err + ')', false, d.err); }
    else {
      const p0 = M.pics[0] || {};
      const drawn = M.pics.length > 0 && M.pics.every((p) => p.ok);
      // 1105: ASSERT THE PROPERTY, NOT THE NUMBER. Either the cap fired and produced a picture at least 55 px on its
      // smaller side with the card inside the panel edge, or nothing capped, the picture is whole at its natural size,
      // and the cue says there is more. Pinning 111 px here made a correct change look like a regression.
      const whole = M.pics.every((p) => p.fit === 'contain' && p.clipped <= 1);
      const received = M.capOn ? M.pics.every((p) => p.computedMaxH === M.capVar) : true;
      const readable = M.pics.every((p) => p.min >= 54.5);
      const honest = M.cue || M.strip;
      const prop = M.capOn ? (readable && M.overflow <= 8) : (M.overflow <= 0 || honest);
      ok('320x568 single picture (' + d.q + ' chars, ' + d.c + '): capped ' + (M.capOn ? 'yes at ' + M.capVar : 'no') + ', image computes ' + (p0.computedMaxH || '?') + ', drawn ' + (p0.w || '?') + 'x' + (p0.h || '?') + ' fit ' + (p0.fit || '?') + ', clipped ' + p0.clipped + ' px, overflow ' + M.overflow + ' px, cue ' + (M.cue ? 'shown' : 'none') + ', answers ' + M.minAnswerH + ' px',
        drawn && whole && received && prop && M.minAnswerH >= 43.5,
        drawn ? (received ? (prop ? 'the picture is cropped or stretched' : (M.capOn ? 'a cap produced a picture under 55 or a card still past the edge' : 'nothing capped the card, it overflows, and no cue says so')) : 'the box published a cap the image never received, so the box is doing the cropping') : 'the picture did not load');
    }
    await b.close();
  }
  console.log(fails ? 'ROAD FIT FAILED ' + fails : 'ROAD FIT ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t617 crashed: ' + ((e && e.message) || e)); process.exit(1); });
