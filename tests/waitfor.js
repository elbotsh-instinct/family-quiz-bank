// Wait for state that something else writes: a timer, the mode's tick, or another page task.
//   const waitFor=require('./waitfor.js');
//   await waitFor(J, 'HIST.length>=1', 'HIST.length===1&&HIST[0].f==="board"')
// It polls the ready expression, then sits still for a settle window so a second write would have landed,
// then returns the final expression. A single read right after an action is a race: on a slower machine the
// write comes after the read, so the test goes red in company and green alone, which makes it worthless.
module.exports = async function waitFor(J, ready, final, opts) {
  const o = Object.assign({tries: 40, step: 100, settle: 500}, opts || {});
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  let hit = false;
  for (let i = 0; i < o.tries; i++) {
    if (await J(ready)) { hit = true; break; }
    await sl(o.step);
  }
  if (o.settle) await sl(o.settle);
  const v = await J(final);
  return o.report ? {value: v, hit: hit, tries: o.tries} : v;
};
