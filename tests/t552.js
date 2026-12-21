// The strings layer, area by area. Three things are proved, and each one fails on a real defect:
//  1. every key a file uses exists in the table, and every key in the table is used (no dead keys),
//  2. the file carries no Arabic literal outside the allowlist below, so the wording lives in one place,
//  3. the page renders the table's text, so the wiring is real and not just a key that exists.
// A key has to be readable by whoever rewrites the instructions, so keys are named for where the text
// appears and what it does. That is checked loosely here: a key must be lowercase words joined by dots.
const fs = require('fs'), path = require('path');
const {launch} = require('./cdp.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src', 'js');

// Data that is not an instruction and stays where it is. Every entry needs a reason, and this list shrinks
// as areas move. Adding a line here without a reason is how a strings layer rots.
const ALLOW = {
  // 15-home.js is done: its words live in the table, and the photo credits and release notes moved to
  // 15a-home-content.js as content. Nothing needs an allowance here any more.
  '15-home.js': [],
};

let fails = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };

// the table, loaded the way the page loads it
const w = {window: {}, diag: () => {}};
const code = fs.readFileSync(path.join(SRC, '00e-strings.js'), 'utf8');
new Function('window', 'diag', code)(w.window, w.diag);
const T = w.window.FQ && w.window.FQ.strings;
ok('the table loads and has keys', !!T && Object.keys(T).length > 40);

const keys = Object.keys(T || {});
const bad = keys.filter((k) => !/^[a-z0-9]+(\.[a-z0-9_]+)+$/.test(k));
ok('every key is lowercase words joined by dots, no shorthand (' + keys.length + ' keys)', bad.length === 0);
if (bad.length) console.log('   bad keys: ' + bad.join(', '));

// 1. keys used vs keys defined
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.js'));
// 9.96: a key is used when a file reaches for it, and a file reaches for the table in more than one way. Millionaire
// calls it through a local alias (T, an alias of STR, in 18c-millionaire.js), builds some keys at run time
// (T(`ml.host.${phase}.${i}`)), and passes others as data ({id:'girl', label:'ml.cast.girl'}, resolved through T when
// the card is drawn). The old scan matched only STR('...') and called 42 live keys dead - the ml.cast.* names, the
// ml.host.* lines and the picker/cheque wording - which is a property of the scan, not of the table. What counts now:
//   - STR('k') and T('k')
//   - a table key quoted anywhere in src/js outside the table itself (the data case)
//   - a template head T(`ml.host.${...}`) covers every key that starts with that head
const used = {};
const quote = (k, f) => (used[k] = used[k] || []).push(f);
const dyn = [];
for (const f of files) {
  const s = fs.readFileSync(path.join(SRC, f), 'utf8');
  for (const m of s.matchAll(/(?:STR|T)\(\s*'([^']+)'/g)) quote(m[1], f);
  for (const m of s.matchAll(/(?:STR|T)\(\s*`([^`$]*)\$\{/g)) dyn.push(m[1]);
  if (f !== '00e-strings.js')
    for (const m of s.matchAll(/'([a-z0-9][a-z0-9_.]*)'/g)) if (m[1] in (T || {})) quote(m[1], f);
}
for (const k of keys) if (!used[k] && dyn.some((p) => k.startsWith(p))) quote(k, 'built at run time');
const missing = Object.keys(used).filter((k) => !(k in (T || {})));
ok('every key a file uses exists in the table', missing.length === 0);
if (missing.length) console.log('   missing: ' + missing.join(', '));
const dead = keys.filter((k) => !used[k]);
ok('no key in the table is unused', dead.length === 0);
if (dead.length) console.log('   dead: ' + dead.join(', '));

// 1b. how many Arabic literals each area still carries. The number is a ceiling that only goes down, so an area
// that is half migrated cannot quietly grow back while the rest waits.
const BUDGET = JSON.parse(fs.readFileSync(path.join(__dirname, 'strings-budget.json'), 'utf8'));
const BUD = BUDGET.files;
// Content is not wording, and the only way it stays out of the count is by being named with a reason a person can
// read. An excluded file with no reason is a hole, so it fails here.
const EXC = BUDGET._excluded || {};
const excBad = Object.entries(EXC).filter(([f, why]) => !f.endsWith('.js') || String(why || '').trim().length < 20);
ok('every excluded content file is named with a reason (' + Object.keys(EXC).length + ' excluded)', excBad.length === 0);
if (excBad.length) console.log('   no reason: ' + excBad.map(([f]) => f).join(', '));
// Nothing may carry Arabic without being either a counted file or an excluded one. This is what stops a new file
// from quietly bringing wording in beside the strings table.
const ARABIC = /[\u0600-\u06FF]/;
const unaccounted = files.filter(
  (f) => f !== '00e-strings.js' && !(f in BUD) && !(f in EXC) && ARABIC.test(fs.readFileSync(path.join(SRC, f), 'utf8')),
);
ok('every file that carries Arabic is either counted or excluded with a reason', unaccounted.length === 0);
if (unaccounted.length) console.log('   unaccounted: ' + unaccounted.join(', '));

// The one allowed case per file: Arabic that is logic or punctuation, not wording a person reads. Every entry
// needs a reason. An allowlisted line is not counted and not reported as bare Arabic.
const OKLINE = {
  '10-topbar-teams-split.js': [/\.split\(\/\[/],   // the separator regex a pasted team list is split on
};
// Comments are stripped before anything is counted, and stripped by scanning rather than by dropping whole lines.
// Dropping lines is wrong in both directions: a line of code with a trailing Arabic comment would be skipped whole
// and its real literal missed, and a quoted Arabic string inside a comment would be counted as if it shipped. Both
// halves below then judge the same text - the code - which is the rule the second half always stated.
// Newlines are preserved so a reported line number still points at the file.
// 2026-12-21 (1036): THE SCAN HAS TO KNOW A REGEX FROM A DIVISION. t552's reason is that wording lives in the strings
// table, so Arabic typed into 19-board-and-turns.js must fail. 1027 needed a character class of two Arabic letters,
// wrote it as the two letters inside a class, and satisfied the letter of the rule while dodging its reason; escaping
// it to \u form satisfied the letter too. The rule was the wrong shape: a regex is code, not wording, and a scan that
// cannot tell the two apart pushes the next author to escape code until it looks like not-code.
// So comments AND regex literals are blanked; strings and template literals are kept, because that is where wording
// would hide. Telling a regex from a division cannot be done with a regex - a slash is a literal or an operator
// depending on the token before it - so this is a scanner over the whole file: the state, the previous significant
// character, and the identifier that ends there. A template's ${...} is code again, which is why the state is a stack:
// the first version of this scanner treated a nested template as the outer one's end and read the rest of the line as
// code, and it reported five Arabic comment lines that were inside block comments.
// Blanking preserves the character count and every newline, so a reported line number still points at the file.
const REGEX_AFTER_CHAR = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'case', 'do', 'else', 'yield', 'await']);
function stripComments(src) {
  const out = [];
  const put = (c) => out.push(c);
  const blank = (c) => out.push(c === '\n' ? '\n' : ' ');
  const n = src.length;
  let i = 0;
  let prev = '';  // the last significant character of code
  let prev2 = ''; // the one before it, so ++ and -- are not read as "a regex may start here"
  let word = '';  // the identifier that ends at prev, when prev is a word character
  // frames: 'code' is JavaScript; 'tpl' is inside a template literal. A template that opens ${ pushes a code frame,
  // and the brace that closes it pops back into the template.
  const stack = [{ type: 'code', braces: 0 }];
  const top = () => stack[stack.length - 1];
  while (i < n) {
    const f = top();
    const c = src[i];
    const d = src[i + 1];
    if (f.type === 'tpl') {
      put(c); i++;
      if (c === '\\') { if (i < n) { put(src[i]); i++; } continue; }
      if (c === '`') { stack.pop(); prev2 = prev; prev = '`'; word = ''; continue; }
      if (c === '$' && d === '{') { put(d); i++; stack.push({ type: 'code', braces: 0, fromTpl: true }); prev = '{'; prev2 = '$'; word = ''; }
      continue;
    }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') blank(src[i++]); continue; }
    if (c === '/' && d === '*') {
      blank(src[i++]); blank(src[i++]);
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) blank(src[i++]);
      if (i < n) { blank(src[i++]); blank(src[i++]); }
      continue;
    }
    if (c === "'" || c === '"') {
      const q = c;
      put(src[i++]);
      while (i < n) {
        const e = src[i];
        put(e); i++;
        if (e === '\\') { if (i < n) { put(src[i]); i++; } continue; }
        if (e === q || e === '\n') break;
      }
      prev2 = prev; prev = q; word = '';
      continue;
    }
    if (c === '`') { put(c); i++; stack.push({ type: 'tpl' }); prev2 = prev; prev = '`'; word = ''; continue; }
    const afterWord = /[\w$]/.test(prev) && REGEX_AFTER_WORD.has(word);
    const afterOp = REGEX_AFTER_CHAR.has(prev) && !((prev === '+' && prev2 === '+') || (prev === '-' && prev2 === '-'));
    if (c === '/' && (prev === '' || afterWord || afterOp)) {
      blank(src[i++]);
      let inClass = false;
      while (i < n) {
        const e = src[i];
        if (e === '\n') { blank(src[i++]); break; }
        blank(src[i++]);
        if (e === '\\') { if (i < n) blank(src[i++]); continue; }
        if (e === '[') { inClass = true; continue; }
        if (e === ']') { inClass = false; continue; }
        if (e === '/' && !inClass) break;
      }
      prev2 = prev; prev = '/'; word = '';
      continue;
    }
    if (c === '{') f.braces++;
    if (c === '}') {
      if (f.fromTpl && f.braces === 0) { stack.pop(); put(c); i++; prev2 = prev; prev = '}'; word = ''; continue; }
      f.braces--;
    }
    put(c);
    if (!/\s/.test(c)) {
      const isWord = /[\w$]/.test(c);
      word = isWord ? (/[\w$]/.test(prev) ? word : '') + c : '';
      prev2 = prev;
      prev = c;
    }
    i++;
  }
  return out.join('');
}

for (const [f, ceiling] of Object.entries(BUD)) {
  const raw = fs.readFileSync(path.join(SRC, f), 'utf8');
  const okRe = OKLINE[f] || [];
  const body = stripComments(raw).split('\n').filter((l) => !okRe.some((re) => re.test(l))).join('\n');
  const lits = (body.match(/'[^'\n]*[\u0600-\u06FF][^'\n]*'/g) || []).length +
               (body.match(/"[^"\n]*[\u0600-\u06FF][^"\n]*"/g) || []).length;
  ok(f + ' is inside its Arabic literal ceiling (' + lits + ' of ' + ceiling + ')', lits <= ceiling);
  // A migrated file (ceiling zero) must carry no Arabic at all outside a comment. Counting only quoted literals
  // misses bare Arabic typed into a template literal, which is how a label gets put back by hand.
  if (ceiling === 0) {
    const bare = stripComments(raw).split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => ARABIC.test(l) && !okRe.some((re) => re.test(l)));
    ok(f + ' carries no Arabic outside a comment (' + bare.length + ' lines)', bare.length === 0);
    bare.slice(0, 5).forEach(([n, l]) => console.log('   ' + n + ': ' + l.trim().slice(0, 90)));
  }
}

// 2. no Arabic literal left in the migrated file, outside the allowlist
const home = fs.readFileSync(path.join(SRC, '15-home.js'), 'utf8');
const lines = home.split('\n');
const leftover = [];
lines.forEach((l, i) => {
  if (!/[\u0600-\u06FF]/.test(l)) return;
  if (/^\s*\/\//.test(l)) return;                        // a comment may explain in Arabic
  if (/STR\('[^']+'\)/.test(l) && !/['"][^'"]*[\u0600-\u06FF]/.test(l.replace(/STR\('[^']+'\)/g, ''))) return;
  const allowed = (ALLOW['15-home.js'] || []).some(([, re]) => re.test(l));
  if (!allowed) leftover.push((i + 1) + ': ' + l.trim().slice(0, 90));
});
ok('15-home.js carries no Arabic literal outside the allowlist', leftover.length === 0);
if (leftover.length) leftover.slice(0, 8).forEach((l) => console.log('   ' + l));

// 3. the page renders the table's text
(async () => {
  const b = await launch(820, 1180, process.argv[2], true);
  const J = b.ev;
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  await sl(1500);
  await J("openHome();0"); await sl(400);
  const main = await J("document.getElementById('home')?document.getElementById('home').innerText:''");
  const wanted = ['home.tagline', 'home.menu.how_to_play', 'home.menu.settings', 'home.menu.about_game', 'home.button.new_game'];
  const missingMain = wanted.filter((k) => !main.includes(T[k]));
  ok('the home screen shows the table text (checked ' + wanted.length + ' keys)', missingMain.length === 0);
  if (missingMain.length) console.log('   not on screen: ' + missingMain.join(', '));

  await J("hShow('how');0"); await sl(300);
  const how = await J("document.querySelector('.hpage')?document.querySelector('.hpage').innerText:''");
  const howKeys = keys.filter((k) => k.startsWith('home.how.'));
  const missingHow = howKeys.filter((k) => !how.includes(T[k]));
  ok('the how-to-play page shows every instruction key (' + howKeys.length + ' keys)', missingHow.length === 0);
  if (missingHow.length) console.log('   not on screen: ' + missingHow.join(', '));

  await J("hShow('about');0"); await sl(300);
  const about = await J("document.querySelector('.hpage')?document.querySelector('.hpage').innerText:''");
  const vline = T['home.about.version_line'].replace('{version}', await J('VER'));
  ok('the about page fills the version into the version line', about.includes(vline));
  if (!about.includes(vline)) console.log('   wanted: ' + vline);

  b.close();
  console.log(fails ? 'STRINGS FAILED ' + fails : 'STRINGS ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
