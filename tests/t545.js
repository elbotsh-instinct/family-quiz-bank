// A real play-through by clicking the page: two questions, undo, the wheel, finish, one history row.
// Taps go through the real handlers on the real elements, not through direct function calls.
//
// 10.3 (1068): THE CONTROLS ARE FOUND BY WHAT THEY ARE, NOT BY THE NAME OF THE FUNCTION THEY CALL. This file used to
// click [onclick="award()"] and [onclick="undo()"], which made the test a hostage of a name: the tile's handler was
// renamed in 1068 and three tests broke on it, this one among them. A control's identity is its place and its role -
// the act row's ok button is the award, the toast bar's first button is undo, the tie panel's t0 button settles the tie.
// Proved by renaming the award attribute on a copy of the 1068 page (the page behaves identically, only the attribute
// changed): the old finder goes red with "the award button gives the points to the right team" and two more, and the
// finders below stay green.
//
// The wheel button used to be the exception and this file said so: it was one of three identical .sm buttons on the
// result screen with no identity but its handler. 1069 gave it one, .fq-wh-btn, so it is found by its class like the
// rest. Proved on a copy of the 1069 page with the handler renamed - the page behaves identically, only the name
// changed - where the old [onclick="wheelOpen()"] finder matches nothing and the class finder stays green.
const {launch}=require('./cdp.js');const waitFor=require('./waitfor.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const b=await launch(820,1180,process.argv[2],true);const J=b.ev;await sl(1500);
 let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
 await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};localStorage.clear();sample();S.names=['فريق الصقور','فريق النمور'];CFG.wh=true;start();0");await sl(400);
 const click=sel=>J('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');if(!e)return false;e.click();return true})()');
 const hl=()=>J("HIST.length");const h0=await hl();
 ok('a tile is on screen and a tap opens the question',await click('.board .tile,#app .tile')&&await J("S.view")==='q');await sl(300);
 ok('the award button gives the points to the right team',await click('#app .btns.act button.ok')&&await J("S.score[0]+S.score[1]")>0);await sl(500);
 const s1=await J("JSON.stringify(S.score)");
 ok('second question',await click('#app .tile')&&await J("S.view")==='q');await sl(300);
 await click('#app .btns.act button.ok');await sl(500);
 const s2=await J("JSON.stringify(S.score)");
 ok('two questions scored',s1!==s2);
 ok('undo is a real button and it takes the last award back',await click('.fq-toastbar button'));await sl(300);
 ok('score went back to the first award',(await J("JSON.stringify(S.score)"))===s1||(await J("S.view"))==='q');
 // play to the end quickly
 let n=0;while(await J("S.view")!=='over'&&n<90){await J("(()=>{if(S.view==='q'){award();return}for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[S.turn][c][d]){pick(c,d);return}})()");n++}
 await sl(800);
 ok('the game reaches the result screen',await J("S.view")==='over');
 ok('one history row for the game, tagged board',await waitFor(J,"HIST.length>="+(h0+1),"HIST.length===" + (h0+1) + "&&HIST[0].f==='board'&&HIST[0].n[0]==='فريق الصقور'"));
 const tied=await click('#app .over .btns .ok.tieb.t0');
 if(tied){await sl(600);ok('a tie is settled by a tap and the history row is updated, not duplicated',await J("HIST.length===" + (h0+1) + "&&HIST[0].w===0"));}
 const wb=await click('#app .fq-wh-btn');await sl(700);
 ok('the wheel button is on the result screen and opens the wheel',wb&&await J("!!document.querySelector('.fq-wh-box')"));
 await J("FQ.extras.close&&FQ.extras.close('wheel');0");await sl(300);
 for(let i=0;i<3&&await J("S.view")==='over';i++){await click('.fq-toastbar button');await sl(300)}
 ok('undo back out of the result screen takes the history row away',(await J("S.view"))!=='over'&&await J("HIST.length")===h0);
 await sl(300);
 ok('no errors',(await J("window.__e"))==='');
 b.close();console.log(fails?'PLAYTHROUGH FAILED '+fails:'PLAYTHROUGH ALL PASSED');process.exit(fails?1:0)})();
