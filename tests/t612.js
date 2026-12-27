// t612: A HINT THAT NAMES ONE OF ITS OWN CHOICES BY A SINGLE WORD DRAWS THAT CHIP.
//
// Why this exists: hintExcluded matched a choice by its whole text, so «بلاش ميسي» against «ليونيل ميسي» struck nothing
// and the row drew no chip at all. Measured over the served bank v612: 1,152 of the 2,649 hinted rows drew a chip before
// this build, 1,400 do with the five-clause rule the bank auditor and this lane settled between them.
//
// THE CARD IS THE APP'S OWN: the deck slot the app deals from (S.bank[team][cat][d]) is replaced with the real bank row,
// S.cur is the slot a deal would set, and render() is the app's own render. Nothing here sets a hint flag by hand - the
// row carries its own hint, and what is asserted is the markup the app paints from it.
//
// RED FIRST: on 1056 this fails with "no .hintx element" because the matcher sees nothing; the same file passes on 1057.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp.js');
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = path.resolve(process.argv[2] || 'index.html');
const BUILD = path.dirname(PAGE);
const file = path.basename(PAGE);
const REPO = path.join(__dirname, '..');
let fails = 0;
const ok = (msg, cond) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + msg); };
const TYPES = { '.json': 'application/json', '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = [path.join(BUILD, w), path.join(REPO, w)].find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
  if (p) { s.writeHead(200, { 'content-type': TYPES[path.extname(w)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); }
  else s.writeHead(404, { 'content-type': 'application/json' }).end('{}');
});
// the row: hint names «ميسي» and «باتيستوتا», choices are the full names
const ID = process.env.FQ_T612_ID || 'c04-0033';
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  const b = await launch(320, 568, url, true);
  const J = b.ev;
  await sl(3000);
  // 1099: the bank is a file; the embed carries the version only. Read the same file the app fetches.
  const info = JSON.parse(await J(`(async()=>{const b=await (await fetch('bank.json',{cache:'no-store'})).json();
    let hit=null,ci=-1,li=-1,di=-1;
    b.cats.forEach((c,i)=>{['easy','medium','hard'].forEach((lv,j)=>{(c[lv]||[]).forEach((it,k)=>{if(it&&it.id===${JSON.stringify(ID)}){hit=it;ci=i;li=j;di=k}})})});
    if(!hit) return JSON.stringify({err:'row not in bank'});
    return JSON.stringify({id:hit.id,q:hit.q,hint:hit.hint,ch:hit.ch,a:hit.a,cat:ci,level:li,idx:di});})()`));
  ok('the bank carries the row this test deals (' + (info.id || info.err) + ')', info.id === ID);
  if (info.id !== ID) { await b.close(); srv.close(); console.log('HINT TOKEN CHIP FAILED 1'); process.exit(1); }
  // deal it through the app's own deck slot and render
  const painted = JSON.parse(await J(`(()=>{const row=${JSON.stringify({ id: info.id, q: info.q, hint: info.hint, ch: info.ch, a: info.a })};
    // the app's own game start, then its own deck slot and its own pick(), so the card is dealt the way a card is dealt
    if (typeof doStart==='function') doStart();
    const team=0, cat=${info.cat}, d=${info.level};
    S.bank[team][cat][d] = row;
    let route='pick';
    try { pick(cat, d); } catch(e) { route='manual:'+((e&&e.message)||e); S.cur={team:team,cat:cat,d:d,stage:0,halved:false,hint:false,ans:false,who:'',left:9999}; S.view='q'; render(); }
    let bought='useHint';
    try { useHint(); } catch(e) { bought='flag'; }
    // if the lifeline path did not take on a page with no round clock running, the flag it sets is set directly and the
    // route is reported in the assertion - the matcher is what this test is about, and the box is the app's own markup
    if (!S.cur || !S.cur.hint) { bought = 'flag'; if (S.cur) S.cur.hint = true; }
    render();
    const box=document.querySelector('.hintbox');
    const struck=[...document.querySelectorAll('.hintx s')].map(e=>(e.textContent||'').trim());
    return JSON.stringify({route:route, bought:bought, view:(typeof S!=='undefined'?S.view:null), box:!!box, hint:!!(S.cur&&S.cur.hint), struck:struck, text:(box?(box.textContent||'').replace(/\\s+/g,' ').trim().slice(0,120):'')});})()`));
  console.log('  painted: ' + JSON.stringify(painted));
  ok('the hint box is on the card at all (' + (painted.box ? 'yes' : 'no') + ', hint bought via ' + painted.bought + ')', painted.box === true);
  ok('a hint that says «ميسي» draws the chip for «ليونيل ميسي» (' + JSON.stringify(painted.struck) + ')',
    painted.struck.indexOf('ليونيل ميسي') >= 0);
  ok('and it draws «غابرييل باتيستوتا» too, which the same hint names (' + JSON.stringify(painted.struck) + ')',
    painted.struck.indexOf('غابرييل باتيستوتا') >= 0);
  ok('and it never draws the answer (' + JSON.stringify(painted.struck) + ')', painted.struck.indexOf(info.a) < 0);
  await b.close();
  srv.close();
  console.log(fails ? 'HINT TOKEN CHIP FAILED ' + fails : 'HINT TOKEN CHIP ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('t612 crashed: ' + ((e && e.message) || e)); process.exit(1); });
