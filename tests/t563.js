// t563: the countdown must take the input. The playtester pressed an answer around the 3-2-1 count and the answer
// registered, so a family playing fast can score before the question is on screen. The overlay blocks the mouse by
// itself (this test checks that too), but two paths still reached the game: the keyboard shortcuts (Enter awards,
// Backspace/X marks wrong, and the key handler had no count guard), and the short stretch after the splash fades
// before the count starts, where no overlay is up at all. This test presses a real click and real keys while the
// count is up and proves nothing moved: score, turn and view are exactly as they were. With the count gone the same
// click must score, so it cannot pass by breaking the button.
// What it cannot prove: a real finger on a real phone, and any overlay other than the splash and the count.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(1056,660,process.argv[2],false);const J=b.ev;await sl(2500);
 await J("S.names=['فريق أ','فريق ب'];S.cfg=normCfg({cats:[0,1,2],rows:3});bbApply();S.view='setup';start();0");await sl(600);
 // pick a cell that is actually worth points, so the "did it score" assertions are about points and not a 0 row
 await J("S.turn=0;S.view='board';S.cur=null;(()=>{for(let j=0;j<6;j++){pick(0,j);if(pts()>0)return}throw new Error('no cell with points')})();render();0");await sl(300);
 ok('the picked question is worth points (pts='+await J("pts()")+')',(await J("pts()"))>0);
 const splashUp=await J("!!document.querySelector('.splash')");
 ok('the guard is on while the splash is up (countLocked='+await J("typeof countLocked==='function'?countLocked():'missing'")+')',splashUp&&(await J("typeof countLocked==='function'?countLocked():false"))===true);
 let beat=false;
 for(let i=0;i<40;i++){beat=await J("!!document.querySelector('.beat')");if(beat)break;await sl(150)}
 ok('the countdown overlay is on screen',beat===true);
 const box=JSON.parse(await J("(()=>{const e=document.querySelector('.btns.act .ok');if(!e)return JSON.stringify({n:0});const r=e.getBoundingClientRect();const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);const t=document.elementFromPoint(x,y);return JSON.stringify({n:1,x:x,y:y,top:t?String(t.className||t.tagName):''})})()"));
 ok('the correct-answer button is on screen under the countdown ('+JSON.stringify(box)+')',box.n===1);
 // only the judging state, never the timer: S.cur.left ticks every second and would make the comparison flap
 const snap=()=>J("JSON.stringify({score:JSON.stringify(S.score),turn:S.turn,view:S.view,stage:S.cur?S.cur.stage:-1,chal:S.cur?+!!S.cur.chal:-1,ans:S.cur?+!!S.cur.ans:-1,hist:S.hist.length})");
 const before=await snap();
 const click=async(x,y)=>{await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x:x,y:y,button:'left',clickCount:1});
  await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:x,y:y,button:'left',clickCount:1});await sl(350)};
 const key=async(k,code,vk)=>{await b.send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code:code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk});
  await b.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk});await sl(350)};
 await click(box.x,box.y);
 ok('a click on the answer button during the count records nothing ('+await snap()+')',(await snap())===before);
 ok('Enter during the count records nothing',(await (async()=>{await key('Enter','Enter',13);return snap()})())===before);
 ok('Backspace during the count records nothing',(await (async()=>{await key('Backspace','Backspace',8);return snap()})())===before);
 ok('x during the count records nothing',(await (async()=>{await key('x','KeyX',88);return snap()})())===before);
 for(let i=0;i<40;i++){if(!(await J("!!document.querySelector('.beat')")))break;await sl(150)}
 await sl(300);
 ok('the guard is off once the count is over (countLocked='+await J("typeof countLocked==='function'?countLocked():'missing'")+')',(await J("typeof countLocked==='function'?countLocked():true"))===false);
 const box2=JSON.parse(await J("(()=>{const e=document.querySelector('.btns.act .ok');if(!e)return JSON.stringify({n:0});const r=e.getBoundingClientRect();return JSON.stringify({n:1,x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)})})()"));
 ok('the question is still playable after the count',box2.n===1);
 if(box2.n===1)await click(box2.x,box2.y);
 const after=JSON.parse(await snap());
 ok('after the count the same click does score ('+JSON.stringify(after)+')',after.score!=='[0,0]');
 b.close();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)
})();
