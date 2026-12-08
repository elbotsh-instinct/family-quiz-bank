// t581: the close button of the details sheet and the «final» line. The ✕ is a 36 px circle floated to the inline end
// of a scrolling panel, and the line under it names the winning team's players. When that line is long enough to fill
// its first row, its start runs under the circle: the player reads a name with a button on top of it, and the button
// itself looks like it is sitting inside the sentence. The rule this test states, at 320x568, 360x640 and 412x915: the
// ✕ and the «final» line do not intersect at all, the ✕ stays whole inside the panel, and the line keeps its text.
//
// The state is reached through the app's own route: the board is emptied by marking every cell used and calling
// resume(), which is what a reload does, then the details sheet is opened with detToggle(true), the handler the button
// calls. The player names are this test's own text, pinned before any geometry is read.
//
// What this proves: the box geometry of the open sheet at the three sizes in a headless browser.
// What it cannot prove: how a real phone lays the Arabic names out, or any size not in the list.
//
//   node t581.js <dist/index.html>
const fs = require('fs');
const crypto = require('crypto');
const {launch: launch0} = require('./cdp.js');
const launch = async (...a) => {
  for (let i = 0; i < 4; i++) {
    try {
      return await launch0(...a);
    } catch (e) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return launch0(...a);
};
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = process.argv[2];
const MD5 = crypto.createHash('md5').update(fs.readFileSync(PAGE)).digest('hex');
console.log('page ' + MD5);
let fails = 0;
const ok = (n, c) => {
  console.log((c ? 'PASS ' : 'FAIL ') + n);
  if (!c) fails++;
};
const SIZES = [[320, 568], [360, 640], [412, 915]];
const N1 = 'أحمد عبد الرحمن السيد محمود عبد الله';
const N2 = 'مصطفى كامل إبراهيم';
(async () => {
  if (process.env.FQ_PAGE_MD5 && process.env.FQ_PAGE_MD5 !== MD5) {
    ok('the page under test is the page the run declared (' + MD5 + ' vs ' + process.env.FQ_PAGE_MD5 + ')', false);
  }
  const b = await launch(412, 915, PAGE, true);
  if (process.env.FQ_DEFECT === 'nofloat') {
    // the plant: the button taken out of the float, so the first line of the «final» line starts under it. With the
    // plant in place every C check must fail, which is what makes the green run mean something.
    // it is put back over the first line of the «final» line, which is the defect this test exists for
    await b.ev("(()=>{const s=document.createElement('style');s.textContent='.over.res .detclose{float:none !important;position:absolute !important;top:14px !important;left:64px !important}';document.head.appendChild(s);return 1})()");
  }
  const J = b.ev;
  await sl(1600);
  await J("window.__skipCount=1;S.names=['فريق النور','فريق البحر'];S.pl=[['" + N1 + "','" + N2 + "'],['لاعب 3','لاعب 4']];S.cfg=normCfg({cats:[0,1,2,3,4,5,6],rows:3});bbApply();S.view='setup';start();0");
  await sl(300);
  await J("S.used.forEach(t=>t.forEach(c=>{for(let d=0;d<c.length;d++)c[d]=1}));S.log=[{t:0,p:'" + N1 + "',c:0,d:0,ok:true,pts:3,x:null,s:4},{t:1,p:'لاعب 4',c:1,d:1,ok:true,pts:2,x:null,s:7}];resume();0");
  await sl(300);
  ok('the app reached its end screen (view ' + (await J('S.view')) + ')', (await J('S.view')) === 'over');
  for (const [w, h] of SIZES) {
    await b.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: false});
    await sl(300);
    await J("dispatchEvent(new Event('resize'));0");
    await sl(300);
    // the end screen is rebuilt on a resize, so it is drawn again here before the sheet is opened: the same three
    // lines t565 uses, and the same reason
    await J('S.score=[7,5];S.tiebreak=null;render();0');
    await sl(500);
    await J('detToggle(true);0');
    await sl(400);
    const r = JSON.parse(await J(`(()=>{const o=document.querySelector('.over.res');if(!o)return JSON.stringify({missing:1});
      const d=o.querySelector('.detbody');
      const c=o.querySelector('.detclose');const f=o.querySelector('.final');
      const R=e=>e?e.getBoundingClientRect():null;const cr=R(c),fr=R(f);
      const tr=()=>{try{const g=document.createRange();g.selectNodeContents(f);return g.getBoundingClientRect()}catch(e){return null}};
      const tb=tr();
      const inter=(a,b)=>!a||!b?0:Math.round(Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)));
      const dr=R(d);
      return JSON.stringify({area:inter(cr,tb),areaBox:inter(cr,fr),
        btn:cr?[Math.round(cr.width),Math.round(cr.height)]:null,
        inside:!!(cr&&dr)&&(cr.top>=dr.top-1&&cr.bottom<=dr.bottom+1&&cr.left>=dr.left-1&&cr.right<=dr.right+1),
        txt:(f&&f.textContent||'').trim().slice(0,30), lines:fr?Math.round(fr.height):0})})()`));
    const k = w + 'x' + h;
    if (r.missing) { ok(`C ${k}: the details sheet exists to measure`, false); continue; }
    // the rule is the DRAWN TEXT, not the block box: the «final» line is a block that spans the panel, so its box
    // always contains the floated button while the float shortens the first line and the names start beside it. The
    // box number is printed and is not asserted; HARNESS-HOLES.md H5 records why, with the measurements.
    ok(`C ${k}: the close button and the «final» line do not touch (intersection ${r.area} px² on the drawn text; the line's block box overlaps it by ${r.areaBox} px², which is the float's space and not a glyph)`, r.area === 0);
    ok(`B ${k}: the close button is whole and inside the panel (${r.btn ? r.btn.join('x') : 'missing'} px, inside ${r.inside})`, !!r.btn && r.btn[0] >= 36 && r.btn[1] >= 36 && r.inside);
    ok(`T ${k}: the «final» line still carries its text ("${r.txt}")`, r.txt.length > 0);
    await J('detToggle(false);0');
    await sl(200);
  }
  console.log(fails ? 'DETAILS CLOSE FAILED ' + fails : 'DETAILS CLOSE ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
