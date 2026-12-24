// t605: no multi-line stem in the bank has lines whose ink touches, and the median row has room.
//
// Main's criterion, 21 Dec 2026, after correcting his own first number: NO multi-line stem may have a negative rendered
// ink gap at 320x568 or 360x640; the median rendered gap is at least +0.10 em; the rows carrying ﷺ are at least +0.05
// em. Measured on the card's own font and column, over the whole bank rather than a sample, and reported as a
// distribution.
//
// The rule the page now follows: the stem's line box is 1.6 bank-wide, and a stem carrying Arabic combining marks, the
// superscript alef or ﷺ gets a `tld` class and 1.8, chosen from the row's own characters at render time. Before that
// (line box 1.3, 26 px) 2,763 of 4,563 multi-line stems at 320 were under the old +2.4 px figure and eight were
// negative, the worst -9.8 px; the ﷺ rows sat at -4 to -5.
//
// What it proves: every multi-line stem in the served bank renders with positive ink between its lines at both widths,
// and the distribution and the worst row are printed so the number can be argued with.
// What it cannot prove: a host's own question, which is not in the bank yet - the class it gets is the same rule, and
// that is the reason the rule is a character test rather than an exception list.
//
//   node t605.js <index.html>
//   FQ_PLANT=oldleading   forces the stem back to a 1.3 line box in the page, which is the leading before the fix, and
//                         the negative-gap assertion fails.
//
// Main's criterion (21 Dec 2026): for every multi-line stem, at 320x568 and 360x640, the ink gap between consecutive
// lines is at least +0.12 em - about 2.4 px at 20 px - including the rows carrying ﷺ, whose glyph descends below the
// line. Reported as a distribution over the whole bank, not as one number.
//
// How it is measured, and why this way: the card's own element is the only thing that knows the font, the size for the
// row's length class (tl1 above 90 characters, tl2 above 140) and the column width, so each stem is laid out inside the
// real card's container with the same classes and the same content width, and the line boxes come from the browser's
// own layout (Range.getClientRects on the text node gives one rect per line). Ink, not line boxes: for each line the
// baseline is the line box's top plus the half-leading plus the font's ascent, and the ink runs from that baseline up by
// the line text's actualBoundingBoxAscent and down by its actualBoundingBoxDescent, both from canvas measureText in the
// same font. Two lines' ink gap is then inkTop(next) - inkBottom(this), which is negative when the lines overlap.
//
//   node tests/stemgap.js <index.html> [--all]      distribution at 320x568 and 360x640
//   node tests/stemgap.js <index.html> --one <id>   one row, printed line by line
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const http = require('http');
const fs = require('fs');
const path = require('path');
const {launch} = require('./cdp.js');
const PLANT = process.env.FQ_PLANT || '';
const PG = require('./plantguard.js');
PG.guardEnv('FQ_PLANT', PLANT);
let fails = 0;
const ok = (n, c, extra) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' :: ' + extra : ''));
  if (!c) fails++;
};
const sl = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGE = path.resolve(process.argv[2] || 'dist/index.html');
const dir = path.dirname(PAGE);
const file = path.basename(PAGE);
const ONE = process.argv.includes('--one') ? process.argv[process.argv.indexOf('--one') + 1] : null;

// The bank to measure: the page's own directory first (a publish tree serves dist/bank.json), then the tree's, because
// build.py embeds the bank in the page and does not copy bank.json into dist - a test that assumed it did would crash
// in the gate while passing on a tree that happened to hold a stale copy.
const bankPath = (() => {
  let d = dir;
  for (let i = 0; i < 4; i++) {
    const p = path.join(d, 'bank.json');
    if (fs.existsSync(p)) return p;
    d = path.dirname(d);
  }
  return null;
})();
if (!bankPath) {
  console.log('FAIL t605: no bank.json next to the page or in the tree above it, so there is nothing to measure');
  process.exit(1);
}
const bank = JSON.parse(fs.readFileSync(bankPath, 'utf8'));
const rows = [];
for (const c of bank.cats) {
  for (const k of ['easy', 'medium', 'hard']) {
    for (const r of c[k] || []) {
      const q = String(r.q || '');
      if (q.trim()) rows.push({id: r.id || '', cat: c.name, q});
    }
  }
}
console.log('bank rows with a stem: ' + rows.length + ' (' + rows.filter((r) => r.q.includes('ﷺ')).length + ' carry ﷺ)');

// The real measuring function, built in the page once and called per row.
const INSTALL = `(()=>{
  const real=document.querySelector('.q .text.qtext');
  if(!real) return 0;
  const cs=getComputedStyle(real);
  const host=real.parentNode;
  const cv=document.createElement('canvas');
  const ctx=cv.getContext('2d');
  window.__gap=(text)=>{
    const d=document.createElement('div');
    d.className='text qtext'+(text.length>140?' tl2':text.length>90?' tl1':'')+(/[\u064B-\u065F\u0670\u06D6-\u06ED\uFDFA]/.test(text)?' tld':'');
    d.textContent=text;
    d.style.position='absolute';
    d.style.visibility='hidden';
    d.style.left='-99999px';
    d.style.top='0';
    d.style.width=real.getBoundingClientRect().width+'px';
    d.style.height='auto';
    host.appendChild(d);
    const f=getComputedStyle(d);
    ctx.font=f.fontStyle+' '+f.fontWeight+' '+f.fontSize+'/'+f.lineHeight+' '+f.fontFamily;
    const fm=ctx.measureText('H');
    const Af=fm.fontBoundingBoxAscent, Df=fm.fontBoundingBoxDescent;
    const tn=d.firstChild;
    const rr=document.createRange();
    // Line grouping by the vertical position of each character's own rect. Bisection was tried first and silently
    // mis-assigned characters on the rows with heavy vocalisation, which produced a fake -35.8 px gap on 860 rows that
    // did not move when the line box grew - the signature of measuring the whole string as one line. A character scan
    // cannot get that wrong, and it is the only place the instrument touches the layout.
    const groups=[];
    let curTop=null;
    for(let i=0;i<text.length;i++){
      rr.setStart(tn,i);rr.setEnd(tn,i+1);
      const b=rr.getBoundingClientRect();
      if(b.width===0&&b.height===0)continue;
      if(curTop===null||Math.abs(b.top-curTop)>2){groups.push({top:b.top,h:b.height,txt:''});curTop=b.top}
      groups[groups.length-1].txt+=text[i];
    }
    const out={fs:parseFloat(f.fontSize),lh:parseFloat(f.lineHeight),w:parseFloat(f.width),lines:groups.length,ink:[],gaps:[]};
    if(groups.length>1){
      for(const g of groups){
        const m=ctx.measureText(g.txt);
        const base=g.top+(g.h-(Af+Df))/2+Af;
        out.ink.push({top:base-(m.actualBoundingBoxAscent||0),bot:base+(m.actualBoundingBoxDescent||0)});
      }
      for(let i=1;i<out.ink.length;i++)out.gaps.push(+(out.ink[i].top-out.ink[i-1].bot).toFixed(2));
    }
    d.remove();
    return out;
  };
  return 1;
})()`;

const srv = http.createServer((q, s) => {
  const w = path.basename(decodeURIComponent(q.url.split('?')[0])) || file;
  const p = w === 'bank.json' ? bankPath : path.join(dir, w);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    const ct = /\.json$/.test(w) ? 'application/json' : /\.js$/.test(w) ? 'text/javascript' : 'text/html';
    s.writeHead(200, {'content-type': ct + '; charset=utf-8'});
    fs.createReadStream(p).pipe(s);
  } else s.writeHead(404).end('no');
});

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + file;
  for (const [W, H] of [[320, 568], [360, 640]]) {
    const b = await launch(W, H, url, false);
    const J = b.ev;
    await sl(1400);
    await J("window.__skipCount=1;window.__beat=1;S.names=['أ','ب'];sample();start();0");
    await sl(2200);
    await J("S.turn=0;S.view='board';S.cur=null;pick(0,0);tStop();render();0");
    await sl(600);
    const inst = await J(INSTALL);
    if (!inst) { console.log('FAIL the card did not render at ' + W + 'x' + H); await b.close(); srv.close(); process.exit(1); }
    if (PLANT === 'oldleading') {
      // the leading before this commit: a 1.3 line box on the stem, which is what the bank was measured at on 1038
      // 10.3 (1068): the plant must be shown to reach the element the measurement actually reads. __gap measures a
      // stem-shaped div it makes and hangs on the real stem's parent, not the card's own stem, so the probe reads a
      // div built the same way - same class list, same parent - and compares its line box before and after the plant.
      // A plant whose selector misses that element would otherwise leave every assertion green and prove nothing.
      const lead = JSON.parse(await J(`(()=>{const real=document.querySelector('.q .text.qtext');if(!real)return JSON.stringify({found:false});
        const host=real.parentNode;const d=document.createElement('div');d.className='text qtext tld';d.textContent='اختبار';host.appendChild(d);
        const before=getComputedStyle(d).lineHeight;
        const st=document.createElement('style');st.id='fqplant-oldleading';st.textContent="html.fq-lay[data-view='q'] .q.q2 .text.qtext{line-height:1.3 !important}";document.head.appendChild(st);
        const after=getComputedStyle(d).lineHeight;d.remove();
        return JSON.stringify({found:true,host:(host.className||host.tagName),before:before,after:after})})()`));
      await sl(300);
      PG.assertApplied(lead.found === true && parseFloat(lead.after) < parseFloat(lead.before), 'oldleading', lead);
    }
    const batch = [];
    for (const r of rows) batch.push([r.id, r.q]);
    // Chunked: one evaluate over the whole bank took longer than the cdp timeout on the second launch, and a batch
    // that big is a measurement hazard rather than a speed win.
    const list = [];
    for (let i = 0; i < batch.length; i += 400) {
      const part = batch.slice(i, i + 400);
      const res = await J(
        "(()=>{const rows=" + JSON.stringify(part) + ";const out=[];for(const [id,q] of rows){const m=window.__gap(q);if(m&&m.lines>1)out.push({id:id,lines:m.lines,fs:m.fs,lh:m.lh,gaps:m.gaps,q:q.slice(0,40)})}return JSON.stringify(out)})()",
      );
      list.push(...JSON.parse(res));
    }
    const em = list.length ? list[0].fs * 0.12 : 2.4;
    const worst = {};
    let minGap = Infinity, minId = null, below = 0;
    const hist = {};
    for (const it of list) {
      const g = Math.min(...it.gaps);
      if (g < minGap) { minGap = g; minId = it.id + ' lines=' + it.lines; }
      if (g < em) below++;
      const k = Math.floor(g / 2) * 2;
      hist[k] = (hist[k] || 0) + 1;
    }
    const lines = {};
    for (const it of list) lines[it.lines] = (lines[it.lines] || 0) + 1;
    console.log('--- ' + W + 'x' + H + ' ---');
    console.log('multi-line stems: ' + list.length + ', font ' + (list[0] ? list[0].fs + 'px line ' + list[0].lh + 'px' : '?') + ', criterion ' + em.toFixed(2) + 'px');
    console.log('by line count: ' + JSON.stringify(lines));
    console.log('worst gap ' + minGap.toFixed(2) + 'px at ' + minId);
    console.log('rows below the criterion: ' + below + ' of ' + list.length);
    const all = list.map((x) => Math.min(...x.gaps)).sort((a, b) => a - b);
    const med = all.length ? all[Math.floor(all.length / 2)] : 0;
    const below0 = all.filter((g) => g < 0).length;
    const sRows = list.filter((x) => x.q.includes('\uFDFA')).map((x) => Math.min(...x.gaps));
    const sMin = sRows.length ? Math.min(...sRows) : null;
    console.log('median gap ' + med.toFixed(2) + 'px (' + (med / (list[0] ? list[0].fs : 20)).toFixed(2) + ' em)');
    const neg = list.filter((x) => Math.min(...x.gaps) < 0).map((x) => [x.id, Math.min(...x.gaps), x.lines, x.q]);
    console.log('negative rows: ' + neg.length + ' ' + JSON.stringify(neg));
    console.log('distribution (gap bucket -> rows): ' + JSON.stringify(Object.keys(hist).map(Number).sort((a, b) => a - b).map((k) => k + '..' + (k + 1) + ':' + hist[k]).join(' ')));
    if (ONE) {
      const ids = ONE.split(',');
      for (const id of ids) {
        const one = list.find((x) => x.id === id);
        console.log('one ' + id + ': ' + JSON.stringify(one));
      }
      const withS = list.filter((x) => x.q.includes('\uFDFA'));
      if (withS.length) console.log('carrying \uFDFA: ' + withS.length + ' multi-line, worst ' + JSON.stringify(withS.map((x) => [x.id, Math.min(...x.gaps)]).sort((a, b) => a[1] - b[1]).slice(0, 5)));
    }
    const fs0 = list.length ? list[0].fs : 20;
    ok('no multi-line stem has a negative ink gap (' + below0 + ' of ' + list.length + ', worst ' + minGap.toFixed(2) + ' px at ' + minId + ')', below0 === 0);
    ok('the median rendered gap is at least 0.10 em (' + (med / fs0).toFixed(2) + ' em)', med / fs0 >= 0.1);
    ok('every stem carrying the sallallah mark is at least 0.05 em (' + (sMin === null ? 'none multi-line' : sMin.toFixed(2) + ' px') + ')', sMin === null || sMin >= 0.05 * fs0);
    await b.close();
  }
  srv.close();
  console.log((PLANT ? 'PLANT ' + PLANT + ': ' : '') + (fails ? 'STEM LEADING FAILED ' + fails : 'STEM LEADING ALL PASSED'));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL stemgap crashed: ' + ((e && e.message) || e)); try { srv.close(); } catch (e2) {} process.exit(1); });
