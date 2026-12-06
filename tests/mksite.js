// mksite.js - a copy of a cut, served over http, and the defects the update tests need.
//
// Why this exists: the update tests used to reach into /tmp/w for a python helper and for the previous
// release's files. Both are gone on any machine but the one they were written on, which is how the update
// tests stayed silent for three releases. Everything here comes from the tree's own dist: the cut is copied,
// its build and version numbers can be rewritten so one cut can play the part of the release before it, and a
// defect can be planted in the copy so a test can be shown to fail when the thing it guards is broken.
const fs = require('fs'), path = require('path'), http = require('http');
const FILES = ['index.html', 'sw.js', 'version.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'bank.json'];

const readBuild = (t) => { const m = /const APP_BUILD=(\d+)/.exec(t); return m ? +m[1] : 0; };
const readBankV = (t) => { const m = /BANKV='([^']+)'/.exec(t); return m ? m[1] : ''; };
const cacheName = (build, bankv) => 'fq-app-' + build + '-' + bankv;

// The patches. Each one is a real defect in the shipped code, planted in the copy that is served.
const SW_DEFECT = {
  // the worker takes whatever index.html it is handed, whole or not
  lenient: [(s) => s.replace("const good=t=>{const m=/const APP_BUILD=(\\d+)/.exec(t);return done(t)&&!!m&&+m[1]===BUILD};", 'const good=t=>true;')],
  // the worker fetches the new page once and gives up, so a CDN serving the old file wins
  'sw-no-retry': [(s) => s.replace('for(let i=0;i<3;i++){', 'for(let i=0;i<1;i++){')],
  // the worker never serves the saved page, so a closed server means a dead app
  'sw-nocache': [(s) => s.replace('let t=await textOf(await c.match(INDEX));', 'let t=null;')],
  // the worker keeps every old build's cache
  'sw-keepcaches': [(s) => s.replace("if(k!==C&&k!==P&&k.indexOf('fq-app-')===0)await caches.delete(k)", '')],
};
const PAGE_DEFECT = {
  // the page ignores the release's minimum version, so the "update now" banner never appears
  'no-banner': [(s) => s.replace('AU.must = +j.minVersion > APP_BUILD;', 'AU.must = false;')],
  // the page's own update path is dead: only the worker can move this device
  'pageupdate-dead': [(s) => s.replace('async function appApply()', 'async function appApplyDead()')],
};

function make(dir, src, o = {}) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const idxSrc = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
  const from = readBuild(idxSrc);
  const to = o.build || from;
  const ver = o.ver || null;
  for (const f of FILES) {
    const p = path.join(src, f);
    if (!fs.existsSync(p)) continue;
    let t = fs.readFileSync(p, 'utf8');
    const bump = o.only && o.only !== f ? false : true;   // o.only: move one file and leave the rest, so they disagree
    if (f === 'index.html' && bump) {
      if (to !== from) t = t.replace('const APP_BUILD=' + from, 'const APP_BUILD=' + to);
      if (ver) t = t.replace(/const VER='[^']+'/, "const VER='" + ver + "'");
      for (const fn of PAGE_DEFECT[o.defect] || []) t = fn(t);
      if (o.mode === 'empty') t = '';
      else if (o.mode === 'truncated') t = t.slice(0, Math.floor(t.length * 0.6));
      else if (o.mode === 'wrongbuild') t = t.replace('const APP_BUILD=' + to, 'const APP_BUILD=' + (to - 1));
    }
    if (f === 'sw.js') {
      if (to !== from) t = t.replace('const BUILD=' + from, 'const BUILD=' + to);
      for (const fn of SW_DEFECT[o.defect] || []) t = fn(t);
    }
    if (f === 'version.json' && (to !== from || ver || o.minVersion)) {
      const j = JSON.parse(t);
      if (to !== from) j.build = to;
      if (ver) j.version = ver;
      if (o.minVersion) j.minVersion = o.minVersion;
      t = JSON.stringify(j);
    }
    fs.writeFileSync(path.join(dir, f), t);
  }
  return { dir, build: to, ver, bankv: readBankV(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8')) };
}

// serve: the site over http, with a request log, and optional skew (the first n requests for index.html get
// the old copy, the way a CDN keeps serving the previous release after the files behind it changed).
function serve(dir, port, o = {}) {
  const log = [];
  let skew = o.skew || 0;
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    log.push(q.method + ' ' + u);
    let p = path.join(dir, u === '/' ? 'index.html' : u);
    if (u === '/index.html' && skew > 0) { skew--; p = path.join(dir, 'index-old.html'); }
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); }
    const t = p.endsWith('.js') ? 'text/javascript' : p.endsWith('.json') ? 'application/json' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    r.writeHead(200, { 'content-type': t, 'cache-control': 'max-age=0' });
    r.end(fs.readFileSync(p));
  });
  return new Promise((res) => srv.listen(port, () => res({
    dir, log, clear: () => (log.length = 0), setSkew: (n) => (skew = n), close: () => new Promise((c) => srv.close(c)),
    url: 'http://127.0.0.1:' + port + '/index.html',
  })));
}

// what the browser actually has: every cache name, and the build number of the index.html inside it
const cachesOf = (J) => J("(async()=>{const out={};for(const k of await caches.keys()){const c=await caches.open(k);const r=await c.match(location.origin+'/index.html');if(r){const t=await r.text();const m=/const APP_BUILD=(\\d+)/.exec(t);out[k]=m?+m[1]:0}else out[k]=null}return out})()");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// waitFor: poll until f() is truthy or the time runs out, and return the last thing it saw when it does not
async function waitFor(f, ms, step) {
  const until = Date.now() + ms;
  let last;
  while (Date.now() < until) { last = await f(); if (last) return last; await wait(step || 500); }
  return last;
}
module.exports = { make, serve, cachesOf, wait, waitFor, readBuild, readBankV, cacheName, FILES };
