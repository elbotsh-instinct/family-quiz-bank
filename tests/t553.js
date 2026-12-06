// A picture question must survive a reload (9.57). What this proves, at two real viewports:
//  1. a picture question draws a real picture, not the "unavailable" box,
//  2. reloading in the middle of that question brings the picture back, three times in a row, without any
//     extra redraw and without waiting for a second render,
//  3. no page error happens across the whole round, and picFitRetry exists (it was called but never written,
//     so every picture load threw a ReferenceError, one of them uncaught inside a setTimeout).
// The pictures are two real PNGs made with zlib and struct, so the test does not need pillow.
const {launch} = require('./cdp.js');
const SD = require('os').tmpdir() + '/fqshots';
const {execSync, spawn} = require('child_process');
const fs = require('fs');
const D = SD + '/pt553';
fs.rmSync(D, {recursive: true, force: true});
fs.mkdirSync(D + '/img/lm', {recursive: true});
fs.copyFileSync(process.argv[2], D + '/index.html');
const PY = `import zlib,struct,sys,json,os
D=sys.argv[1]
def png(p,w,h,rgb):
    raw=b''.join(b'\\x00'+bytes(rgb)*w for _ in range(h))
    def chunk(t,d):
        return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    open(p,'wb').write(b'\\x89PNG\\r\\n\\x1a\\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,6))+chunk(b'IEND',b''))
png(os.path.join(D,'img','lm','land.png'),1024,684,(90,140,190))
png(os.path.join(D,'img','lm','tall.png'),487,1024,(90,140,190))
json.dump({'lm/land':'lm/land.png','lm/tall':'lm/tall.png'},open(os.path.join(D,'img','index.json'),'w'))
`;
fs.writeFileSync(D + '/mkpic.py', PY);
try { execSync('python3 ' + D + '/mkpic.py ' + D, {stdio: 'pipe'}); }
catch (e) { console.log('FAIL t553 picture step: ' + (e.message || e)); process.exit(1); }

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const net = require('net');
const freePort = () => new Promise((r) => { const s = net.createServer(); s.on('error', () => r(0)); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => r(q)); }); });
let fails = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails++; };

(async () => {
  const W = +process.argv[3] || 915, H = +process.argv[4] || 412;
  let PORT = await freePort() || (8000 + Math.floor(Math.random() * 900));
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', D], {stdio: 'ignore'});
  const up = async () => { for (let i = 0; i < 50; i++) { try { const r = await fetch('http://127.0.0.1:' + PORT + '/index.html'); if (r.ok) return true; } catch (e) {} await sl(200); } return false; };
  if (!await up()) { console.log('FAIL t553 local server did not start on port ' + PORT); process.exit(1); }
  const b = await launch(W, H, 'http://127.0.0.1:' + PORT + '/index.html', true);
  const J = b.ev;
  await sl(2500);

  ok('picFitRetry exists (it was called from two places and never written)', await J("typeof picFitRetry==='function'"));
  ok('index loaded', await J("!!PIC.idx&&!!PIC.idx['lm/land']"));

  // start a game and open a picture question
  await J("window.__e='';window.onerror=function(m){window.__e+=m+';'};window.__skipCount=1;sample();start();0");
  await sl(300);
  await J("(()=>{const q=S.bank[S.turn][0][0];q.imgs=['lm/land'];q.ialt=['t'];S.view='board';pick(0,0);return 0})()");
  // wait for the picture to arrive instead of sleeping a fixed time
  let drew = false;
  for (let i = 0; i < 40; i++) {
    drew = await J("(()=>{const i=document.querySelector('.pics img.pic');return !!i&&/^blob:/.test(i.src)&&i.complete&&i.naturalWidth>0})()");
    if (drew) break;
    await sl(150);
  }
  ok('a picture question draws a real picture', drew);
  ok('no "unavailable" box on screen', await J("!document.querySelector('.nopic')"));
  ok('the picture on screen is the one the question asked for', await J("(()=>{const i=document.querySelector('.pics img.pic');return !!i&&i.dataset.pid==='lm/land'&&!!document.querySelector('.q')})()"));

  // reload in the middle of the question, three times
  for (let k = 1; k <= 3; k++) {
    await b.send('Page.reload');
    let back = false, why = '';
    for (let i = 0; i < 60; i++) {
      let r = '';
      // an evaluate can land while the page is navigating, so a failed one is retried, not fatal
      try {
        r = await J("(()=>{try{const im=document.querySelector('.pics img.pic');const np=document.querySelector('.nopic');return JSON.stringify({ok:!!im&&/^blob:/.test(im.src)&&im.complete&&im.naturalWidth>0,nopic:!!np,view:typeof S!=='undefined'?S.view:'-'})}catch(e){return JSON.stringify({ok:false,err:String(e)})}})()");
        const o = JSON.parse(r);
        if (o.ok) { back = true; break; }
      } catch (e) { r = 'evaluate during navigation'; }
      why = r;
      await sl(150);
    }
    ok('reload ' + k + ': the picture is back with no redraw', back);
    if (!back) console.log('   last state: ' + why);
    let noBox = false;
    try { noBox = await J("!document.querySelector('.nopic')"); } catch (e) { noBox = false; }
    ok('reload ' + k + ': no "unavailable" box left on the screen', noBox);
    // keep the question open for the next round
    // the handler does not survive a reload, so errors are read per round and the handler put back
    let errNow = '';
    try { errNow = await J("window.__e||''"); } catch (e) { errNow = ''; }
    ok('reload ' + k + ': no page error', errNow === '');
    if (errNow) console.log('   errors: ' + errNow);
    try { await J("window.__e='';window.onerror=function(m){window.__e+=m+';'};0"); } catch (e) { /* still navigating */ }
    try { await J("(()=>{if(typeof S!=='undefined'&&S.view!=='q'){S.view='board';pick(0,0)}return 0})()"); } catch (e) { /* still navigating */ }
    await sl(400);
  }

  ok('no page error across the whole round', (await J("window.__e||''")) === '');
  if ((await J("window.__e||''")) !== '') console.log('   errors: ' + await J("window.__e"));
  await b.shot(SD + '/t553_' + W + 'x' + H + '.png');
  b.close();
  srv.kill();
  console.log(fails ? 'PICTURE RELOAD FAILED ' + fails : 'PICTURE RELOAD ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL t553 crashed: ' + ((e && e.message) || e)); const st = String((e && e.stack) || '').split('\n').slice(0, 8).join('\n'); if (st) console.log(st); process.exit(1); });
