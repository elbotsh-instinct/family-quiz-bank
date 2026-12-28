// t621: THE PICTURE SIZE TABLE MUST MATCH THE FILES IT DESCRIBES.
// 1108 gives every picture box its aspect ratio before the image loads, from a static table of id -> [width, height].
// That table is a second copy of a fact that already lives in the files, so it can drift: replace one image with a
// different aspect ratio and the reservation silently becomes a guess that gets corrected - the exact settle the table
// exists to remove. So this reads the real bytes of every image and fails when the table disagrees with any of them.
// It reads the FILES, not the table, on both sides of the comparison where it can: the table is parsed out of the source,
// the sizes are measured from dist/img, and nothing here trusts a size the table asserts about itself.
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..', 'src', 'js', '00b-pic-sizes.js');
const IMG = path.resolve(__dirname, '..', 'dist', 'img');
let fails = 0;
const ok = (m, c) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('PASS ' + m); };

function svgSize(buf) {
  const t = buf.toString('utf8', 0, Math.min(buf.length, 8192));
  const vb = /viewBox\s*=\s*["']([^"']+)["']/.exec(t);
  if (vb) {
    const p = vb[1].trim().split(/[ ,]+/).map(Number);
    if (p.length === 4 && p[2] > 0 && p[3] > 0) return [Math.round(p[2]), Math.round(p[3])];
  }
  const w = /\bwidth\s*=\s*["']([\d.]+)/.exec(t);
  const h = /\bheight\s*=\s*["']([\d.]+)/.exec(t);
  if (w && h) return [Math.round(+w[1]), Math.round(+h[1])];
  return null;
}
function jpgSize(b) {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    }
    const len = b.readUInt16BE(i + 2);
    if (!len) return null;
    i += 2 + len;
  }
  return null;
}
function webpSize(b) {
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  return null;
}
function pngSize(b) { return [b.readUInt32BE(16), b.readUInt32BE(20)]; }

function sizeOf(file) {
  const b = fs.readFileSync(file);
  const ext = path.extname(file).toLowerCase();
  if (ext === '.svg') return svgSize(b);
  if (ext === '.jpg' || ext === '.jpeg') return jpgSize(b);
  if (ext === '.webp') return webpSize(b);
  if (ext === '.png') return pngSize(b);
  return null;
}

const src = fs.readFileSync(SRC, 'utf8');
const m = /\{[\s\S]*\}/.exec(src);
ok('the size table parses out of ' + path.relative(process.cwd(), SRC), !!m);
const table = m ? JSON.parse(m[0]) : {};
const index = JSON.parse(fs.readFileSync(path.join(IMG, 'index.json'), 'utf8'));
ok('the table covers every id in img/index.json (' + Object.keys(index).length + ')',
  Object.keys(index).every((id) => table[id]));
ok('the table invents no id that is not in img/index.json',
  Object.keys(table).every((id) => index[id]));

let bad = [];
for (const id of Object.keys(index)) {
  const real = sizeOf(path.join(IMG, index[id]));
  const claimed = table[id];
  if (!real) { bad.push([id, 'unmeasurable', claimed]); continue; }
  if (!claimed || claimed[0] !== real[0] || claimed[1] !== real[1]) bad.push([id, real.join('x'), (claimed || []).join('x')]);
}
ok('every picture in the bank measures the size the table claims (' + Object.keys(index).length + ' files, ' +
   bad.length + ' disagreeing)', bad.length === 0);
for (const b of bad.slice(0, 8)) console.log('   ' + b[0] + ': file says ' + b[1] + ', table says ' + b[2]);

console.log(fails ? 'PICTURE SIZES FAILED ' + fails : 'PICTURE SIZES ALL PASSED');
process.exit(fails ? 1 : 0);
