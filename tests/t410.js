// t410 the worker's own decision about the page it is handed: a good page is saved, an empty or half-written one
// is refused, and a whole page from another build is taken on the third try (the shipped rule: a stale page beats
// a dead app). This replaces the browser-driven version, which passed alone and failed inside the gate because the
// browser only looks at sw.js when the page navigates, so the test's reload rhythm decided the outcome. A test that
// can fail for a reason nobody can reproduce is worse than no test.
//
// What this proves: the decisions inside dist/sw.js, on the exact bytes it is given, run in a stub worker
// environment (self, caches, fetch) with no browser and no timing.
// What it does not prove: that a real browser installs, activates and serves it. That is t535 (the update path
// from the previous release), t536 (offline after one load) and t537 (caches named, old cache deleted), which use
// a real browser and a real service worker.
// FQ_DEFECT=lenient plants a worker that accepts any page, which must make the refusal steps fail.
const fs = require('fs'), path = require('path');
const SRC = process.argv[2].endsWith('index.html') ? path.dirname(process.argv[2]) : process.argv[2];
const DEF = process.env.FQ_DEFECT || '';
let fails = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };

// the stub environment: only what sw.js touches
function worker(swCode) {
  const store = new Map();
  const open = (n) => {
    if (!store.has(n)) store.set(n, new Map());
    const m = store.get(n);
    return { match: async (u) => { const r = m.get(String(u)); return r ? r.clone() : undefined; }, put: async (u, r) => { m.set(String(u), r); } };
  };
  const caches = { open: async (n) => open(n), keys: async () => [...store.keys()], delete: async (n) => store.delete(n) };
  const handlers = {};
  const self = { registration: { scope: 'http://t/' }, addEventListener: (t, f) => (handlers[t] = f), skipWaiting: async () => {}, clients: { claim: async () => {}, matchAll: async () => [] } };
  const env = { served: null, calls: 0, counts: {} };
  const fetchStub = async (u) => {
    env.calls++;
    const k = String(u).split('?')[0].replace('http://t/', '');
    env.counts[k] = (env.counts[k] || 0) + 1;
    const s = env.served;
    const body = typeof s === 'function' ? s(env.calls, String(u)) : s;
    if (body === null) return new Response('', { status: 404 });
    return new Response(body, { status: 200 });
  };
  new Function('self', 'caches', 'fetch', 'Response', 'location', 'clients', 'navigator', swCode)(
    self, caches, fetchStub, Response, { origin: 'http://t' }, self.clients, { onLine: true });
  return { env, store, handlers, cacheText: async (name, u) => { const m = store.get(name); const r = m && m.get(u); return r ? r.text() : null; } };
}
const runInstall = async (w) => {
  const ev = { waitUntil: (p) => (ev.p = p) };
  try { w.handlers.install(ev); await ev.p; return 'ok'; } catch (e) { return 'threw: ' + ((e && e.message) || e); }
};
const runActivate = async (w) => {
  const ev = { waitUntil: (p) => (ev.p = p) };
  try { w.handlers.activate(ev); await ev.p; return 'ok'; } catch (e) { return 'threw: ' + ((e && e.message) || e); }
};

const src = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const BUILD = +/const APP_BUILD=(\d+)/.exec(src)[1];
let sw = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8');
if (DEF === 'lenient') sw = sw.replace("const good=t=>{const m=/const APP_BUILD=(\\d+)/.exec(t);return done(t)&&!!m&&+m[1]===BUILD};", 'const good=t=>true;');
const BANKV = /BANKV='([^']+)'/.exec(sw)[1];
const C = 'fq-app-' + BUILD + '-' + BANKV, PREV = 'fq-prev', INDEX = 'http://t/index.html';
const goodPage = (b) => src.replace('const APP_BUILD=' + BUILD, 'const APP_BUILD=' + b);
const whole = (t) => t.length > 200000 && t.lastIndexOf('</html>') > t.length - 40;
ok('the page in this cut is a whole page (' + src.length + ' bytes, ends with </html>)', whole(src));

(async () => {
  // 1. a good page is saved, and the bank goes with it
  let w = worker(sw);
  w.env.served = (n, u) => (u.indexOf('bank.json') >= 0 ? JSON.stringify({ version: 'v1', cats: [{ q: [] }] }) : src);
  const r1 = await runInstall(w);
  ok('a good page installs and is saved in ' + C, r1 === 'ok' && (await w.cacheText(C, INDEX)) === src);

  // 2. an empty page and a half-written page are refused, and nothing replaces the saved copy
  for (const [mode, body] of [['empty', ''], ['truncated', src.slice(0, Math.floor(src.length * 0.6))]]) {
    const w2 = worker(sw);
    w2.store.set(C, new Map([[INDEX, new Response(src, { headers: { 'Content-Type': 'text/html' } })]]));
    w2.env.served = body;
    const r = await runInstall(w2);
    const kept = await w2.cacheText(C, INDEX);
    ok('a ' + mode + ' page is refused and the good copy stays (' + r + ')', r !== 'ok' && kept === src);
  }

  // 3. a whole page from another build: the worker tries three times, then takes it (the shipped rule)
  const w3 = worker(sw);
  w3.env.served = goodPage(BUILD + 1);
  const r3 = await runInstall(w3);
  ok('a whole page from another build is taken on the third try, by design (' + r3 + ', index.html asked ' + w3.env.counts['index.html'] + ' times)',
    r3 === 'ok' && w3.env.counts['index.html'] === 3 && (await w3.cacheText(C, INDEX)) === goodPage(BUILD + 1));

  // 4. and a stale file that is whole only on the third try is taken too, after two refusals
  const w4 = worker(sw);
  w4.env.served = (n) => (n < 3 ? '' : src);
  const r4 = await runInstall(w4);
  ok('two empty answers then a good one: the retry saves the good page (index.html asked ' + w4.env.counts['index.html'] + ' times)', r4 === 'ok' && (await w4.cacheText(C, INDEX)) === src);

  // 5. activate keeps this build's cache and fq-prev and deletes every other build's cache
  const w5 = worker(sw);
  w5.env.served = src;
  await runInstall(w5);
  w5.store.set('fq-app-' + (BUILD - 1) + '-' + BANKV, new Map([[INDEX, new Response('old')]]));
  w5.store.set('fq-app-' + (BUILD - 2) + '-' + BANKV, new Map([[INDEX, new Response('older')]]));
  w5.store.set('fq-img', new Map([['http://t/img/a.jpg', new Response('x')]]));
  const r5 = await runActivate(w5);
  const names = [...w5.store.keys()].sort().join(',');
  ok('activate keeps this build and fq-prev and deletes the older builds (' + names + ')',
    r5 === 'ok' && w5.store.has(C) && !w5.store.has('fq-app-' + (BUILD - 1) + '-' + BANKV) && !w5.store.has('fq-app-' + (BUILD - 2) + '-' + BANKV) && w5.store.has('fq-img'));

  console.log(fails ? 'FAILED ' + fails : 'WORKER DECISIONS ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t410 crashed: ' + ((e && e.message) || e)); process.exit(1); });
