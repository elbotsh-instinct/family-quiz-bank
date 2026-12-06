// A game saved by 9.53 or earlier has no fmt, no g and no ses. It must come back as the question board, with the
// same score, the same used tiles, and a board that still plays. This is the gate that protects the family's saved games.
const {launch}=require('./cdp.js');const waitFor=require('./waitfor.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1200);
 let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
 await J("window.__skipCount=1;sample();S.names=['فريق الصقور','فريق النمور'];start();0");await sl(300);
 await J("(()=>{pick(0,0);award();pick(1,1);award();pick(2,0);return 1})()");await sl(300);
 const before=JSON.parse(await J("JSON.stringify({v:S.view,sc:S.score,turn:S.turn,used:S.used,names:S.names,log:S.log.length})"));
 ok('a game is under way before the save',before.v==='q'&&before.sc[0]+before.sc[1]>0);
 // write the save the way 9.53 did: no fmt, no g, no ses
 await J("(()=>{save();const o=JSON.parse(localStorage.getItem(SK));delete o.fmt;delete o.g;delete o.ses;localStorage.setItem(SK,JSON.stringify(o));return 1})()");
 ok('the old save really has no fmt',await J("(()=>{const o=JSON.parse(localStorage.getItem(SK));return !('fmt' in o)&&!('g' in o)&&!('ses' in o)})()"));
 // the old page would write its own state back on the way out and hide the test: freeze storage first
 await J("(()=>{Storage.prototype.setItem=function(){};return 1})()");
 await b.send('Page.reload');await sl(1800);
 for(let i=0;i<30&&!(await J("typeof S!=='undefined'&&!!S.names"));i++)await sl(200);
 const after=JSON.parse(await J("JSON.stringify({v:S.view,sc:S.score,turn:S.turn,used:S.used,names:S.names,log:S.log.length,fmt:S.fmt})"));
 ok('fmt comes back as board',after.fmt==='board');
 ok('score, turn, used tiles, names and log are the same',JSON.stringify(after.sc)===JSON.stringify(before.sc)&&after.turn===before.turn&&JSON.stringify(after.used)===JSON.stringify(before.used)&&JSON.stringify(after.names)===JSON.stringify(before.names)&&after.log===before.log);
 ok('the view is a real board view and it drew',after.v===before.v&&await J("!!document.querySelector('#app .qv,#app .board,#app .qs,#app [class]')"));
 ok('the mode shell says it is live and busy',await J("FQ.modes.busy()===true&&FQ.modes.cur().id==='board'"));
 // it still plays to the end
 await J("window.__skipCount=1;SPL=0;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};0");
 let n=0;while(await J("S.view")!=='over'&&n<80){await J("(()=>{if(S.view==='q'){award();return}for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[S.turn][c][d]){pick(c,d);return}})()");n++}
 ok('the resumed game plays to the result screen',await J("S.view")==='over');
 // the row is written by the mode's tick after the result screen appears, so wait for it instead of reading
 // once: on a slower machine the read lands before the write. Wait for the first row, then sit still long
 // enough that a second write would have landed, so "written once" still means something.
 ok('one history row, written once, tagged board',await waitFor(J,"HIST.length>=1","HIST.length===1&&HIST[0].f==='board'&&S.hsv===1"));
 ok('no errors on the way',(await J("window.__e"))==='');
 b.close();console.log(fails?'T544 FAILED '+fails:'SAVED GAME 9.53 ALL PASSED');process.exit(fails?1:0)})();
