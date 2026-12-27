// The four options are shown in a fresh order for every question (9.52). The bank is skewed: 598 of the
// 1793 four-option items put the correct answer in the first slot, and the 24 newest items are all in the
// first slot, so a fixed order shows the right answer first about a third of the time. What this test
// proves: the order is drawn per question, it never moves after it is drawn (re-render, reveal, undo),
// the set of options is unchanged, the answer is still found by its text at any position, the bank data is
// never rewritten, and a shuffled bank still exports. All question text below is my own test text.
const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 // 1099: the bank is a file now, and a file:// page cannot fetch one. The gate exports FQ_PAGE_URL, the page served
 // over http from the built directory, which is the form the family's browser loads anyway.
 const b=await launch(1280,800,(process.env.FQ_PAGE_URL||process.argv[2]),true);const J=b.ev;await sl(1500);
 let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
 await J("window.__e='';window.onerror=m=>{window.__e+=m+';'};window.__skipCount=1;sample();S.names=['فريق أ','فريق ب'];start();0");await sl(900);

 // my own item: four options, the correct answer is the third one in bank order
 const setup=await J(`(()=>{
   const T=['خيار ألف','خيار باء','خيار جيم','خيار دال'];
   let c=-1,d=-1;
   for(let i=0;i<CATS.length;i++){const arr=S.bank[0][i]||[];for(let k=0;k<arr.length;k++){const q=arr[k];
     if(q&&!q.ty&&!q.alt&&(q.ch||[]).length===4){c=i;d=k;break}}if(c>=0)break}
   if(c<0)return '';
   const q=S.bank[0][c][d];
   q.q='سؤال تجريبي للترتيب؟';q.ch=T.slice();q.a=T[2];q.hint='';q.ex='';
   S.view='board';S.cur=null;S.turn=0;S.used[0][c][d]=false;pick(c,d);tStop();S.cur.halved=true;render();
   return JSON.stringify({c:c,d:d,ans:q.a,ch:q.ch})
 })()`);
 ok('a four-option test item is in place',setup!=='');
 const F=JSON.parse(setup||'{"c":0,"d":0,"ans":"","ch":[]}');
 const GRID="[...document.querySelectorAll('.ch > div')].map(d=>d.textContent.replace(/^[أبجد]\\)\\s*/,'').trim())";

 // A: the grid shows exactly the four options, nothing lost, nothing doubled
 const g1=JSON.parse(await J("JSON.stringify("+GRID+")"));
 ok('the grid shows four options',g1.length===4);
 ok('every option is shown exactly once',JSON.stringify(g1.slice().sort())===JSON.stringify(F.ch.slice().sort()));
 ok('the correct answer is among them',g1.indexOf(F.ans)>=0);

 // B: the order does not move after it is drawn
 const g2=JSON.parse(await J("JSON.stringify((()=>{render();return "+GRID+"})())"));
 ok('a re-render does not move the options',JSON.stringify(g1)===JSON.stringify(g2));
 const g3=JSON.parse(await J("JSON.stringify((()=>{S.cur.ans=true;render();return "+GRID+"})())"));
 ok('the answer reveal does not move the options',JSON.stringify(g1)===JSON.stringify(g3));
 const g4=JSON.parse(await J("JSON.stringify((()=>{snap();S.cur.hint=true;render();undo();return "+GRID+"})())"));
 ok('an undo does not move the options',JSON.stringify(g1)===JSON.stringify(g4));

 // C: drawn per question, not once per game: 40 fresh instances of the same item
 const dist=JSON.parse(await J(`(()=>{
   const pos={0:0,1:0,2:0,3:0},seen={};const out=[];
   for(let n=0;n<40;n++){S.view='board';S.cur=null;S.turn=0;S.used[0][${F.c}][${F.d}]=false;pick(${F.c},${F.d});tStop();
     S.cur.halved=true;render();
     const t=${GRID};
     const i=t.indexOf(${JSON.stringify(F.ans)});pos[i]=(pos[i]||0)+1;seen[t.join('|')]=1;out.push(i)}
   return JSON.stringify({pos:pos,orders:Object.keys(seen).length,out:out})
 })()`));
 const total=Object.values(dist.pos).reduce((a,x)=>a+x,0);
 ok('40 fresh instances all show the answer somewhere',total===40);
 ok('the same item comes out in more than one order',dist.orders>=5);
 ok('the answer is not always in the same slot',new Set(dist.out).size>=3);
 ok('every slot gets the answer at least once in 40 draws',Object.values(dist.pos).every(x=>x>0));

 // D: roughly uniform over many draws (160 fresh instances)
 const big=JSON.parse(await J(`(()=>{
   const pos={0:0,1:0,2:0,3:0};
   for(let n=0;n<160;n++){S.view='board';S.cur=null;S.turn=0;S.used[0][${F.c}][${F.d}]=false;pick(${F.c},${F.d});tStop();
     S.cur.halved=true;render();
     const t=${GRID};
     pos[t.indexOf(${JSON.stringify(F.ans)})]++}
   return JSON.stringify(pos)
 })()`));
 const vals=[big[0],big[1],big[2],big[3]];
 ok('160 draws spread the answer across all four slots',vals.reduce((a,x)=>a+x,0)===160&&vals.every(x=>x>=20&&x<=60));

 // E: graded and revealed by text at every position
 let gradeOk=true,shownOk=true;
 for(let p=0;p<4;p++){
   const r=JSON.parse(await J(`(()=>{
     S.view='board';S.cur=null;S.turn=0;S.used[0][${F.c}][${F.d}]=false;pick(${F.c},${F.d});tStop();
     const ch=S.bank[0][${F.c}][${F.d}].ch.slice();
     const ai=ch.indexOf(${JSON.stringify(F.ans)});
     const others=[0,1,2,3].filter(i=>i!==ai);
     const v=others.slice();v.splice(${p},0,ai);
     S.cur.ord={k:ch.length+'|'+ch.join('\\u0001'),v:v};
     S.cur.halved=true;S.cur.ans=false;render();
     const t=${GRID};
     const pv=pts();
     award();
     return JSON.stringify({at:t[${p}],t:t,pv:pv})
   })()`));
   if(r.at!==F.ans)shownOk=false;
   const log=JSON.parse(await J("JSON.stringify(S.log.slice(-1)[0]||null)"));
   if(!log||log.ok!==true||log.pts!==r.pv)gradeOk=false;
 }
 ok('the answer sits where it was put at all four positions',shownOk);
 ok('award at every position scores the same points and records a right answer',gradeOk);
 // reveal prints the answer text, never a slot number
 const rv=JSON.parse(await J(`(()=>{S.view='board';S.cur=null;S.turn=0;S.used[0][${F.c}][${F.d}]=false;pick(${F.c},${F.d});tStop();S.cur.ans=true;S.cur.halved=true;render();
   const t=${GRID};
   const box=document.querySelector('.box.answer');return JSON.stringify({box:box?box.textContent:'',t:t})})()`));
 ok('the reveal prints the same answer text the grid shows',rv.box.indexOf(F.ans)>=0&&rv.t.indexOf(F.ans)>=0);

 // F: the bank itself is never rewritten
 const bank1=await J("JSON.stringify(S.bank[0]["+F.c+"].map(q=>(q&&q.ch)||null))");
 await J(`(()=>{for(let n=0;n<20;n++){S.view='board';S.cur=null;S.turn=0;S.used[0][${F.c}][${F.d}]=false;pick(${F.c},${F.d});tStop();S.cur.halved=true;render()}return 0})()`);
 const bank2=await J("JSON.stringify(S.bank[0]["+F.c+"].map(q=>(q&&q.ch)||null))");
 ok('the bank keeps its own option order',bank1===bank2);

 // G: an ordering item (ترتيب) keeps its content, only its display order changes. The live bank carries
 // no typed items today, so this covers both the real ordering category and a typed ord item of the same
 // shape. Only booleans leave the page: no bank text is printed anywhere.
 const ord=JSON.parse(await J(`(async()=>{
   const same=(a,b)=>JSON.stringify(a.slice().sort())===JSON.stringify(b.slice().sort());
   const out={real:false,realSame:false,synth:false,synthSame:false,n:0};
   const ci=CATS.indexOf('\u062a\u0631\u062a\u064a\u0628');
   // the game is running on the demo bank here, so the real ordering items come from the bank file this page plays:
   // 1099, the embed carries the version only.
   let emb=null;try{emb=await (await fetch('bank.json',{cache:'no-store'})).json()}catch(e){}
   let real=null;
   if(emb&&emb.cats){for(const cat of emb.cats){if(cat.name!=='\u062a\u0631\u062a\u064a\u0628')continue;
     for(const t of ['easy','medium','hard'])for(const it of (cat[t]||[])){
       if(it&&(it.ch||[]).length===4){real=it;break}if(real)break}if(real)break}}
   if(ci>=0&&real){S.bank[0][ci]=S.bank[0][ci]||[];S.bank[0][ci][0]=real;
     const arr=S.bank[0][ci];
     for(let k=0;k<1;k++){const q=arr[k];if(!q||q.ty||q.alt||(q.ch||[]).length!==4)continue;
       S.view='board';S.cur=null;S.turn=0;S.used[0][ci][k]=false;pick(ci,k);tStop();S.cur.halved=true;render();
       const t=${GRID};
       out.real=true;out.realSame=same(t,q.ch);out.n=t.length;break}}
   let c=-1,d=-1;for(let i=0;i<CATS.length;i++){const arr=S.bank[0][i]||[];for(let k=0;k<arr.length;k++){const q=arr[k];
     if(q&&!q.alt&&(q.ch||[]).length===4){c=i;d=k;break}}if(c>=0)break}
   if(c>=0){const q=S.bank[0][c][d];
     q.ty='ord';q.it=['\u0639\u0646\u0635\u0631 \u0623\u0644\u0641','\u0639\u0646\u0635\u0631 \u0628\u0627\u0621','\u0639\u0646\u0635\u0631 \u062c\u064a\u0645'];
     q.ch=['\u0639\u0646\u0635\u0631 \u0623\u0644\u0641 \u062b\u0645 \u0628\u0627\u0621 \u062b\u0645 \u062c\u064a\u0645','\u0639\u0646\u0635\u0631 \u0628\u0627\u0621 \u062b\u0645 \u062c\u064a\u0645 \u062b\u0645 \u0623\u0644\u0641','\u0639\u0646\u0635\u0631 \u062c\u064a\u0645 \u062b\u0645 \u0623\u0644\u0641 \u062b\u0645 \u0628\u0627\u0621','\u0639\u0646\u0635\u0631 \u0623\u0644\u0641 \u062b\u0645 \u062c\u064a\u0645 \u062b\u0645 \u0628\u0627\u0621'];
     q.a=q.ch[0];
     S.view='board';S.cur=null;S.turn=0;S.used[0][c][d]=false;pick(c,d);tStop();S.cur.halved=true;render();
     const t=${GRID};
     out.synth=true;out.synthSame=same(t,q.ch);q.ty=''}
   return JSON.stringify(out)
 })()`));
 ok('the real ordering category renders four options',ord.real===true&&ord.n===4);
 ok('the real ordering options keep their exact content',ord.realSame===true);
 ok('a typed ordering item renders and keeps its exact content',ord.synth===true&&ord.synthSame===true);

 // H: three options stay three
 const three=JSON.parse(await J(`(()=>{const q=S.bank[0][${F.c}][${F.d}];q.ch=['خيار ألف','خيار باء','خيار جيم'];q.a='خيار باء';
   S.view='board';S.cur=null;S.turn=0;S.used[0][${F.c}][${F.d}]=false;pick(${F.c},${F.d});tStop();S.cur.halved=true;render();
   const t=${GRID};
   return JSON.stringify({t:t})})()`));
 ok('a three-option item shows three, all present',three.t.length===3&&JSON.stringify(three.t.slice().sort())===JSON.stringify(['خيار ألف','خيار باء','خيار جيم'].sort()));

 // I: a shuffled bank still exports
 // the setup screen is locked while a game is live, so the export writes into a stand-in for its #exr box
 const ex=await J(`(()=>{const o=document.createElement('div');o.id='exr';document.body.appendChild(o);let t='';
   try{exportFinal();t=o.textContent}catch(e){t='threw '+e}o.remove();return t})()`);
 ok('a shuffled bank still exports the final copy',ex.indexOf('✗')<0&&ex.indexOf('اتحفظت')>=0);
 ok('no page errors',await J("(window.__e||'')===''"));
 b.close();console.log(fails?'FAILED '+fails:'OPTION ORDER ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t533 crashed: '+((e&&e.message)||e));const st=String((e&&e.stack)||'').split('\n').slice(0,8).join('\n');if(st)console.log(st);process.exit(1)});
