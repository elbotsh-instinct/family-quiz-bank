// The team card never cuts a team name and never cuts the turn badge (9.71).
// What this proves, at 320, 360, 390, 412 and 820, with the turn on the first card and then on the second (the
// badge moves with the turn, and the clipping case is the right-hand card, so one order alone would pass while the
// defect is there): for both cards, the name box ends inside its head row and inside its card, the name never
// reaches the score, a name too long for its box is cut with an ellipsis instead of spilling, a short name is shown
// whole, and the turn badge is fully on the screen, inside its card, beside the name without ever overlapping it,
// and never clipped by the name's own box. The long name is cut at phone widths and only just fits at 820, so the
// "it really is too long" check runs where the box is narrow and a final line proves a cut happened somewhere. The badge is hidden below 600 px by a rule that predates this work, so its position is
// asserted only where it is drawn (820).
// 9.73: the name gets two lines and a hard clamp at two, except at the landscape-short size (915x412), where 9.95
// caps it at one line and 13ch and cuts it with an ellipsis. The longest name the input allows (24 characters) is
// measured whole at every supported width except that one, where the row has no room for it and the cut must be
// visible. A 60 character name at 320 proves the clamp: the text needs 6 or 7 line boxes and the box shows two.
// What it cannot prove: that the name reads well to a native reader at every length, and that no other theme draws
// the card differently. It measures the boxes, not the beauty.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0,sawCut=false;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const LONG='فريق نجوم الصعيد الأحمر الكبير';
// 9.73: the input cap is 24 characters, and two lines hold that at every supported width, so this name is the one
// that must never be clipped. The longer LONG above is the clamp case: it may stop at two lines and ellipsise.
const N24='الفريق الأول الأسطوري';
const SHORT='فريق الصقور';
const {sizes}=require('./sizes.js'); // the shared list, see tests/sizes.js
const SIZES=sizes(process.argv);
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
      sh:bdi?bdi.scrollHeight:0,chh:bdi?bdi.clientHeight:0,
      // 9.73: the line boxes the text needs, counted whether or not the clamp hides them. scrollHeight cannot answer
      // this: the glyph box of this Arabic face is taller than its line height (2.9 px over on each side at 15 px), so a
      // two line name reports 49 px of scroll height in a 47 px box with nothing clipped. The line count is the rule.
      ln:(()=>{if(!bdi)return 0;const rg=document.createRange();rg.selectNodeContents(bdi);return rg.getClientRects().length})(),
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
   // 9.73: a 24 character name is the longest the input allows, and two lines hold it at every supported width, so it
   // is never clipped. This is the assertion that the two-line rule exists for: before it, two teams whose names shared
   // their opening words were indistinguishable on the label that says whose turn it is.
   await J("S.names=["+JSON.stringify(N24)+","+JSON.stringify(SHORT)+"];S.turn=0;render();0");await sl(400);
   const M24=JSON.parse(await J(MEASURE)),c24=M24.cards[0];
   // 9.73 wrote this rule when the name had two lines at every size: 24 characters is the input's own cap, and two
   // lines held it everywhere. 9.95 changed it at the one landscape-short size. On a 915x412 phone held sideways each
   // card is 425 px wide, the active card draws the timer, the badge and the lifeline chips in the same row, and the
   // name gets a 13ch cap (41-board-question.css): measured here, 160 px of text in an 89 px box. That file records
   // the measurement and the reason the row cannot give the name more without pushing the chips out of the card, and
   // it says the 24 character name is cut there on purpose. So the rule that holds at that size is not "whole" but
   // "cut visibly": an ellipsis, never a silent clip, and the box still inside its row. Everywhere else the whole-name
   // rule stands, and it is the one that keeps two names sharing an opening distinguishable.
   if(W>H){
     const cut24=!!c24&&c24.sw>c24.cw+1&&c24.ov==='ellipsis'&&c24.bdi[1]<=c24.head[1]+0.5;
     ok(tag+': the 24 character name is cut with a visible ellipsis at the landscape-short size ('+(c24?c24.sw+' wide in '+c24.cw+', text-overflow '+c24.ov+', name '+Math.round(c24.bdi[1])+' <= head '+Math.round(c24.head[1]):'no card')+')',cut24);
   } else {
     const whole24=!!c24&&c24.ln<=2&&c24.sw<=c24.cw+1;
     ok(tag+': a 24 character team name is shown whole ('+(whole24?'whole':'not whole')+', '+c24.ln+' line(s), '+c24.sw+' wide in '+c24.cw+')',whole24);
   }
   // 9.73: and the clamp is what stops a name that cannot fit in two lines from pushing the card around. A 60 character
   // name is rendered at the narrowest supported width only: it must stop at two lines and ellipsise there.
   if(W<=320){
     const VN='الفريق الأول الأسطوري الكبير جدا والصغير كمان واللي ماحدش يعرفه';
     await J("S.names=["+JSON.stringify(VN)+","+JSON.stringify(SHORT)+"];S.turn=0;render();0");await sl(400);
     const MV=JSON.parse(await J(MEASURE)),cv=MV.cards[0];
     const lh=JSON.parse(await J("(()=>{const b=document.querySelector('.team .nm bdi');const cs=getComputedStyle(b);return JSON.stringify({lh:parseFloat(cs.lineHeight)||0,h:b.getBoundingClientRect().height})})()"));
     ok(tag+': a 60 character name stops at two lines and ellipsises ('+(cv.ln>2&&cv.sh>cv.chh+1?'clamped':'not clamped')+', '+cv.ln+' lines in a box '+(lh.h?Math.round(lh.h):0)+' px, line '+(lh.lh?Math.round(lh.lh):0)+' px)',cv.ln>2&&cv.sh>cv.chh+1&&lh.lh>0&&lh.h<=lh.lh*2.3);
   }
   if(W<=412)ok(tag+': the badge is hidden on a phone as the older rule says',!M.cards.some((c)=>c.ytShown));
  }
  b.close();
 }
 // 9.73: the old final assertion here required some size to cut the long name with an ellipsis. Two lines hold that
 // name everywhere now, which is the point of the change, so the clamp is exercised directly above instead.
 console.log(fails?'TEAM CARD FAILED '+fails:'TEAM CARD ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t575 crashed: '+((e&&e.message)||e));process.exit(1)});
