// CRASH GUARD: A RUN THAT DIES MUST SAY SO IN ONE LINE.
//
// Why this exists. Three times on Dec 24 a harness threw before it ran an assertion - twice because a Node value was
// referenced inside a string evaluated in the page (t583's f(), t573's PLANT), once because the require landed after the
// call that used it (t598, t599, t606). Each time the run printed no verdict at all: no PASS, no FAIL, just a stack trace
// buried in the middle of a log, or worse, nothing on stdout at all. A group in check.sh that greps for a verdict then
// reports "the test died before printing its verdict", which is honest but tells the next reader nothing about where.
//
// So every test requires this first. It turns an uncaught exception or a rejected promise into one line that starts with
// CRASH and carries the stack, and exits 1. The distinction the harness needs is now in its own output: a red run either
// says FAIL <assertion> or CRASH <where>. Silence is no longer a possible outcome.
//
// Ordering: this is the first require in the file, before anything that can throw while it is being set up.
// 1113: A STATE THAT NEVER SETTLED IS A VERDICT, NOT A CRASH. settle.js throws NotReached when the state a test
// measures does not arrive inside its bound; that is an assertion about the screen (it did not settle), so it is
// reported as FAIL with its own sentence rather than as CRASH, and it still exits 1. Anything else stays a CRASH.
const notReached = (e) => e && e.name === 'NotReached';
process.on('uncaughtException', (e) => {
  if (notReached(e)) { console.log('FAIL ' + e.message); process.exit(1); }
  const stack = String((e && e.stack) || e).split('\n').slice(0, 6).join('\n    ');
  console.log('CRASH ' + (process.argv[1] || 'this test') + ' before it finished:\n    ' + stack);
  process.exit(1);
});
process.on('unhandledRejection', (e) => {
  if (notReached(e)) { console.log('FAIL ' + e.message); process.exit(1); }
  const stack = String((e && e.stack) || e).split('\n').slice(0, 6).join('\n    ');
  console.log('CRASH ' + (process.argv[1] || 'this test') + ' on a rejected promise:\n    ' + stack);
  process.exit(1);
});
