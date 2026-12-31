// t609: WITH BOTH LIFELINES BOUGHT, THE HINT PANEL ENDS ABOVE THE PINNED ANSWER ROW - PRESSED THROUGH THE UI.
//
// Why this exists: on the served 1050 a host who bought a hint and then the choices could be left reading the hint
// through the pinned answer row. The hint's own reveal scrolls the card so the panel ends above the row; buying the
// choices afterwards re-renders the card taller, which moves the panel down by the height the choices row adds and
// leaves the old scroll behind. Measured through these presses on the 1050 build: card c01-0141 at 320x568, hint only
// panel 295.6-392.4 against an answer row at 406.4 (clear, 14 px), then both lifelines panel 383.1-454.8 against an
// answer row at 418.0 - 36.8 px UNDER it, card at scroll 0 of 62; card c04-0255 the same way, 52.5 px under, scroll
// 0 of 78. On the 1052 build the same two cards end 14 px clear with the scroll taken (62 of 62, 78 of 78).
//
// WHY THE PRESSES AND NOT THE FLAGS: three harnesses measured this defect today and all three set S.cur.hint and
// S.cur.halved as flags instead of pressing the buttons. A flag-set test is green on 1050 and green on 1051, because
// the path that breaks is the purchase, not the state. Every press here is a CDP mouse press at the control's own
// centre, never element.click(), and every card is dealt by pressing a real tile on the real board.
//
// THE TILE GATE: the board is up before the intro splash has gone, and a press that lands on the splash deals nothing
// while every later control is missing. So the tile is polled until it is enabled and topmost at its own centre, the
// press is dispatched, and the press only counts once data-view reads 'q'. Up to twelve tries.
//
// THE CARD IS CHOSEN, NOT DEALT AT RANDOM: of the live tiles the probe presses the heaviest row on the board (stem +
// hint + four choices), which is the row most likely to need a scroll, and it prints the row it measured. FQ_CARDS
// sets how many cards it walks (default 2, one per team, because a team's lifelines are spent once used; a card whose
// hint tile reads spent is left alone and reported rather than counted).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2] || 'index.html');
const BUILD = path.dirname(PAGE);
const file = path.basename(PAGE);
const REPO = path.join(__dirname, '..');
const W = 320, H = 568;
const CARDS = +(process.env.FQ_CARDS || 2);  // one card per team: each team's lifelines are fresh
let fails = 0;
const ok = (msg, cond) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + msg); };
// build.py embeds the bank in the page and does not copy bank.json into dist/, and hint illustrations live in the
// repo's img/. A server that only knows the build directory answers the bank and the pictures with a 404, which
// renders every hint image as nothing. The repo is the fallback for both.
const TYPES = { '.json': 'application/json', '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = [path.join(BUILD, w), path.join(REPO, w)].find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
  if (p) {
    s.writeHead(200, { 'content-type': TYPES[path.extname(w)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ err: 'notfound', url: w }));
});
const STATE = `(()=>{const tiles=document.querySelectorAll('.tile');
  return JSON.stringify({view:(typeof S!=='undefined'?S.view:null),dv:document.documentElement.getAttribute('data-view'),
    tiles:tiles.length,splash:document.querySelectorAll('.splash,.csp').length,md:!!document.getElementById('md'),
    body:String((document.body&&document.body.innerText)||'').replace(/\\s+/g,' ').slice(0,90)});})()`;
const EINFO = (sel, re) => `(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})];
  if(!els.length) return JSON.stringify({err:'none',n:0});
  const e=${re ? `els.find(x=>(${re}).test((x.textContent||'').replace(/\\s+/g,' ')))` : 'els[0]'};
  if(!e) return JSON.stringify({err:'notext',n:els.length,texts:els.map(x=>(x.textContent||'').replace(/\\s+/g,' ').trim().slice(0,18))});
  const r=e.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
  const top=document.elementFromPoint(cx,cy);
  return JSON.stringify({cx:+cx.toFixed(1),cy:+cy.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),
    top:top?(top.tagName+'.'+String(top.className).slice(0,24)):'null',self:!!top&&(e===top||e.contains(top)),
    dis:!!e.disabled,cls:String(e.className||''),txt:(e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40)});})()`;
// the board's live tiles, each with the bank row behind it, so the heaviest row can be chosen by what it carries.
// 10.3 (1068): FOUND BY WHAT IT IS, NOT BY THE NAME OF THE FUNCTION IT CALLS. This used to parse the tile's onclick for
// pick(d,d), which meant a rename of that handler broke the finder - and the tile's handler is now tileTap(), which is
// pick() with the count's refusal in front of it. A tile's identity is its place on the board: the column order is
// ACT(), and the depth is its own dN class. That survives any rename.
const BOARD = `(()=>{const out=[];const act=(typeof ACT==='function'?ACT():[]);
  document.querySelectorAll('.board .col').forEach((col,ci)=>{const c=act[ci];
    col.querySelectorAll('.tile').forEach((t)=>{const dm=/\\bd([0-3])\\b/.exec(String(t.className||''));const d=dm?+dm[1]:-1;
      const row=(typeof S!=='undefined'&&c!=null)?(((S.bank||[])[S.turn]||[])[c]||[])[d]:null;
      const r=t.getBoundingClientRect();
      const cx=r.x+r.width/2,cy=r.y+r.height/2;
      const top=document.elementFromPoint(cx,cy);
      out.push({c:c!=null?c:-1,d,dis:!!t.disabled,txt:(t.textContent||'').replace(/\\s+/g,' ').trim().slice(0,10),
        x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),
        cx:+cx.toFixed(1),cy:+cy.toFixed(1),self:!!top&&(t===top||t.contains(top)),
        topEl:top?(top.tagName+'.'+String(top.className).slice(0,22)):'null',
        ql:row?String(row.q||'').length:0,hl:row?String(row.hint||'').length:0,ch:row&&row.ch?row.ch.length:0,id:row?String(row.id||''):''});});});
  return JSON.stringify(out);})()`;
const DESC = `(()=>{try{const c=S.cur;if(!c)return JSON.stringify({err:'nocur'});
  const row=(((S.bank||[])[c.team]||[])[c.cat]||[])[c.d]||{};
  return JSON.stringify({cat:c.cat,catName:(typeof CATS!=='undefined'?CATS[c.cat]:''),d:c.d,id:row.id||'',
    ql:String(row.q||'').length,hl:String(row.hint||'').length,ch:(row.ch||[]).length,hint:c.hint===true,halved:c.halved===true,
    q:String(row.q||'').slice(0,44)});}catch(e){return JSON.stringify({err:'threw',m:String((e&&e.message)||e)});}})()`;
// the measurement: the panel's drawn box against the pinned answer row's top, plus the card's scroll state so a card
// that never needed a scroll is distinguishable from one that did
// 1127: A PLANT FOR THE RE-POINTED ASSERTION. FQ_T609_PLANT=unreach pulls the card back to the top after the measurement
// and asserts that the re-pointed promise FAILS there - the panel is under the answer row and its last line is beyond the
// card's remaining range, so neither shape holds. Without a plant, a re-pointed assertion is a promise nobody has seen
// bite.
const PLANT = process.env.FQ_T609_PLANT || '';
const MEASURE = `(()=>{try{const q=document.querySelector('html[data-view="q"] .q.q2');
  if(!q)return JSON.stringify({err:'noq'});
  const hb=q.querySelector('.box.hintbox'),ans=q.querySelector('.btns.ansrow'),hdr=q.querySelector('.qtop');
  if(!hb||!ans||!hdr)return JSON.stringify({err:'noparts',hb:!!hb,ans:!!ans,hdr:!!hdr});
  const R=e=>+e.getBoundingClientRect().top.toFixed(1),B=e=>+e.getBoundingClientRect().bottom.toFixed(1);
  // 1127: the two numbers the re-pointed promise needs. qFirst is the question's own first line, sliver is the worst
  // line at the top edge as a fraction of its height, and panelLast is the bottom of the panel's last text line - the
  // thing a player has to reach when the panel no longer has to sit above the answer row.
  let qFirst=null,sliver=null,panelLast=null;
  const qt=q.querySelector('.text.qtext, .text');
  if(qt){const rr=document.createRange();rr.selectNodeContents(qt);
    for(const b of rr.getClientRects()){if(b.height<6)continue;qFirst=+b.top.toFixed(1);break;}}
  const edge=B(hdr);
  const els=[qt,...q.querySelectorAll('.ch > div')].filter(Boolean);
  for(const el of els){const rr=document.createRange();rr.selectNodeContents(el);
    for(const b of rr.getClientRects()){if(b.height<6)continue;
      if(b.top<edge-0.5&&b.bottom>edge+0.5){const f=(b.bottom-edge)/b.height;if(sliver===null||f<sliver)sliver=+f.toFixed(3);}}}
  const tx=hb.querySelector('.hinttx')||hb;
  {const rr=document.createRange();rr.selectNodeContents(tx);
   for(const b of rr.getClientRects()){if(b.height<6)continue;panelLast=+b.bottom.toFixed(1);}}
  return JSON.stringify({cap:hb.style.maxHeight||'',content:hb.scrollHeight,panelTop:R(hb),panelBottom:B(hb),
    ansTop:R(ans),hdrBottom:B(hdr),scroll:Math.round(q.scrollTop),max:Math.round(q.scrollHeight-q.clientHeight),
    cardH:Math.round(q.getBoundingClientRect().height),qFirst:qFirst,sliver:sliver,panelLast:panelLast});}catch(e){return JSON.stringify({err:'threw',m:String((e&&e.message)||e)});}})()`;
// two equal reads in a row means the card has stopped moving. The reveal runs its fit pass on the next frames, and a
// measurement taken inside that window is a measurement of a card in motion.
const SIG = `(()=>{const q=document.querySelector('html[data-view="q"] .q.q2');if(!q)return '{"q":0}';
  const hb=q.querySelector('.box.hintbox'),ans=q.querySelector('.btns.ansrow');
  const r=e=>e?[Math.round(e.getBoundingClientRect().top*10)/10,Math.round(e.getBoundingClientRect().bottom*10)/10]:[0,0];
  return JSON.stringify({hb:r(hb),ans:r(ans),st:Math.round(q.scrollTop),sh:Math.round(q.scrollHeight),ch:Math.round(q.clientHeight)});})()`;

async function info(b, sel, re) { try { return JSON.parse(await b.ev(EINFO(sel, re))); } catch (e) { return { err: 'eval', m: String((e && e.message) || e) }; } }
async function press(b, x, y) {
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sl(30);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
// pressControl: poll until the control is present, enabled and (when asked) topmost at its own centre, then press it.
async function pressControl(b, sel, re, opts) {
  const o = opts || {}, tries = o.tries || 8, gap = o.gap || 250;
  let last = null;
  for (let i = 0; i < tries; i++) {
    const inf = await info(b, sel, re);
    last = inf;
    if (!inf.err && !inf.dis && (!o.topmost || inf.self) && inf.w > 0 && inf.h > 0) {
      await press(b, inf.cx, inf.cy);
      return { pressed: true, tries: i + 1, inf };
    }
    await sl(gap);
  }
  return { pressed: false, tries, inf: last };
}
async function waitFor(b, expr, budget, gap) {
  const t0 = Date.now();
  while (Date.now() - t0 < budget) {
    let v = null;
    try { v = await b.ev(expr); } catch (e) { v = null; }
    if (v) return { ok: true, waited: Date.now() - t0 };
    await sl(gap || 100);
  }
  return { ok: false, waited: Date.now() - t0 };
}
async function settle(b, budget) {
  const t0 = Date.now(); let prev = null, same = 0, last = null;
  while (Date.now() - t0 < budget) {
    const s = await b.ev(SIG); last = s;
    if (s === prev) { if (++same >= 2) return { ok: true, waited: Date.now() - t0 }; }
    else { same = 0; prev = s; }
    await sl(120);
  }
  return { ok: false, waited: Date.now() - t0, sig: last };
}
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await launch(W, H, 'http://127.0.0.1:' + srv.address().port + '/' + file, false);
  const J = b.ev;
  const measured = [], scrolled = [];
  try {
    // the flow a host walks: أسئلة جاهزة, التالي, ابدأ المسابقة
    const r1 = await pressControl(b, '.fcard', '/أسئلة جاهزة/', { topmost: true });
    ok(`the flow offers «أسئلة جاهزة» and the press lands (${r1.pressed ? r1.inf.txt.slice(0, 18) : JSON.stringify(r1.inf)})`, r1.pressed);
    await sl(500);
    const r2 = await pressControl(b, '#fnext, .fpri', '/التالي/', { topmost: true });
    ok(`the flow's «التالي» takes the press (${r2.pressed ? r2.inf.txt : JSON.stringify(r2.inf)})`, r2.pressed);
    await sl(500);
    const r3 = await pressControl(b, '.fpri.go, .fpri', '/ابدأ المسابقة/', { topmost: true });
    ok(`«ابدأ المسابقة» takes the press (${r3.pressed ? r3.inf.txt : JSON.stringify(r3.inf)})`, r3.pressed);
    const bd = await waitFor(b, `document.querySelectorAll('.tile').length>0`, 12000, 150);
    let st = JSON.parse(await J(STATE));
    ok(`the board is dealt after «ابدأ المسابقة» (${st.tiles} tiles, data-view ${st.dv}, ${bd.waited} ms)`, bd.ok && st.tiles > 0 && st.view === 'board');
    if (!bd.ok || !st.tiles) { await b.close(); srv.close(); console.log('HINT PANEL ABOVE THE ANSWER ROW FAILED ' + (fails || 1)); process.exit(1); }
    // the intro splash covers the board: the tile poll would retry through it, but waiting it out keeps the log honest
    const sp = await waitFor(b, `document.querySelectorAll('.splash,.csp').length===0`, 12000, 150);
    if (!sp.ok) console.log(`note: the intro splash was still up after ${sp.waited} ms`);
    // 10.3 (1068): AND THE TAP WAITS FOR THE COUNT. The tile's handler refuses a press while __beat is set (tileTap), so
    // a harness that pressed the moment the intro splash cleared was pressing into the 3-2-1 - and until 1068 it dealt a
    // card only because the page took that tap THROUGH the scrim, which is the defect this build fixed. A player cannot
    // deal a card during the count either. This waits the count out the way a player does; on a build without the count
    // (__skipCount) it returns at once, and on the 1067 page, where the tile still calls pick(), it costs one read.
    const cnt = await waitFor(b, `window.__beat?0:1`, 12000, 120);
    if (!cnt.ok) console.log(`note: the count was still up after ${cnt.waited} ms`);
    for (let n = 0; n < CARDS; n++) {
      const tiles = JSON.parse(await J(BOARD));
      // a tile whose centre is outside the viewport cannot be pressed at its centre: elementFromPoint answers null and
      // the press goes nowhere. Only tiles drawn whole on the screen are candidates, and the board is read again after
      // each card, so a board that scrolled is not a dead end.
      const live = tiles.filter((t) => !t.dis && t.c >= 0 && t.ql > 0 && t.x >= 0 && t.y >= 0 && t.x + t.w <= W && t.y + t.h <= H);
      if (!live.length) { console.log(`note: no live tile drawn whole on the ${W}x${H} screen after ${n} card(s) (${tiles.filter((t) => !t.dis).length} live, ${tiles.length} total)`); break; }
      // the heaviest row on the board: the stem, the hint and four choices are what make a card need its scroll
      live.sort((a, c) => (c.ql + c.hl + 60 * (c.ch ? 1 : 0)) - (a.ql + a.hl + 60 * (a.ch ? 1 : 0)));
      const t = live[0];
      let dealt = false, tries = 0, seen = [];
      for (let k = 0; k < 12 && !dealt; k++) {
        // 10.3 (1068): the press aims at the tile the board read already described - centre, owner and disabled state -
        // rather than re-finding it by its handler's name. One finder, one truth.
        const ti = t;
        tries = k + 1;
        if (seen.length < 4) seen.push(ti.topEl || ti.err || '');
        // topmost is reported, not required: the app accepts the press even when another element owns the point, so
        // after three tries that saw a blocker the press is dispatched anyway and the view decides.
        if (!ti.err && !ti.dis && (ti.self || k >= 3)) {
          await press(b, ti.cx, ti.cy);
          await sl(300);
          const s2 = JSON.parse(await J(STATE));
          if (s2.dv === 'q') { dealt = true; break; }
        }
        await sl(400);
      }
      ok(`card ${n + 1}: the tile «${t.txt}» (${t.id}, stem ${t.ql}, hint ${t.hl}, ${t.ch} choices) deals a card on press (tries ${tries}${seen.length ? ', topmost seen: ' + seen.join(' / ') : ''})`, dealt);
      if (!dealt) break;
      // the card's ~3 s lock (the category splash and the 3-2-1 count), then the splash out
      await sl(2900);
      const clear = await waitFor(b, `(()=>{const c=document.querySelectorAll('.csp,.splash').length;const a=document.querySelector('.btns.act button.ok');return c===0&&!!a&&!a.disabled;})()`, 9000, 120);
      const d0 = JSON.parse(await J(DESC));
      const tag = `card ${n + 1} (${d0.id || '?'} ${d0.catName || ''} ${d0.d})`;
      ok(`${tag} the card is up and the lock has cleared (${clear.ok ? clear.waited + ' ms' : 'still locked after ' + clear.waited + ' ms'})`, clear.ok && !d0.err);
      if (!clear.ok || d0.err) break;
      // a card whose team has already spent its hint cannot be measured: leave it and say so rather than call it a red
      const pre = await info(b, 'button.lfk', '/تلميح/');
      if (pre.err || /off|na/.test(pre.cls) || pre.dis) {
        console.log(`note: ${tag} is skipped: the hint tile reads ${pre.err ? JSON.stringify(pre.err) : JSON.stringify(pre.cls)} (${pre.txt || ''})`);
        await pressControl(b, '.btns.act button.ok', '/صح/', { topmost: true, tries: 8 });
        await waitFor(b, `document.documentElement.getAttribute('data-view')==='board'`, 8000, 120);
        continue;
      }
      // 1. the hint, bought through its own button
      const ph = await pressControl(b, 'button.lfk', '/تلميح/', { tries: 6 });
      await sl(900);
      const pc = await pressControl(b, '#md button.ok', '/تمام/', { topmost: true });
      const dh = JSON.parse(await J(DESC));
      ok(`${tag} the hint lifeline is bought by pressing it and confirming (${ph.pressed ? ph.inf.txt : JSON.stringify(ph.inf)})`, ph.pressed && pc.pressed && dh.hint === true);
      await sl(1600);
      const s1 = await settle(b, 4000);
      const m1 = JSON.parse(await J(MEASURE));
      if (m1.err) { ok(`${tag} the hint-only card can be measured (${JSON.stringify(m1)})`, false); break; }
      const c1 = +(m1.ansTop - m1.panelBottom).toFixed(1);
      // 1127: the same re-point as the both-lifelines assertion below, and for the same reason - on a short card the
      // panel above the answer row and the question's first line in view cannot both hold, and the question was chosen.
      const heldQ1 = m1.qFirst !== null && m1.qFirst >= m1.hdrBottom - 0.5;
      const reachable1 = m1.panelLast !== null && m1.panelLast - m1.ansTop <= (m1.max - m1.scroll) + 0.5;
      const ok1 = c1 >= 0 || (heldQ1 && !m1.sliver && reachable1);
      const shape1 = c1 >= 0 ? 'above the answer row' : (ok1 ? 'below the row but reachable, question held' : 'NOT reachable');
      ok(`${tag} hint only: the panel ends above the pinned answer row, or the question is held and the panel is reachable (panel ${m1.panelTop}-${m1.panelBottom}, answer row ${m1.ansTop}, clearance ${c1} px, question first line ${m1.qFirst} vs header ${m1.hdrBottom}, top-edge ${m1.sliver === null ? 'clean' : (m1.sliver * 100).toFixed(1) + '%'}, panel last line ${m1.panelLast}, room left ${m1.max - m1.scroll}, scroll ${m1.scroll} of ${m1.max}${s1.ok ? '' : ', still moving after ' + s1.waited + ' ms'}) -> ${shape1}`, ok1);
      // 2. the choices, bought through its own button (its label reads «اختيارات» with the ×2 in the corner)
      const pch = await pressControl(b, 'button.lfk', '/اختيارات/', { tries: 6 });
      await sl(900);
      const pc2 = await pressControl(b, '#md button.ok', '/تمام/', { topmost: true });
      const dch = JSON.parse(await J(DESC));
      ok(`${tag} the choices lifeline is bought by pressing it and confirming (${pch.pressed ? pch.inf.txt : JSON.stringify(pch.inf)})`, pch.pressed && pc2.pressed && dch.halved === true);
      await sl(1700);
      const s2 = await settle(b, 4000);
      const m2 = JSON.parse(await J(MEASURE));
      if (m2.err) { ok(`${tag} the both-lifelines card can be measured (${JSON.stringify(m2)})`, false); break; }
      const c2 = +(m2.ansTop - m2.panelBottom).toFixed(1);
      // 1127 RE-POINTS THIS ASSERTION, AND SAYS WHY. The panel above the answer row and the question's first line in
      // view cannot both hold on these cards: the 1052 fix takes the card to the end of its range to clear the row, and
      // 1127's rule pulls it back to keep the question visible, which puts the panel 18-38 px under the row. The
      // question was chosen, because a hint you cannot connect to a question you cannot see is not a hint, and a panel
      // whose last line is below the fold is still reachable by the scroll the player already uses. So the promise in
      // this state is: the panel clears the row, OR the question is held and the panel's last line is reachable within
      // the card's remaining range. It still reds on a card where neither holds, which is what the plant is for.
      const heldQ = m2.qFirst !== null && m2.qFirst >= m2.hdrBottom - 0.5;
      const reachable = m2.panelLast !== null && m2.panelLast - m2.ansTop <= (m2.max - m2.scroll) + 0.5;
      const cleared = c2 >= 0;
      const ok2 = cleared || (heldQ && !m2.sliver && reachable);
      const shape = cleared ? 'above the answer row' : (ok2 ? 'below the row but reachable, question held' : 'NOT reachable');
      ok(`${tag} BOTH LIFELINES: the panel ends above the pinned answer row, or the question is held and the panel is reachable (panel ${m2.panelTop}-${m2.panelBottom}, answer row ${m2.ansTop}, clearance ${c2} px, question first line ${m2.qFirst} vs header ${m2.hdrBottom}, top-edge ${m2.sliver === null ? 'clean' : (m2.sliver * 100).toFixed(1) + '%'}, panel last line ${m2.panelLast}, room left ${m2.max - m2.scroll}, scroll ${m2.scroll} of ${m2.max}, card ${m2.cardH}, cap ${m2.cap || 'none'}${s2.ok ? '' : ', still moving after ' + s2.waited + ' ms'}) -> ${shape}`, ok2);
      if (PLANT === 'unreach' && c2 >= 0) {
        // the plant only means something on a card where the trade exists: with the panel already above the answer row,
        // pushing the question out leaves the first clause true and the assertion is not being tested
        ok(`${tag} PLANT unreach: not applicable - the panel is ${c2} px above the answer row on this card, so there is no trade to plant`, true);
      } else if (PLANT === 'unreach') {
        // The plant is the state neither shape allows: the card pushed forward until the question's first line is out of
        // view while the panel is still under the answer row. That is what the re-pointed assertion exists to refuse - a
        // hint you cannot connect to a question you cannot see, with the panel still covered. (A longer hint does NOT
        // plant it: the card's range grows with its content, so the panel stays reachable, which is why the reachability
        // clause alone is weak and the question clause is what has to carry this assertion.)
        // the solver's own 280 ms re-check would pull the card straight back, so the plant parks it first - otherwise the
        // plant measures the product's answer instead of the state it is trying to create.
        await b.ev(`(() => { const q=document.querySelector('html[data-view="q"] .q.q2');
          window.fqSettleCard = function(){};
          const hdr=q.querySelector('.qtop').getBoundingClientRect().bottom;
          const ans=q.querySelector('.btns.ansrow').getBoundingClientRect().top;
          const hb=q.querySelector('.box.hintbox');
          const qt=q.querySelector('.text.qtext, .text');
          const qTop=()=>{const r=document.createRange();r.selectNodeContents(qt);for(const b of r.getClientRects()){if(b.height>6)return b.top;}return null;};
          const max=q.scrollHeight-q.clientHeight;
          // walk forward in 4 px steps until the question's first line is out of view; stop there, which is the state
          // the re-pointed assertion refuses whenever the panel is also still under the answer row
          for(let i=0;i<20;i++){ q.scrollTop=Math.min(max,q.scrollTop+4); const t=qTop(); if(t!==null && t<hdr-0.5) break; }
          return 1; })()`);
        await sl(300);
        const mp = JSON.parse(await J(MEASURE));
        const cp = +(mp.ansTop - mp.panelBottom).toFixed(1);
        const heldQp = mp.qFirst !== null && mp.qFirst >= mp.hdrBottom - 0.5;
        const reachp = mp.panelLast !== null && mp.panelLast - mp.ansTop <= (mp.max - mp.scroll) + 0.5;
        const okp = cp >= 0 || (heldQp && !mp.sliver && reachp);
        ok(`${tag} PLANT unreach: with the card pushed until the question is out of view the re-pointed assertion fails (panel ${mp.panelTop}-${mp.panelBottom}, answer row ${mp.ansTop}, clearance ${cp}, question first line ${mp.qFirst} vs header ${mp.hdrBottom}, room left ${mp.max - mp.scroll})`, okp === false);
      }
      measured.push(d0.id);
      if (m2.max > 0) scrolled.push(d0.id);
      // back to the board the way a host leaves a card
      const pa = await pressControl(b, '.btns.act button.ok', '/صح/', { topmost: true, tries: 8 });
      if (!pa.pressed) { ok(`${tag} the award button takes the press to leave the card`, false); break; }
      await waitFor(b, `document.documentElement.getAttribute('data-view')==='board'`, 8000, 120);
    }
    // a run that measured only cards that never needed a scroll has proved nothing about the scroll, which is where
    // this defect lives: on the 1050 build every one of these cards ended under the answer row
    ok(`the sample measured ${measured.length} card(s)${measured.length ? ' (' + measured.join(', ') + ')' : ''} and ${scrolled.length} of them needed the card's scroll (${scrolled.join(', ') || 'none'})`, measured.length > 0 && scrolled.length > 0);
  } finally {
    try { await b.close(); } catch (e) {}
    srv.close();
  }
  console.log(fails ? 'HINT PANEL ABOVE THE ANSWER ROW FAILED ' + fails : 'HINT PANEL ABOVE THE ANSWER ROW ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('t609 crashed: ' + ((e && e.message) || e)); process.exit(1); });
