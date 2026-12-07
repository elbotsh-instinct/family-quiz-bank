// t555 the mini-game content has no duplicate items. The auditor found twenty-five: nineteen words in مين أنا with
// and without «ال», one spelled two ways (الدلفين / دولفين), four repeated facts in صح أو غلط and one repeated
// question in سؤال السرعة. They were removed by hand; this is the check that keeps them out, because a content edit
// is exactly the kind of change nobody re-reads.
//
// The key collapses what the family would hear as the same item: the leading «ال», the hamza forms, ة against ه,
// ى against ي, the و spelling, vowel marks, and anything that is not a letter or a digit. Two entries with the same
// key are a duplicate.
//
// What it proves: no two entries in any content list collapse to the same key.
// What it does not prove: that two differently-worded entries mean the same thing. A rephrased duplicate still
// needs a reader.
//   node t555.js <anything> [content file]     the second argument is only for the bite proof
const fs = require('fs'), path = require('path');
const FILE = process.argv[3] || path.join(__dirname, '..', 'src', 'js', '13a-mini-content.js');
const code = fs.readFileSync(FILE, 'utf8');
const names = [...code.matchAll(/^const\s+([A-Za-z_$][\w$]*)\s*=\s*\[/gm)].map((m) => m[1]);
if (!names.length) { console.log('FAIL t555: no content lists found in ' + FILE); process.exit(1); }
const lists = new Function(code + ';return {' + names.join(',') + '};')();
const key = (s) => String(s)
  .replace(/[\u064B-\u0652]/g, '')
  .replace(/^ال/, '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي')
  .replace(/و/g, '')
  .replace(/[^\u0600-\u06FF0-9a-zA-Z]/g, '')
  .trim();
let fails = 0;
let checked = 0;
for (const n of names) {
  const a = lists[n];
  if (!Array.isArray(a)) continue;
  checked += a.length;
  const seen = new Map(); const dups = [];
  a.forEach((e, i) => {
    const k = key(Array.isArray(e) ? e[0] : e);
    if (seen.has(k)) dups.push([seen.get(k), i, Array.isArray(a[seen.get(k)]) ? a[seen.get(k)][0] : a[seen.get(k)], Array.isArray(e) ? e[0] : e]);
    else seen.set(k, i);
  });
  if (dups.length) {
    fails += dups.length;
    console.log('FAIL ' + n + ' has ' + dups.length + ' duplicate pair' + (dups.length > 1 ? 's' : ''));
    dups.slice(0, 8).forEach((d) => console.log('   [' + d[0] + '] ' + JSON.stringify(d[2]) + '   [' + d[1] + '] ' + JSON.stringify(d[3])));
  }
}
console.log((fails ? 'FAILED ' + fails : 'NO DUPLICATES') + ' (' + names.length + ' lists, ' + checked + ' items)');
process.exit(fails ? 1 : 0);
