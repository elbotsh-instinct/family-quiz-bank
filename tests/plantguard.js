// AND A PLANT THAT APPLIES BUT CANNOT REDDEN IS THE SAME LIE IN A QUIETER FORM. 2026-12-29: t1113's oldsurface plant
// rewrote every mention of BB.stuck, including the assignments, so it erased the very flag the surfaces keyed on and the
// run printed ALL PASSED while proving nothing - the string had changed, so assertPlanted was satisfied. The rule that
// came out of it, and the one to apply to every plant here: A PLANT MUST BE SHOWN TO REDDEN BEFORE ITS GREEN MEANS
// ANYTHING. A plant that cannot redden is a finding about the plant, not a pass. Replace the reads, never the state the
// code keeps, and refuse to run when the number of reads you expected to find is not the number there.
// PLANT GUARD: A PLANT THAT DOES NOT APPLY MUST NOT REPORT AS A PASS.
//
// Why this exists. On Dec 24 a sweep of every plant in the harness found three that had stopped planting and were
// reporting ALL PASSED: t583's `answerrow` (its assertion was retired in 1067), t583's `reach` (it squeezed a hint panel
// that is no longer capped) and t585's `choicesoff` (it patched a corner branch no row with two options can reach). A
// dead plant is worse than no plant: the run prints a green line, so the coverage it claims is invisible as absence.
// The same evening a fourth kind turned up: two runs went green because the plant variable I passed was not the one the
// file reads (FQ_PLANT against FQ_T559_PLANT), so no plant was applied at all and nothing said so.
//
// Two failures, one cause: nothing checked that the plant had done anything. So every plant now proves it landed before
// a single assertion runs:
//
//   assertPlanted(original, patched, name)   for a plant that rewrites the page and serves the copy. If the patched
//                                            text hashes the same as the original, the run stops with PLANT DID NOT
//                                            APPLY - the plant found nothing to change.
//   assertApplied(pageResult, name, probe)   for a plant that changes the DOM or the CSS at run time, where the file is
//                                            unchanged by design. The caller passes the value of a probe it already
//                                            needs (a rect that must have moved, a computed style that must now read
//                                            the planted value), and a falsy probe stops the run the same way.
//   guardEnv(myVar, plant)                   at startup: if a plant variable is set and this file does not read it, the
//                                            run stops with PLANT REQUESTED BUT NOT READ. That is the wrong-variable
//                                            mistake, caught instead of lost.
//   passesByDesign(name)                     a plant that is DOCUMENTED to leave the assertions green - t584's
//                                            zeroaward is the one - declares itself, so the guard's expectation is
//                                            explicit rather than inferred from a green run.
//
// The guard is deliberately loud and fatal: a plant that cannot be shown to have landed is a broken test, and a broken
// test that exits 1 is a red gate, which is the whole point.
//
// THE WIRING SHAPE, written down so the order is mechanical rather than remembered - three of one evening's four faults
// were order-of-lines, not judgement, and each cost a run:
//   1. `require('./crashguard.js');` is the FIRST statement in the file, before anything that can throw while it is being
//      set up, so a run that dies prints CRASH with the stack instead of nothing at all.
//   2. `const PG = require('./plantguard.js');` comes next, BEFORE the plant code that calls it. A require written after
//      the call that uses it is a ReferenceError before a single assertion (t598, t599, t606).
//   3. `PG.guardEnv('<the variable this file reads>', PLANT);` sits immediately after PLANT is read from the environment,
//      so a plant requested under the wrong name is refused rather than silently skipped.
//   4. NOTHING FROM NODE MAY APPEAR INSIDE A STRING THAT RUNS IN THE PAGE. A probe that needs a Node value takes it as a
//      JSON literal or as an argument to the page's own function; a bare reference is a ReferenceError in the page
//      (t583's f(), t573's PLANT) and reads as a crash, not a measurement.
//   5. A plant documented to leave the assertions green declares itself in PASSES_BY_DESIGN below.
const crypto = require('crypto');
const h = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

function assertPlanted(original, patched, name) {
  if (h(original) === h(patched)) {
    console.log('FAIL PLANT DID NOT APPLY: ' + name + ' patched nothing - the planted page is byte-identical to the unplanted baseline (' + h(original) + ')');
    process.exit(1);
  }
  console.log('PLANT ' + name + ' applied: page ' + h(original) + ' -> ' + h(patched));
}

function assertApplied(ok, name, probe) {
  if (!ok) {
    console.log('FAIL PLANT DID NOT APPLY: ' + name + ' left the page as it was - the probe says ' + JSON.stringify(probe));
    process.exit(1);
  }
  console.log('PLANT ' + name + ' applied: probe ' + JSON.stringify(probe));
}

// every FQ_*PLANT variable that is set, minus the one this file reads
function guardEnv(myVar, plant) {
  const set = Object.keys(process.env).filter((k) => /PLANT$/.test(k) && k !== myVar && process.env[k]);
  if (!plant && set.length) {
    console.log('FAIL PLANT REQUESTED BUT NOT READ: ' + set.join(', ') + ' is set and this test reads ' + myVar + ' - the plant was never applied, and a pass here would be silence');
    process.exit(1);
  }
  if (set.length) console.log('note: plant variables set and ignored by this test: ' + set.join(', '));
}

// a plant whose documentation says the assertions stay GREEN on purpose (a control), named so the guard's expectation
// is written down rather than guessed
const PASSES_BY_DESIGN = { t584: ['zeroaward'] };
function passesByDesign(file, name) {
  return (PASSES_BY_DESIGN[file] || []).indexOf(name) >= 0;
}

module.exports = { assertPlanted, assertApplied, guardEnv, passesByDesign, h };
