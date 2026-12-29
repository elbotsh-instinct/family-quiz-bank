// t578: the home screen's cards at every size the game is measured at.
//
// What this proves: at each size in tests/sizes.js the home draws a tile grid, the first card in it is entirely inside
// the visible panel, the card is still a card (at least 44 px tall) and the new-game button is whole. A card sliced by
// the panel edge is what the family saw at 360x440 before 9.73: the grid began 402 px down in a panel that ended at 440.
//
// What it cannot prove: how it looks. It measures boxes, not pixels. A card of the right size can still be ugly, and the
// screenshots are what the eye checks; this test is what stops the numbers going backwards. It also says nothing about a
// size that is not in tests/sizes.js, which is the reason that list is shared.
//
// The sizes come from tests/sizes.js, not from a list of this test's own, so a size added there is guarded here too.
//   node t578.js <dist/index.html> [sizes-json]
process.env.KEEP_HOME = '1'; // this test measures the home itself, so the harness must not click through it
const { launch } = require('./cdp.js');
const { sizes } = require('./sizes.js');
const PAGE = process.argv[2] || 'dist/index.html';
const SIZES = sizes(process.argv);
let P = 0,
  F = 0;
const ok = (m) => {
  P++;
  console.log('PASS  ' + m);
};
const bad = (m) => {
  F++;
  console.log('FAIL  ' + m);
};
async function home(W, H) {
  const b = await launch(W, H, PAGE, W < 1000);
  // 1114: WAIT FOR THE HOME THE TEST IS ABOUT. The bank lands a moment after the page, and home is not the same before
  // and after: while a bank is on its way home carries a status line above the grid that the settled screen does not.
  // Measured on one tree, same build: 915x412 read 367..415 on one run (the row was still up, three pixels of card cut)
  // and 323..371 on the next. That is a race in the measurement, not a layout that changed, and a gate that reddens at
  // random is worse than no gate. This waits for a bank to be in play; the loading row's own fit is measured below.
  let settled = false;
  for (let i = 0; i < 40 && !settled; i++) {
    settled = (await b.ev(`(typeof BB!=='undefined'&&BB)?!!BB.snap:false`)) === true;
    if (!settled) await new Promise((r) => setTimeout(r, 150));
  }
  const j = JSON.parse(
    await b.ev(`JSON.stringify((()=>{
    const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height)}};
    const side=document.querySelector('.home .hside');
    const tile=document.querySelector('.home .hgrid .htile')||document.querySelector('.home .hgrid > *');
    const hero=document.querySelector('.home .hbig:not(.sec)');
    // 1114: THE ROW THAT IS ONLY THERE WHILE THE BANK IS ON ITS WAY. It is rendered into home the way the app renders it
    // in that window - bankStatusHTML(id, true), the line without its disabled refresh button - measured, and taken back
    // out. The real window is a second long and this is the only way to measure its cost on every size in the list.
    let load=null;
    const h=document.getElementById('home');
    const brand=h&&h.querySelector('.hbrand');
    if(brand){
      brand.insertAdjacentHTML('afterend', bankStatusHTML('fsynch', true));
      const row=document.getElementById('fsynch');
      const lb=row?row.getBoundingClientRect().bottom:0;
      const tb=tile?tile.getBoundingClientRect().bottom:0;
      const sb=side?side.getBoundingClientRect().bottom:0;
      load={row:R(row),tile:R(tile),fits:!!row&&!!tile&&!!side&&tb<=sb+1,over:Math.round(tb-sb)};
      if(row) row.remove();
    }
    return {side:R(side),tile:R(tile),hero:R(hero),load:load};
  })())`)
  );
  await b.close();
  return Object.assign(j, { settled: settled });
}
(async () => {
  for (const [W, H] of SIZES) {
    const sz = W + 'x' + H;
    const a = await home(W, H);
    if (!a.settled) {
      bad(sz + ': no bank was in play within 6 s, so the settled home was never measured');
      continue;
    }
    if (!a.side || !a.tile) {
      bad(sz + ': the home panel or the tile grid was not found');
      continue;
    }
    a.tile.b <= a.side.b + 1
      ? ok(`${sz}: the first card is whole inside the panel (card ${a.tile.t}..${a.tile.b}, panel ends ${a.side.b})`)
      : bad(`${sz}: the first card is cut by the panel edge (card ${a.tile.t}..${a.tile.b}, panel ends ${a.side.b}, ${a.tile.b - a.side.b} px below it)`);
    a.tile.h >= 44
      ? ok(`${sz}: the card is still a card at ${a.tile.h} px tall`)
      : bad(`${sz}: the card was squeezed to ${a.tile.h} px, which is not a tappable card`);
    a.hero && a.hero.b <= a.side.b + 1
      ? ok(`${sz}: the new-game button is whole inside the panel (${a.hero.t}..${a.hero.b})`)
      : bad(`${sz}: the new-game button is not fully visible (${JSON.stringify(a.hero)}, panel ends ${a.side.b})`);
    a.load && a.load.fits
      ? ok(`${sz}: the loading line fits above the grid too (row ${a.load.row.h} px, card ${a.load.tile.t}..${a.load.tile.b}, panel ends ${a.side.b})`)
      : bad(`${sz}: the loading line pushes the first card past the panel edge (${JSON.stringify(a.load)}, panel ends ${a.side.b})`);
  }
  console.log('---');
  if (F === 0) {
    console.log(`SHORT HOME PASSED (${P} assertions at ${SIZES.length} sizes)`);
    process.exit(0);
  }
  console.log(`SHORT HOME FAILED (${F} of ${P + F})`);
  process.exit(1);
})().catch((e) => {
  console.log('FAIL  the test crashed: ' + e.message);
  process.exit(1);
});
