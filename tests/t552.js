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
  '15-home.js': [
    ['photo credits and their licences', /Marcin Konsek|CC BY-SA|wikimedia|twemoji|لا روسا/],
    ['whats-new entries, written as release history', /'[^']*[\u0600-\u06FF][^']*',\s*$/m],
    ['the last-game card words, not yet moved', /'(فاز|تعادل|انتهت بالتعادل|ضد|لعبة)'/],
    ['a regex that strips the team prefix', /\/\^فريق/],
    ['the photo credit row label, a credit line not an instruction', /صورة \$\{i \+ 1\}/],
    ['the best-player stat label on the last-game card, moves with the next home chunk', /أكتر لاعب نقط/],
    ['whats-new entries, release history', /\['[0-9.]+', '/],
  ],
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
const used = {};
for (const f of files) {
  const s = fs.readFileSync(path.join(SRC, f), 'utf8');
  for (const m of s.matchAll(/STR\('([^']+)'/g)) (used[m[1]] = used[m[1]] || []).push(f);
}
const missing = Object.keys(used).filter((k) => !(k in (T || {})));
ok('every key a file uses exists in the table', missing.length === 0);
if (missing.length) console.log('   missing: ' + missing.join(', '));
const dead = keys.filter((k) => !used[k]);
ok('no key in the table is unused', dead.length === 0);
if (dead.length) console.log('   dead: ' + dead.join(', '));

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
