// settle.js - wait for the state a test measures, instead of sleeping at it.
//
// WHY THIS EXISTS. Three gate runs on the same app code reddened three different pairs of tests - t564 and t549, then
// t615 and t571 - and every one of those tests passed on this box on the tree it failed on. The shape they share is a
// drive followed by a fixed sleep followed by a measurement: the gate's play job runs 100 tests in one harness for 44
// minutes on a shared runner, and a fixed sleep is exactly what a starved runner breaks. A measurement taken on a screen
// that has not settled is not evidence about the screen, and a sleep that expires is not evidence of a defect.
//
// THE CONTRACT, and it is deliberately narrow:
//   * the caller gives a predicate evaluated in the page. It returns the string '__NOTREADY__' while the thing being
//     measured does not exist yet, and otherwise a signature of the state - any string that changes when the screen is
//     still moving (scroll sizes, element counts, a computed font size).
//   * settle polls that predicate every `step` ms until the signature has been identical for `stable` consecutive
//     reads, then returns. That is the state the assertion is about, and the assertion then runs unchanged.
//   * if the signature never stabilises inside the bounded timeout, settle THROWS a NotReached error. The caller reports
//     it as a FAIL that says the state was not reached and nothing was measured. It never returns on timeout, so a
//     starved runner can never turn into a pass, and it never hands back a half-settled screen to be measured.
//   * the timeout comes from measurement: the settles it replaces were timed on this box and the bound is a multiple of
//     the slowest, with the margin written in the test that uses it. See t615 and t571 for the numbers.
//
// What this does not do: it does not change any assertion, any sample size, or any threshold. It replaces only the wait.

class NotReached extends Error {
  constructor(label, timeoutMs, last, ms) {
    super('NOT REACHED: ' + label + ' did not settle within ' + timeoutMs + ' ms, so nothing was measured (last read: ' + String(last).slice(0, 160) + ')');
    this.name = 'NotReached';
    this.label = label;
    this.timeoutMs = timeoutMs;
    this.last = last;
    this.ms = ms;
  }
}

async function settle(J, predicate, label, opts) {
  const o = opts || {};
  const timeout = o.timeout || 6000;
  const step = o.step || 120;
  const stable = o.stable || 2;
  const log = process.env.FQ_SETTLE_LOG === '1';
  const t0 = Date.now();
  let last = null;
  let same = 0;
  for (;;) {
    let v;
    try {
      v = await J(predicate);
    } catch (e) {
      v = 'ERR:' + (e && e.message);
    }
    if (v === '__NOTREADY__') {
      same = 0;
      last = v;
    } else if (v === last) {
      same++;
    } else {
      same = 1;
      last = v;
    }
    if (same >= stable) {
      const ms = Date.now() - t0;
      if (log) console.log('SETTLE ' + label + ' ' + ms + ' ms after ' + same + ' stable reads');
      return { ms, signature: last };
    }
    if (Date.now() - t0 > timeout) throw new NotReached(label, timeout, last, Date.now() - t0);
    await new Promise((r) => setTimeout(r, step));
  }
}

// a test body wrapped so a not-reached state is a FAIL with its own words, never a crash and never a pass
function guard(ok, run) {
  return run().catch((e) => {
    if (e && e.name === 'NotReached') {
      ok(e.message, false);
      return;
    }
    throw e;
  });
}

module.exports = { settle, guard, NotReached };
