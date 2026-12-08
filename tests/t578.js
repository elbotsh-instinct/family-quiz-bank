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
  const j = JSON.parse(
    await b.ev(`JSON.stringify((()=>{
    const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height)}};
    const side=document.querySelector('.home .hside');
    const tile=document.querySelector('.home .hgrid .htile')||document.querySelector('.home .hgrid > *');
    return {side:R(side),tile:R(tile),hero:R(document.querySelector('.home .hbig:not(.sec)'))};
  })())`)
  );
  await b.close();
  return j;
}
(async () => {
  for (const [W, H] of SIZES) {
    const sz = W + 'x' + H;
    const a = await home(W, H);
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
