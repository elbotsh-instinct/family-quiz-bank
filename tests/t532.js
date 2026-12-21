// The hint lifeline on a question that has no hint text (9.51). 607 of the live bank's items carry no hint,
// so the rule is: if there is nothing to give, nothing is spent. Pressing it says so in one line, the
// points do not move, and the lifeline charge is not used up. An item that does have a hint still works,
// and still costs its 5 points. A saved game that bought an empty hint before 9.51 gets that purchase
// dropped once on load, so the points come back and it cannot pay twice.
const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
 let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
 await J("window.__e='';window.onerror=m=>{window.__e+=m+';'};window.__skipCount=1;sample();S.names=['فريق أ','فريق ب'];start();0");await sl(900);

 // find a plain question with a hint and a plain question without one, in the same category
 const found=await J(`(()=>{
   for(let c=0;c<CATS.length;c++){
     const arr=S.bank[0][c]||[];
     let withH=-1,noH=-1;
     for(let d=0;d<arr.length;d++){const q=arr[d];if(!q||q.ty||q.alt)continue;
       if(String(q.hint||'').trim()&&withH<0)withH=d;
       if(!String(q.hint||'').trim()&&noH<0)noH=d;}
     if(withH>=0&&noH>=0)return JSON.stringify({c:c,withH:withH,noH:noH});
   }
   return ''})()`);
 ok('a category has one item with a hint and one without',found!=='');
 const F=JSON.parse(found||'{"c":0,"withH":0,"noH":1}');

 // A: empty hint. The lifeline refuses, says so, and spends nothing.
 await J(`(()=>{S.bank[0][${F.c}][${F.noH}].hint='';S.view='board';S.cur=null;S.used[0][${F.c}][${F.noH}]=false;pick(${F.c},${F.noH});return 0})()`);await sl(700);
 const before=JSON.parse(await J("JSON.stringify({pts:pts(),hint:!!S.cur.hint,lf:S.lf[S.cur.team].hint,md:!!document.getElementById('md')})"));
 ok('the question is open with no hint text',await J(`String(S.bank[0][${F.c}][${F.noH}].hint||'')===''&&S.view==='q'`));
 await J("askLf(1);0");await sl(500);
 // 9.92: this assertion pinned a toast the page removed on purpose (19-board-and-turns.js:148: it spent a tap to say
 // nothing on 72.9% of the bank). The page is right and the test was stale, so the expectation moves to what the code
 // does now: pressing it opens no dialog, moves no points and spends no charge.
 // 10.0 (1034): and the chip's own word moved too. 'off' used to mean both "you spent this" and "this row has nothing
 // to sell"; 1034 gave the second case its own state, 'na', so the chip reads «مش متاح» and is disabled. This
 // assertion asked for 'off' and went red on 1034's own gate - the test was stale again, not the page.
 // It now asserts what the player sees rather than an internal class name: disabled, and the corner reading «مش متاح».
 // The class was the thing that went stale - 'off' meant two things and the test kept describing the first one - and a
 // test that pins a class goes stale every time the internals improve. The press behaviour is covered by the four
 // assertions below it.
 const afterEmpty=JSON.parse(await J("JSON.stringify({pts:pts(),hint:!!S.cur.hint,lf:S.lf[S.cur.team].hint,md:!!document.getElementById('md'),msg:document.body.innerText.indexOf('مفيش تلميح على السؤال ده')>=0,chipNa:(()=>{const b=[...document.querySelectorAll('.lfk')].find(x=>/askLf\\(1\\)/.test(x.getAttribute('onclick')||''));if(!b)return false;const em=b.querySelector('em');return b.disabled===true&&!!em&&em.textContent.trim()==='مش متاح'})()})"));
 ok('no confirm dialog is opened for a question with no hint',afterEmpty.md===false);
 ok('the hint chip says the hint is not available on a question with no hint',afterEmpty.chipNa===true);
 ok('the removed toast stays removed',afterEmpty.msg===false);
 ok('the points do not move',afterEmpty.pts===before.pts&&afterEmpty.hint===false);
 ok('the lifeline charge is not spent',afterEmpty.lf===before.lf);

 // B: a question that does have a hint still works and still costs 5.
 await J(`(()=>{S.view='board';S.cur=null;S.used[0][${F.c}][${F.withH}]=false;pick(${F.c},${F.withH});return 0})()`);await sl(700);
 const b1=JSON.parse(await J("JSON.stringify({pts:pts(),lf:S.lf[S.cur.team].hint})"));
 await J("askLf(1);0");await sl(500);
 ok('a question with a hint still opens the confirm dialog',await J("!!document.getElementById('md')"));
 await J("(()=>{const btns=[...document.querySelectorAll('#md button')];const go=btns.find(x=>/useHint/.test(x.getAttribute('onclick')||''));if(go)go.click();return 0})()");await sl(700);
 const b2=JSON.parse(await J("JSON.stringify({pts:pts(),hint:!!S.cur.hint,lf:S.lf[S.cur.team].hint,box:(document.querySelector('.box')||{}).textContent||''})"));
 ok('using the hint on a real hint sets it and costs exactly 5',b2.hint===true&&b2.pts===b1.pts-5);
 ok('using the hint spends one lifeline charge',b2.lf===b1.lf-1);
 ok('the hint text is shown, not the placeholder',b2.box.trim().length>0&&b2.box.indexOf('ادّي تلميح شفهي')<0);

 // C: an older saved game that already bought an empty hint pays once, not twice, and gets the points back.
 await J(`(()=>{S.view='board';S.cur=null;S.used[0][${F.c}][${F.noH}]=false;pick(${F.c},${F.noH});S.cur.hint=true;save();return 0})()`);await sl(600);
 ok('the saved game really is mid-question on a question with no hint',await J(`S.view==='q'&&!!S.cur&&S.cur.hint===true&&String(S.bank[0][${F.c}][${F.noH}].hint||'')===''`));
 const paid=JSON.parse(await J("JSON.stringify({pts:pts()})"));
 await b.send('Page.reload',{});await sl(2600);
 const r1=JSON.parse(await J("JSON.stringify({hint:!!(S.cur&&S.cur.hint),view:S.view,pts:S.cur?pts():null,md:!!document.getElementById('md')})"));
 ok('a saved empty-hint purchase is dropped on load',r1.hint===false);
 ok('the 5 points come back with it',r1.pts!==null&&r1.pts===paid.pts+5);
 ok('pressing the lifeline again after the refund still spends nothing',await J("(()=>{const lf0=S.lf[S.cur.team].hint,p0=pts();askLf(1);return S.lf[S.cur.team].hint===lf0&&pts()===p0&&!document.getElementById('md')})()"));
 await b.send('Page.reload',{});await sl(2600);
 const r2=JSON.parse(await J("JSON.stringify({hint:!!(S.cur&&S.cur.hint),pts:S.cur?pts():null})"));
 ok('a second load changes nothing further',r2.hint===false&&r2.pts===r1.pts);
 ok('no page errors',await J("(window.__e||'')===''"));
 b.close();console.log(fails?'FAILED '+fails:'HINT LIFELINE ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t532 crashed: '+((e&&e.message)||e));const st=String((e&&e.stack)||'').split('\n').slice(0,8).join('\n');if(st)console.log(st);process.exit(1)});
