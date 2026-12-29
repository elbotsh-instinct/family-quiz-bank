// walkprobe: is the retry card the player is shown actually reachable, or only present?
// Serves the given tree with a foreign (previous-version) bank on the same origin, walks the flow the way t1113 does,
// and measures at each size: is #home still there and visible, is the card topmost at its own centre, and what does
// elementFromPoint return. Screenshot per size for the eye.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const { launch } = require('/tmp/fqv627/tests/cdp.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const page = process.argv[2];
const SIZES = (process.argv[3] ? JSON.parse(process.argv[3]) : [[390, 844], [1280, 800]]);
const OUT = process.env.FQ_OUT || '/downloads';
const dir = (() => { let d = path.dirname(path.resolve(page)); for (let i = 0; i < 4; i++) { if (fs.existsSync(path.join(d, 'bank.json')) && fs.existsSync(path.join(d, 'version.json'))) return d; d = path.dirname(d); } return path.dirname(path.resolve(page)); })();
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const bankVer = s => { const m = /"version"\s*:\s*"(v\d+)"/.exec(s); return m ? m[1] : null; };
const older = v => 'v' + Math.max(1, (+String(v).replace(/[^0-9]/g, '') || 2) - 1);

(async () => {
  const pageHTML = read('index.html'), swJS = read('sw.js'), bankJSON = read('bank.json'), versionJSON = read('version.json');
  const NEW = bankVer(bankJSON), OLD = older(NEW);
  const bDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fq-walk-'));
  let server = null, BASE = null, servedHTML = null;
  const writeTree = () => {
    fs.writeFileSync(path.join(bDir, 'index.html'), servedHTML);
    fs.writeFileSync(path.join(bDir, 'sw.js'), swJS);
    fs.writeFileSync(path.join(bDir, 'bank.json'), bankJSON.replace(/"version"\s*:\s*"v\d+"/, '"version": "' + OLD + '"'));
    fs.writeFileSync(path.join(bDir, 'version.json'), versionJSON);
    for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']) { const p = path.join(dir, f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(bDir, f)); }
    if (fs.existsSync(path.join(dir, 'img'))) fs.cpSync(path.join(dir, 'img'), path.join(bDir, 'img'), { recursive: true });
  };
  const rawPage = pageHTML;
  const server0 = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const f = path.join(bDir, p === '/' ? '/index.html' : p);
    fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end('no'); return; }
      const t = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.png') ? 'image/png' : 'application/json';
      res.writeHead(200, { 'Content-Type': t, 'Cache-Control': 'no-cache' }); res.end(b); });
  });
  const port = await new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  await new Promise(r => server0.listen(port, '127.0.0.1', r));
  server = server0;
  BASE = 'http://127.0.0.1:' + port;
  // raw locked: the page's own refresh is pointed at this server, so the ONLY bank it can reach is the stale one
  servedHTML = rawPage.replace(/const BANK_URL\s*=\s*\n?\s*'[^']+'/, "const BANK_URL = '" + BASE + "/bank.json'");
  if (servedHTML === rawPage) { console.log('FAIL BANK_URL not found'); process.exit(1); }
  writeTree();
  const URL0 = BASE + '/index.html';
  console.log('tree: ' + bDir + '  page declares ' + NEW + ', bank served ' + OLD);

  for (const [W, H] of SIZES) {
    const b = await launch(W, H, URL0, W < 700);
    const ev = b.ev;
    // let the worker install and take control, then reload so the page is under it
    for (let i = 0; i < 40; i++) { const c = await ev(`(async()=>!!navigator.serviceWorker.controller)()`); if (c) break; await sleep(400); }
    await b.send('Page.navigate', { url: URL0 });
    await sleep(2500);
    const before = JSON.parse(await ev(`(function(){return JSON.stringify({home:!!document.getElementById('home'),homeVisible:(function(){const h=document.getElementById('home');if(!h)return null;const s=getComputedStyle(h);const r=h.getBoundingClientRect();return {display:s.display,visibility:s.visibility,opacity:s.opacity,rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],z:s.zIndex}})(),view:(typeof S!=='undefined'&&S)?S.view:null})})()`));
    const homeRow = await ev(`(function(){const r=document.getElementById('fqbankfail');if(!r)return 'none';const x=r.querySelector('[data-fq-retry]');let top=null;if(x){const q=x.getBoundingClientRect();const el=document.elementFromPoint(Math.round(q.left+q.width/2),Math.round(q.top+q.height/2));top=el?!!el.closest('[data-fq-retry]'):false}const q2=x?x.getBoundingClientRect():null;const el2=q2?document.elementFromPoint(Math.round(q2.left+q2.width/2),Math.round(q2.top+q2.height/2)):null;return JSON.stringify({text:String(r.textContent).trim().slice(0,60),top:top,at:el2?{tag:el2.tagName,cls:String(el2.className||'').slice(0,40),z:getComputedStyle(el2).zIndex}:null,rect:q2?[Math.round(q2.left),Math.round(q2.top),Math.round(q2.width),Math.round(q2.height)]:null})})()`);
    try { await b.shot(path.join(OUT, 'walkhome-' + W + 'x' + H + '.png')); } catch (e) {}
    const t1 = await ev(`(function(){const b=[...document.querySelectorAll('#home button')].find(x=>/لعبة جديدة/.test(x.textContent||''));if(!b)return 'missing';b.click();return 'clicked'})()`);
    const toastTxt = await ev(`(function(){const t=document.querySelector('.fx');return t?String(t.textContent).trim():'none'})()`);
    await sleep(800);
    const t2 = await ev(`(function(){const c=document.querySelector('.fcards .fcard');if(!c)return 'missing';c.click();return 'clicked'})()`);
    await sleep(1000);
    const after = JSON.parse(await ev(`(function(){
      const card=document.querySelector('[data-fq-retry]');
      const home=document.getElementById('home');
      const hv=(function(){if(!home)return null;const s=getComputedStyle(home);const r=home.getBoundingClientRect();return {display:s.display,visibility:s.visibility,opacity:s.opacity,rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],z:s.zIndex}})();
      let c=null, top=null, cv=null;
      if(card){const r=card.getBoundingClientRect();c={rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],visible:card.checkVisibility?card.checkVisibility():null};
        const x=Math.round(r.left+r.width/2), y=Math.round(r.top+r.height/2);
        const el=document.elementFromPoint(x,y);
        top=el?{tag:el.tagName,cls:String(el.className||'').slice(0,60),inCard:!!el.closest('[data-fq-retry]')}:null;
        cv=(typeof card.checkVisibility==='function')?card.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}):null;
        c.at=[x,y];
      }
      const nxt=document.querySelector('.fbar .fpri');
      const hl=document.querySelector('.hlast');
      return JSON.stringify({home:!!home,homeVisible:hv,step:(typeof W!=='undefined'&&W)?W.step:null,source:(typeof W!=='undefined'&&W)?W.source:null,view:(typeof S!=='undefined'&&S)?S.view:null,
        snap:(typeof BB!=='undefined'&&BB&&BB.snap)?BB.snap.version:null,fail:(typeof BB!=='undefined'&&BB)?!!BB.fail:null,
        card:c,cardVisible:cv,topmost:top,nextDisabled:nxt?!!nxt.disabled:null,
        hlast:(function(){if(!hl)return null;const r=hl.getBoundingClientRect();const s=getComputedStyle(hl);return {rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],display:s.display,z:s.zIndex,cls:String(hl.className).slice(0,40)}})()})
    })()`));
    console.log('=== ' + W + 'x' + H + ' ===');
    console.log('  before taps: ' + JSON.stringify(before));
    console.log('  home row before the tap: ' + JSON.stringify(homeRow));
    console.log('  toast on the tap: ' + JSON.stringify(toastTxt));
    console.log('  taps: ' + t1 + ', ' + t2);
    console.log('  card text: ' + JSON.stringify(await ev(`(function(){const c=document.querySelector('.fcard1');return c?String(c.textContent).trim().slice(0,200):'none'})()`)));
    console.log('  after: ' + JSON.stringify(after, null, 1).replace(/\n/g, '\n  '));
    try { const shot = await b.shot(path.join(OUT, 'walk-' + W + 'x' + H + '.png')); console.log('  shot: ' + shot); } catch (e) { console.log('  shot failed: ' + e.message); }
    await b.close();
  }
  server.close();
  try { fs.rmSync(bDir, { recursive: true, force: true }); } catch (e) {}
})();
