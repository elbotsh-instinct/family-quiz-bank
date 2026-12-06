// t554 the render seam: only the wrapper and the two screens that own a view may assign `render`.
//
// Why: the build concatenates src/js in filename order, and 00d-modes.js wraps `render` so every view goes through
// one place. 18b and 19 to 25 sort AFTER 18-flow, so a single `render =` in any of them would quietly replace the
// wrapper and the lifecycle would stop being one path, with nothing else failing. This asserts the set of files
// that assign `render` is exactly the two that own a view, and that the wrapper itself is still there and still
// sorts before them.
//
// What it proves: no file outside {15-home.js, 18-flow.js} assigns `render`, and 00d-modes.js still defines it.
// What it does not prove: that a view assigned in those two files goes through the wrapper at runtime. t530 and
// t543 exercise the real page.
//   node t554.js <anything> [src/js dir]      the second argument is only for the bite proof
const fs = require('fs'), path = require('path');
const DIR = process.argv[3] || path.join(__dirname, '..', 'src', 'js');
const OWNERS = ['15-home.js', '18-flow.js'];
const WRAPPER = '00d-modes.js';
let fails = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.js')).sort();
const assigns = [];
let wrapperDefines = false;
for (const f of files) {
  const lines = fs.readFileSync(path.join(DIR, f), 'utf8').split('\n');
  lines.forEach((l, i) => {
    if (/^\s*\/\//.test(l)) return;                       // a comment may talk about render
    if (f === WRAPPER && /const\s+render\s*=/.test(l)) wrapperDefines = true;
    // an assignment to render, not a comparison, not a call, not the wrapper's own declaration
    if (/^\s*render\s*=(?!=)/.test(l) || /[;{]\s*render\s*=(?!=)/.test(l)) assigns.push([f, i + 1, l.trim().slice(0, 80)]);
  });
}
const who = [...new Set(assigns.map((a) => a[0]))].sort();
const extra = who.filter((f) => !OWNERS.includes(f));
const missing = OWNERS.filter((f) => !who.includes(f));
ok('the wrapper still defines render (' + WRAPPER + ')', wrapperDefines);
ok('only the two view owners assign render, exactly (' + who.join(',') + ')', extra.length === 0 && missing.length === 0);
if (extra.length) console.log('   a file that must not assign render does: ' + extra.map((f) => assigns.filter((a) => a[0] === f).map((a) => f + ':' + a[1]).join(' ')).join(' '));
if (missing.length) console.log('   a view owner no longer assigns render: ' + missing.join(','));
const order = files.indexOf(WRAPPER) < files.indexOf('18-flow.js') && files.indexOf('18-flow.js') < files.indexOf('18b-mode-board.js');
ok('build order: the wrapper sorts before 18-flow, and 18b after it (' + [WRAPPER, '18-flow.js', '18b-mode-board.js'].join(' < ') + ')', order);
console.log(fails ? 'FAILED ' + fails : 'RENDER SEAM ALL PASSED');
process.exit(fails ? 1 : 0);
