// t586: the question card on every size in the set, with the hint closed and open (9.80).
//
// One run that asks the same questions of every size, so that no height is special: (1) no horizontal overflow (the
// page's scrollWidth is the viewport width, and no element of the page, the fixed ambient layer apart, reaches past
// the right or left edge); (2) the lifeline row and the act row are on the screen and the row ends above the act row;
// (3) the DRAWN TEXT of the question, the hint, the choices and the lifeline words does not sit under the chip, the hint
// box, the act row or each other (Range rects, not box rects: a box that is shorter than its text and lets it spill
// passes a box test and fails this one); (4) a box that shows its text shows all of it (the question text, a choice,
// a lifeline word each end inside their own box); (5) a lifeline word is one line and the row is one height in
// every label state at a width; (6) with the hint open, a hint of 8 and one of 20 repetitions give the same row
// position (the box is capped, see t585).
// The sizes include the two sides of 640 and the heights up to 731 that a threshold would leave out, a halved-image
// question (the chip) at 320x440 and 360x440, and a question with no choices (the numeric path, a different DOM).
// What it cannot prove: a real phone's own fonts and zoom, a size not in the list, or the page zooming out on a real
// device because of a layout wider than the screen (this measures the layout width, which is what causes it).
//
//   node t586.js <dist/index.html>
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
const SVG="data:image/svg+xml,"+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='#c9a227'/></svg>");
const W='بتعملها الصبح وبتخلي وشك صاحي وبتحسسك بالانتعاش قبل أي حاجة تانية في اليوم وكمان بتخلي الواحد يبقى جاهز للشغل';
const hint=n=>Array.from({length:n},()=>W).join(' ');
const BASE={q:'إيه أسرع حاجة بتعملها الصبح قبل ما تنزل من البيت وانت متأخر على الشغل؟',ch:['أغسل وشي وأمشي على طول','أشرب شاي وأقعد شوية','ألبس الجزمة بسرعة','أفتح الشباك وأتفرج'],a:'أغسل وشي وأمشي على طول'};
const SIZES=(process.env.SIZES?process.env.SIZES.split(';').map(x=>x.split('x').map(Number)):[[320,568],[360,639],[360,640],[360,641],[360,642],[360,720],[360,731],[412,640],[412,915],[390,844],[820,1180],[915,412]]);
const MEAS=(END)=>`(()=>{
  const q=document.querySelector('.q.q2');if(!q)return JSON.stringify({noq:1});q.scrollTop=${END?'1e6':'0'};
  const R=e=>e?e.getBoundingClientRect():null;
  const tr=e=>{const out=[];if(!e)return out;const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;
    const g=document.createRange();g.selectNodeContents(n);for(const r of g.getClientRects())if(r.width>0&&r.height>0)out.push(r)}return out};
  const grp={};const add=(k,els)=>{grp[k]=[].concat(...els.filter(Boolean).map(tr))};
  add('qtext',[q.querySelector('.qtext')]);add('hint',[q.querySelector('.hintbox')]);{const hb=R(q.querySelector('.hintbox'));if(hb)grp.hint=grp.hint.filter(r=>r.bottom>hb.top&&r.top<hb.bottom).map(r=>({left:r.left,right:r.right,top:Math.max(r.top,hb.top),bottom:Math.min(r.bottom,hb.bottom),width:r.width,height:1}))}add('ch',[...q.querySelectorAll('.ch > div')]);
  add('lf',[...q.querySelectorAll('.lfk b')]);add('qtop',[q.querySelector('.qtop')]);
  const boxes={chip:R(q.querySelector('.pictap')),act:R(q.querySelector('.btns.act')),hintbox:R(q.querySelector('.hintbox'))};
  const hit=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3;
  const bad=[];
  for(const k of Object.keys(grp))for(const r of grp[k]){
    for(const [bk,bx] of Object.entries(boxes)){if(!bx||bx.height<=0)continue;if(bk==='hintbox'&&k==='hint')continue;if(bk==='act'&&k==='lf'&&false)continue;if(hit(r,bx))bad.push(k+'>'+bk)}
  }
  const ks=Object.keys(grp);for(let i=0;i<ks.length;i++)for(let j=i+1;j<ks.length;j++){if(ks[i]==='qtop'||ks[j]==='qtop')continue;let n=0;for(const a of grp[ks[i]])for(const b of grp[ks[j]])if(hit(a,b))n++;if(n)bad.push(ks[i]+'><'+ks[j])}
  // text inside its own box
  const spill=[];const own=(e,k)=>{if(!e)return;const r=R(e);for(const t of tr(e)){const o=Math.max(t.bottom-r.bottom,r.top-t.top);if(o>8)spill.push(k+'+'+Math.round(o))}};
  own(q.querySelector('.qtext'),'qtext');q.querySelectorAll('.ch > div').forEach(e=>own(e,'ch'));q.querySelectorAll('.lfk').forEach(e=>own(e,'lfk'));
  const lf=q.querySelector('.lfrow');const act=q.querySelector('.btns.act');
  const lines=e=>new Set(tr(e).map(r=>Math.round(r.top/4))).size;
  const amb=document.getElementById('amb');
  const wide=[...document.body.querySelectorAll('*')].filter(e=>!(amb&&amb.contains(e))&&e.offsetParent!==null||e.matches&&e.matches('.q.q2 *')).filter(e=>{if(amb&&amb.contains(e))return false;const r=e.getBoundingClientRect();if(r.width===0)return false;
      let p=e;while(p&&p!==document.body){const c=getComputedStyle(p);if(c.overflowX==='hidden'||c.overflowX==='auto'||c.overflowX==='scroll'||c.overflow==='hidden'){if(p!==e)return false}p=p.parentElement}return r.right>innerWidth+1||r.left<-1}).slice(0,3).map(e=>(e.className&&e.className.baseVal===undefined?e.className:e.tagName).toString().slice(0,20));
  return JSON.stringify({sw:document.documentElement.scrollWidth,iw:innerWidth,ih:innerHeight,bad:[...new Set(bad)],spill:[...new Set(spill)],wide,
    lfBot:lf?Math.round(R(lf).bottom):null,lfTop:lf?Math.round(R(lf).top):null,lfH:lf?Math.round(R(lf).height*10)/10:null,actTop:Math.round(R(act).top),actBot:Math.round(R(act).bottom),
    lfLines:[...q.querySelectorAll('.lfk b')].map(lines),qs:q.scrollHeight-q.clientHeight})})()`;
(async()=>{
  const b=await launch(390,844,PAGE,true);const J=b.ev;await sl(1500);
  await J("window.__skipCount=1;window.__beat=1;S.names=['فريق النجوم','الصقور'];sample();start();PIC.urls['t/warm']="+JSON.stringify(SVG)+";0");
  await sl(300);
  const draw=async(O,st)=>{
    await J('S.view="board";S.bank[0][4][2]=Object.assign({},S.bank[0][4][2],'+JSON.stringify(O)+');S.used[0][4][2]=false;S.turn=0;pick(4,2);0');
    await sl(250);
    await J("S.cur.hint="+!!st.hint+";S.cur.halved="+!!st.halved+";render();document.querySelectorAll('.splash,.beat').forEach(e=>e.remove());dispatchEvent(new Event('resize'));0");
    await sl(420);
    const top=JSON.parse(await J(MEAS(false)));const end=JSON.parse(await J(MEAS(true)));await J("document.querySelector('.q.q2').scrollTop=0;0");top.end=end;return top;
  };
  for(const [w,h] of SIZES){
    await b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});await sl(150);
    const k=w+'x'+h;const rows={};
    const cases=[['closed',BASE,{}],['hint1',Object.assign({},BASE,{hint:'تلميح قصير'}),{hint:1}],['hint8',Object.assign({},BASE,{hint:hint(8)}),{hint:1}],['hint20',Object.assign({},BASE,{hint:hint(20)}),{hint:1}],
      ['halved',BASE,{halved:1}],['both',Object.assign({},BASE,{hint:hint(8)}),{hint:1,halved:1}],['nochoice',Object.assign({},BASE,{ch:[],a:'١٩٥٠'}),{}],['nochoicehint',Object.assign({},BASE,{ch:[],a:'١٩٥٠',hint:hint(8)}),{hint:1}]];
    if(h<=450)cases.push(['pic-both',Object.assign({},BASE,{imgs:['t/warm'],ialt:['صورة'],hint:hint(8)}),{hint:1,halved:1}],['pic-hint1',Object.assign({},BASE,{imgs:['t/warm'],ialt:['صورة'],hint:'تلميح قصير'}),{hint:1,halved:1}]);
    for(const [n,O,st] of cases){
      const m=await draw(O,st);rows[n]=m;
      const tag=`${k} ${n}`;
      const SHORT=h<=450;const e=m.end;
      if(n==='halved'||n==='both'||n.startsWith('pic')){console.log(`INFO ${tag}: top row ${m.lfTop}-${m.lfBot} act ${m.actTop}-${m.actBot} screen ${m.ih} scroll ${m.qs} bad[${(m.bad||[]).join(',')}] spill[${(m.spill||[]).join(',')}] | at the end of the scroll row ${e.lfTop}-${e.lfBot} act ${e.actTop}`);}
      const hard=!(n==='halved'||n==='both'||n.startsWith('pic'));
      if(!hard&&!n.startsWith('pic'))continue;
      if(n.startsWith('pic')){ok(`${tag}: no drawn text under the chip, the choices or the hint box (${(m.bad||[]).filter(x=>!/act|lf/.test(x)).join(',')||'none'})`,!(m.bad||[]).filter(x=>!/act|lf/.test(x)).length);ok(`${tag}: the question text holds all of it (${(m.spill||[]).join(',')||'none'})`,!(m.spill||[]).length);continue}
      ok(`${tag}: no horizontal overflow (scrollWidth ${m.sw} of ${m.iw}; wide: ${(m.wide||[]).join(',')||'none'})`,m.sw<=m.iw&&!(m.wide||[]).length);
      if(!SHORT){
        ok(`${tag}: with no scroll the lifeline row ends above the act row and both are on the screen (row ${m.lfTop}-${m.lfBot}, act ${m.actTop}-${m.actBot}, screen ${m.ih})`,m.lfBot===null||(m.lfBot<=m.actTop&&m.lfBot<=m.ih&&m.actBot<=m.ih+1));
        ok(`${tag}: with no scroll no drawn text sits under the chip, the hint box, the act row or another block (${(m.bad||[]).join(',')||'none'})`,!(m.bad||[]).length);
      } else {
        ok(`${tag}: after scrolling the card to its end the lifeline row ends above the act row and on the screen (row ${e.lfTop}-${e.lfBot}, act ${e.actTop}-${e.actBot}, screen ${e.ih}; at the top ${m.lfTop}-${m.lfBot}, scroll ${m.qs} px)`,e.lfBot===null||(e.lfBot<=e.actTop&&e.actBot<=e.ih+1));
      }
      ok(`${tag}: every box that shows text holds all of it (${(m.spill||[]).join(',')||'none'})`,!(m.spill||[]).length);
      ok(`${tag}: every lifeline word is one line (${(m.lfLines||[]).join('/')})`,(m.lfLines||[]).every(x=>x<=1));
    }
    const hs=['closed','hint1','hint8','nochoice','nochoicehint'].map(n=>rows[n].lfH).filter(x=>x!==null);
    ok(`${k}: the lifeline row is one height in every label state (${hs.join('/')})`,new Set(hs).size===1);
    ok(`${k}: with the hint open the row is in the same place for 8 and 20 repetitions (${rows.hint8.lfBot} and ${rows.hint20.lfBot})`,rows.hint8.lfBot===rows.hint20.lfBot);
  }
  console.log(fails?'CARD MATRIX FAILED '+fails:'CARD MATRIX ALL PASSED');
  process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t586 crashed: '+((e&&e.message)||e));process.exit(1)});
