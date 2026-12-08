// The team card never cuts a team name and never cuts the turn badge (9.71).
// What this proves, at 320, 360, 390, 412 and 820, with the turn on the first card and then on the second (the
// badge moves with the turn, and the clipping case is the right-hand card, so one order alone would pass while the
// defect is there): for both cards, the name box ends inside its head row and inside its card, the name never
// reaches the score, a name too long for its box is cut with an ellipsis instead of spilling, a short name is shown
// whole, and the turn badge is fully on the screen, inside its card, beside the name without ever overlapping it,
// and never clipped by the name's own box. The long name is cut at phone widths and only just fits at 820, so the
// "it really is too long" check runs where the box is narrow and a final line proves a cut happened somewhere. The badge is hidden below 600 px by a rule that predates this work, so its position is
// asserted only where it is drawn (820).
// What it cannot prove: that the name reads well to a native reader at every length, and that no other theme draws
// the card differently. It measures the boxes, not the beauty.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0,sawCut=false;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const LONG='فريق نجوم الصعيد الأحمر الكبير';
const SHORT='فريق الصقور';
const SIZES=[[320,568],[360,640],[390,844],[412,915],[820,1180]];
const MEASURE=`(()=>{const out=[];
  const R=e=>e?e.getBoundingClientRect():null;
  document.querySelectorAll('.team').forEach((tm,i)=>{
    const head=tm.querySelector('.head'),nm=tm.querySelector('.nm'),bdi=tm.querySelector('.nm bdi'),
      sc=tm.querySelector('.sc'),yt=tm.querySelector('.yt');
    const r=R(tm),h=R(head),n=R(nm),b=R(bdi),s=R(sc),y=R(yt);
    const cs=bdi?getComputedStyle(bdi):null,ycs=yt?getComputedStyle(yt):null;
    out.push({i:i,name:bdi?bdi.textContent:'',
      team:r?[r.left,r.right]:null,head:h?[h.left,h.right]:null,nm:n?[n.left,n.right]:null,
      bdi:b?[b.left,b.right]:null,sc:s?[s.left,s.right]:null,yt:y?[y.left,y.right]:null,
      ytShown:!!(yt&&ycs.display!=='none'&&y.width>0&&y.height>0),
      sw:bdi?bdi.scrollWidth:0,cw:bdi?bdi.clientWidth:0,ov:cs?cs.textOverflow:'',
      nmHasYt:!!(nm&&yt&&nm.contains(yt))});
  });
  return JSON.stringify({vw:innerWidth,vh:innerHeight,cards:out})})()`;
(async()=>{
 for(const [W,H] of SIZES){
  const b=await launch(W,H,process.argv[2],false);const J=b.ev;await sl(1800);
  await J("window.__skipCount=1;S.names=["+JSON.stringify(LONG)+","+JSON.stringify(SHORT)+"];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");
  let gone=false;
  for(let i=0;i<40;i++){if(!(await J("!!document.querySelector('.splash')"))){gone=true;break}await sl(100)}
  ok(W+'x'+H+': the turn splash leaves the screen',gone);
  await J("S.turn=0;S.view='board';tStop();render();0");await sl(600);
  for(const turn of [0,1]){
   await J("S.turn="+turn+";render();0");await sl(350);
   const M=JSON.parse(await J(MEASURE));
   const tag=W+'x'+H+' turn='+turn;
   ok(tag+': two team cards are drawn',M.cards.length===2);
   M.cards.forEach((c)=>{
    const at=tag+' card '+(c.i?2:1)+' ('+(c.i?'short':'long')+' name)';
    ok(at+': the name box ends inside the head row (name '+Math.round(c.bdi[1])+' <= head '+Math.round(c.head[1])+')',c.bdi[1]<=c.head[1]+0.5);
    ok(at+': the name box ends inside its card (name '+Math.round(c.bdi[1])+' <= card '+Math.round(c.team[1])+')',c.bdi[1]<=c.team[1]+0.5&&c.bdi[0]>=c.team[0]-0.5);
    ok(at+': the name element itself stays inside the head row and the card (nm '+Math.round(c.nm[1])+' <= head '+Math.round(c.head[1])+')',c.nm[1]<=c.head[1]+0.5&&c.nm[1]<=c.team[1]+0.5);
    // the page is RTL, so the name is the right-hand box and the score the left-hand one: what matters is that the two
    // boxes never intersect, whichever side the layout puts them on
    ok(at+': the name never covers the score (name '+Math.round(c.bdi[0])+'..'+Math.round(c.bdi[1])+', score '+Math.round(c.sc[0])+'..'+Math.round(c.sc[1])+')',c.bdi[1]<=c.sc[0]+0.5||c.bdi[0]>=c.sc[1]-0.5);
    const cut=c.sw>c.cw+1;
    ok(at+': a name that does not fit is cut with an ellipsis ('+(cut?'cut, text-overflow '+c.ov:'whole, '+c.sw+' in '+c.cw)+')',!cut||c.ov==='ellipsis');
    if(!c.i&&W<=412)ok(at+': the long name really is too long for its box at this size',cut);
    if(!c.i&&cut)sawCut=true;
    else ok(at+': the short name is shown whole',!cut);
    if(c.ytShown){
     ok(at+': the badge is fully on the screen (badge '+Math.round(c.yt[1])+' <= '+M.vw+')',c.yt[1]<=M.vw+0.5&&c.yt[0]>=0);
     ok(at+': the badge is inside its card',c.yt[1]<=c.team[1]+0.5&&c.yt[0]>=c.team[0]-0.5);
     ok(at+': the badge sits beside the name and never overlaps it (badge '+Math.round(c.yt[0])+'..'+Math.round(c.yt[1])+', name '+Math.round(c.bdi[0])+'..'+Math.round(c.bdi[1])+')',c.yt[1]<=c.bdi[0]+0.5||c.yt[0]>=c.bdi[1]-0.5);
     ok(at+': the badge is not inside the name box that clips (name box right '+Math.round(c.nm[1])+', badge right '+Math.round(c.yt[1])+')',!c.nmHasYt||c.yt[1]<=c.nm[1]+0.5);
    }
   });
   if(M.cards.length===2)ok(tag+': the two cards do not overlap',M.cards[0].team[1]<=M.cards[1].team[0]+0.5||M.cards[1].team[1]<=M.cards[0].team[0]+0.5);
   if(W<=412)ok(tag+': the badge is hidden on a phone as the older rule says',!M.cards.some((c)=>c.ytShown));
  }
  b.close();
 }
 ok('a team name long enough for its box was cut with an ellipsis at some size',sawCut);
 console.log(fails?'TEAM CARD FAILED '+fails:'TEAM CARD ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t575 crashed: '+((e&&e.message)||e));process.exit(1)});
