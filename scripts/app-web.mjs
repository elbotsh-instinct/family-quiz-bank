// Assemble the web assets the Android app bundles.
//
// The app ships the released page exactly as the site serves it: the committed
// index.html at the repo root, its images, and its room art. Nothing is rebuilt
// here, so the app and the site are the same bytes, and a rebuild of src/ can
// never quietly ship a different page inside the app than the one players get.
//
// Two things are deliberately left out:
//   bank.json   the page embeds the bank it ships with; a second copy on disk is
//               how the app and the page end up on different bank versions.
//   sw.js       a service worker is the site's update path. Inside the app the
//               assets are already on the device, and the updater replaces them.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'app-web');

const page = join(ROOT, 'index.html');
if (!existsSync(page)) fail('index.html is missing at the repo root; run the release first');

const html = readFileSync(page, 'utf8');
const build = /const APP_BUILD=(\d+)/.exec(html);
const ver = /const VER='([^']+)'/.exec(html);
if (!build || !ver) fail('index.html does not carry APP_BUILD and VER; refusing to bundle a page I cannot identify');

const version = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8'));
if (String(version.build) !== build[1]) {
    fail(`index.html is build ${build[1]} but version.json says ${version.build}; the two must be released together`);
}
if (!html.includes('id="bbemb"')) fail('index.html has no embedded bank block (id="bbemb")');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const single = ['index.html', 'version.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const trees = ['img', 'room'];

for (const f of single) {
    if (!existsSync(join(ROOT, f))) fail(`${f} is missing`);
    cpSync(join(ROOT, f), join(OUT, f));
}
for (const d of trees) {
    if (!existsSync(join(ROOT, d))) fail(`${d}/ is missing`);
    cpSync(join(ROOT, d), join(OUT, d), { recursive: true });
}

const files = [];
(function walk(dir) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else files.push(p);
    }
})(OUT);

files.sort();
const lines = [
    `# app bundle for build ${build[1]} (${ver[1]}), assembled from the repo root by scripts/app-web.mjs`,
    '# sha256, bytes, path',
];
let total = 0;
for (const f of files) {
    const buf = readFileSync(f);
    total += buf.length;
    lines.push(`${createHash('sha256').update(buf).digest('hex')}  ${buf.length}  ${relative(OUT, f)}`);
}
writeFileSync(join(OUT, 'ASSET-MANIFEST.txt'), lines.join('\n') + '\n');

console.log(`app-web: build ${build[1]} (${ver[1]}), ${files.length} files, ${(total / 1048576).toFixed(2)} MB`);

function fail(msg) {
    console.error('app-web: ' + msg);
    process.exit(1);
}
