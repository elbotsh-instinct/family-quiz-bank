// Two questions with the same answer must not sit on one board (9.52), without ever emptying a cell.
// bbApply fills each pool from a shuffled list; the list is ordered so that distinct answers come first, and
// a same-answer item is only used when the pool cannot avoid it. This test proves the normalisation, the
// greedy order, and the starvation case, with my own test text only.
// 9.70: the spread now plans every pool before it places anything and backfills a short cell from another
// level or category, so a fixture that fills only one level no longer describes a roomy board: the other
// levels borrow from it and force repeats. Every fixture here therefore fills all three levels, and what it
// proves is stated at the assertion. A board that cannot fill at all is t574's case, not this file's.
const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
 let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
 await J("window.__e='';window.onerror=m=>{window.__e+=m+';'};window.__skipCount=1;0");await sl(300);

 // A: the key folds the obvious pairs and keeps numbers apart
 const K=JSON.parse(await J(`(()=>{const k=bbAnsKey;
   return JSON.stringify({
     digits:k('\\u0661\\u0669\\u0665\\u0662')===k('1952'),
     alef:k('\\u0623\\u062d\\u0645\\u062f')===k('\\u0627\\u062d\\u0645\\u062f'),
     ta:k('\\u0645\\u0643\\u0629')===k('\\u0645\\u0643\\u0647'),
     hamza:k('\\u0645\\u064f\\u062d\\u064e\\u0645\\u064e\\u0651\\u062f')===k('\\u0645\\u062d\\u0645\\u062f'),
     tatweel:k('\\u0627\\u0644\\u0640\\u0642\\u0627\\u0647\\u0631\\u0629')===k('\\u0627\\u0644\\u0642\\u0627\\u0647\\u0631\\u0629'),
     lam:k('\\u0627\\u0644\\u0631\\u064a\\u0627\\u0636')===k('\\u0631\\u064a\\u0627\\u0636'),
     numbers:k('1952')!==k('1953'),
     spaces:k('\\u0623\\u0628\\u0648   \\u0628\\u0643\\u0631')===k('\\u0627\\u0628\\u0648 \\u0628\\u0643\\u0631')
   })})()`));
 ok('Arabic-Indic and ASCII digits compare equal',K.digits===true);
 ok('alef forms compare equal',K.alef===true);
 ok('ta marbuta and ha compare equal',K.ta===true);
 ok('diacritics are dropped',K.hamza===true);
 ok('tatweel is dropped',K.tatweel===true);
 ok('a leading alef-lam is stripped',K.lam===true);
 ok('two different numbers stay different',K.numbers===true);
 ok('repeated spaces are collapsed',K.spaces===true);

 // a small bank of my own: two pairs share an answer, four answers are distinct
 const mk=(q,a)=>({q:q,ch:['خيار ألف','خيار باء','خيار جيم','خيار دال'],a:a,hint:'',ty:'',it:[],clues:['','',''],ex:'',imgs:[]});
 const run=async(tiers,rows)=>JSON.parse(await J(`(()=>{
   const mk=(q,a)=>({q:q,ch:['خيار ألف','خيار باء','خيار جيم','خيار دال'],a:a,hint:'',ty:'',it:[],clues:['','',''],ex:'',imgs:[]});
   const T=${JSON.stringify(tiers)};const tiers={};for(const k in T)tiers[k]=T[k].map(x=>mk(x[0],x[1]));
   S.bank=[0,1].map(()=>CATS.map(()=>Array(NRMAX).fill(null)));
   setRows(${rows});
   BB.snap={version:'test',cats:[{name:CATS[ACT()[0]],easy:tiers.easy,medium:tiers.medium,hard:tiers.hard}]};
   BB.msg='';bbApply();
   const c=ACT()[0];const cells=[];const seen=[];
   [0,1].forEach(t=>{for(let d=0;d<NR();d++){const q=S.bank[t][c][d];
     if(!q||!q.a)continue;cells.push({t:t,d:d,a:q.a,k:bbAnsKey(q.a)});
     if(q.alt&&q.alt.a)seen.push({t:t,d:d,alt:1,a:q.alt.a,k:bbAnsKey(q.alt.a)})}});
   const all=cells.concat(seen);
   const dup=all.filter((x,i)=>all.findIndex(y=>y.k===x.k)!==i).length;
   return JSON.stringify({cells:cells.length,alts:seen.length,dup:dup,msg:BB.msg})
 })()`));


 // one list per level; answers carry the level's name so two levels never share an answer by accident
 const tiered=(answers,per)=>{const o={};['easy','medium','hard'].forEach(k=>{o[k]=[];for(let i=0;i<per;i++)o[k].push(['سؤال '+k+' '+(i+1),answers[i%answers.length]+' '+k])});return o};
 // B: a roomy pool places distinct answers first, mains and alternates together
 const roomy=await run(tiered(['جواب ألف','جواب باء','جواب جيم','جواب دال','جواب هاء','جواب واو'],6),3);
 ok('a roomy pool fills every cell',roomy.cells===6&&roomy.alts===6);
 ok('a roomy pool places no two items with the same answer on one board',roomy.dup===0);

 // C: a starved pool (two distinct answers, like a verdict topic) still fills every cell
 const starved=await run(tiered(['جواب صح','جواب غلط'],6),3);
 ok('a starved pool fills every cell of its tier',starved.cells===6&&starved.alts===6);
 ok('a starved pool is allowed to repeat answers',starved.dup>0);

 // D2: a pair that crosses two topics is still kept apart
 const cross=JSON.parse(await J(`(()=>{
   const mk=(q,a)=>({q:q,ch:['خيار ألف','خيار باء','خيار جيم','خيار دال'],a:a,hint:'',ty:'',it:[],clues:['','',''],ex:'',imgs:[]});
   const c1=ACT()[0],c2=ACT()[1];
   const lv=(tag,shared)=>{const o={};['easy','medium','hard'].forEach((k,li)=>{
     const arr=['جواب مشترك','جواب ألف','جواب باء','جواب جيم','جواب دال','جواب هاء'].map((a,ii)=>mk('سؤال '+tag+' '+k+' '+(ii+1),(ii===0?shared:a)+' '+tag+' '+k));
     o[k]=arr});return o};
   const A=lv('أول','جواب مشترك'),B=lv('تاني','جواب مشترك');
   S.bank=[0,1].map(()=>CATS.map(()=>Array(NRMAX).fill(null)));
   setRows(3);
   BB.snap={version:'test',cats:[{name:CATS[c1],easy:A.easy,medium:A.medium,hard:A.hard},{name:CATS[c2],easy:B.easy,medium:B.medium,hard:B.hard}]};
   BB.msg='';bbApply();
   const all=[];
   [0,1].forEach(t=>[c1,c2].forEach(c=>{for(let d=0;d<NR();d++){const q=S.bank[t][c][d];
     if(q&&q.a)all.push({c:c,t:t,d:d,alt:0,k:bbAnsKey(q.a)});
     if(q&&q.alt&&q.alt.a)all.push({c:c,t:t,d:d,alt:1,k:bbAnsKey(q.alt.a)})}}));
   const shared=all.filter(x=>x.k===bbAnsKey('جواب مشترك')).length;
   const dup=all.filter((x,i)=>all.findIndex(y=>y.k===x.k)!==i).length;
   return JSON.stringify({placed:all.length,shared:shared,dup:dup})
 })()`));
 // 9.65: the promise is "at most once", not "exactly once". Each topic draws 4 of its 6 items, so a topic omits
 // any given item with probability C(5,4)/C(6,4) = 1/3, and both topics omit the shared one (1/3)^2 = 1/9 of the time.
 // Measured 2026-12-07 on this tree, 40 consecutive draws of exactly this setup: shared placed once 36 times, zero
 // times 4 times, twice never, and 0 duplicate answers on the board in all 40. The old assertion demanded exactly
 // once and was red at random forever; it is the draw behaving as designed, not a de-dupe defect.
 ok('a shared answer across two topics is placed at most once on the board',cross.shared<=1);
 ok('no answer repeats anywhere on a board with room',cross.dup===0&&cross.placed>=8);

 // D: the same pool with enough distinct answers does not repeat
 const mixed=await run(tiered(['جواب صح','جواب غلط','جواب جيم','جواب دال','جواب هاء','جواب واو','جواب زاي','جواب حاء'],8),3);
 ok('with enough distinct answers a board never repeats one',mixed.dup===0&&mixed.cells===6);

 ok('no page errors',await J("(window.__e||'')===''"));
 b.close();console.log(fails?'FAILED '+fails:'ANSWER DEDUPE ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t534 crashed: '+((e&&e.message)||e));const st=String((e&&e.stack)||'').split('\n').slice(0,8).join('\n');if(st)console.log(st);process.exit(1)});
