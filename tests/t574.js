// The spread fills a short cell by widening the search, and refuses the whole board instead of writing one with
// a hole in it (9.70). What this proves, case by case:
//   1. two questions that share one picture, two cells: the board fills, the second cell is served the shared
//      picture, and exactly one line goes to the diagnostics log (BB.log / window.__bbLog) with step 'c'. The
//      log never reaches the message on screen.
//   2. one question in the level the cell belongs to and one in a different level of the same topic, two cells:
//      the second cell is borrowed from the other level (step 'd') and the board fills. This is the backfill.
//   3. one question and two cells with nothing to borrow: the board is refused. The old board is left exactly as
//      it was, the message names the topic, the level, what was available and what was needed, and the counters
//      say one cell filled of two.
// What it cannot prove: that the refusal message is pleasant Arabic to a native reader, and that a real bank is
// never starved (that is t534, t549 and the real-bank runs).
// The plants are source-level, because the cascade lives inside bbApply and has no seam a page can patch:
//   nobackfill       delete the two borrow loops                     -> case 2 fails (refusal, not a filled cell)
//   nopicturerelax   delete the step 'c' block                       -> case 1 fails (refusal, not a filled cell)
//   norefuse         write the board before the refusal returns      -> case 3 fails (the marker board is gone)
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
 await J("window.__e='';window.onerror=m=>{window.__e+=m+';'};window.__skipCount=1;0");await sl(300);

 const MK="const mk=(q,a,imgs)=>({q:q,ch:['خيار ألف','خيار باء','خيار جيم','خيار دال'],a:a,hint:'',ty:'',it:[],clues:['','',''],ex:'',imgs:imgs||[]});";
 const SETUP=`S.bank=[0,1].map(()=>CATS.map(()=>Array(NRMAX).fill(null)));setRows(1);
   PIC.idx={p1:'x1.png',p2:'x2.png',p3:'x3.png'};
   S.cfg=normCfg({cats:[0],rows:1});`;

 // 1. one shared picture, two cells
 const one=JSON.parse(await J(`(()=>{${MK}${SETUP}
   BB.snap={version:'test',cats:[{name:CATS[0],easy:[mk('سؤال أول','جواب ألف',['p1']),mk('سؤال تاني','جواب باء',['p1'])],medium:[],hard:[]}]};
   BB.msg='';bbApply();
   const a=S.bank[0][0][0],c=S.bank[1][0][0];
   const log=(window.__bbLog||[]);
   return JSON.stringify({ok:BB.ok,msg:BB.msg,cells:(a?1:0)+(c?1:0),
     pics:[a&&a.imgs&&a.imgs[0],c&&c.imgs&&c.imgs[0]],
     log:log.length,steps:log.map(x=>x.step),count:BB.count,
     msgHasLog:/borrowed|already on the board/.test(BB.msg||'')})})()`));
 ok('two cells sharing one picture still fill the board',one.ok===true&&one.cells===2);
 ok('the second cell is served the shared picture (the picture rule is relaxed, not the cell emptied)',one.pics[0]==='p1'&&one.pics[1]==='p1');
 ok('exactly one relaxation is logged, and it is the picture step',one.log===1&&one.steps[0]==='c');
 ok('the diagnostics log never appears in the message on screen',one.msgHasLog===false);

 // 2. the cell borrows from another level of the same topic
 const back=JSON.parse(await J(`(()=>{${MK}${SETUP}
   BB.snap={version:'test',cats:[{name:CATS[0],easy:[mk('سؤال سهل','جواب ألف',['p1'])],medium:[mk('سؤال متوسط','جواب باء',['p2'])],hard:[]}]};
   BB.msg='';bbApply();
   const a=S.bank[0][0][0],c=S.bank[1][0][0];
   const log=(window.__bbLog||[]);
   return JSON.stringify({ok:BB.ok,cells:(a?1:0)+(c?1:0),texts:[a&&a.q,c&&c.q],
     log:log.length,steps:log.map(x=>x.step),used:log.map(x=>x.used),count:BB.count})})()`));
 ok('a cell with an empty level is borrowed from another level and the board fills',back.ok===true&&back.cells===2);
 ok('the borrowed question is the other level\'s, not an empty cell',back.texts.indexOf('سؤال متوسط')>=0);
 ok('the borrow is logged once as step d and names the level it came from',back.log===1&&back.steps[0]==='d'&&String(back.used[0]).length>0);

 // 3. starved below the cascade: refuse, keep the old board, name the numbers
 const starve=JSON.parse(await J(`(()=>{${MK}${SETUP}
   S.bank[0][0][0]=mk('علامة قديمة','جواب قديم',[]);
   BB.snap={version:'test',cats:[{name:CATS[0],easy:[mk('سؤال وحيد','جواب ألف',['p1'])],medium:[],hard:[]}]};
   BB.msg='';bbApply();
   const kept=S.bank[0][0][0]&&S.bank[0][0][0].q;
   const c=S.bank[1][0][0];
   return JSON.stringify({ok:BB.ok,msg:BB.msg,kept:kept,secondFilled:!!(c&&c.a),
     count:BB.count,hasLog:Array.isArray(window.__bbLog),logLen:(window.__bbLog||[]).length})})()`));
 ok('a pool below the cascade refuses the board instead of writing a hole',starve.ok===false);
 ok('the old board is left exactly as it was',starve.kept==='علامة قديمة'&&starve.secondFilled===false);
 ok('the refusal names the topic, the level, what was available and what was needed',
    /المتاح 0 والمطلوب 1/.test(starve.msg||'')&&/دين/.test(starve.msg||''));
 ok('the counters say one cell filled of two',starve.count&&starve.count.cellsNeeded===2&&starve.count.cellsFilled===1);
 ok('the diagnostics log exists as an array even on a refusal',starve.hasLog===true);

 ok('no page errors',await J("(window.__e||'')===''"));
 b.close();console.log(fails?'SPREAD REFUSAL FAILED '+fails:'SPREAD REFUSAL ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t574 crashed: '+((e&&e.message)||e));process.exit(1)});
