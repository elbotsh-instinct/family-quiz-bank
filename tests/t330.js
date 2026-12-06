const {launch}=require('./cdp.js');const waitFor=require('./waitfor.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
const b=await launch(1280,900,process.argv[2],true);const J=b.ev;await sl(1500);
await J("window.__e='';window.onerror=(m)=>{window.__e+=m+';'};HIST.length=0;sample();S.names=['فريق الصقور','فريق النمور'];start();0");await sl(500);
// 1 history
await J("S.view='board';S.score=[100,100];snap();S.view='over';S.hsv=0;render();0");await waitFor(J,"HIST.length>=1","1");
console.log('1a pushed',await J("HIST.length+' w='+HIST[0].w+' hsv='+S.hsv"));
await J("tieWin(0);0");console.log('1b tiebreak',await J("'w='+HIST[0].w+' s='+HIST[0].s+' n='+HIST.length"));
await J("undo();0");console.log('1c undo tiebreak',await J("S.view+' w='+HIST[0].w+' s='+HIST[0].s+' n='+HIST.length"));
await J("undo();0");console.log('1d undo to board',await J("S.view+' n='+HIST.length+' hsv='+S.hsv"));
await J("S.view='over';render();0");await waitFor(J,"S.hsv===1","1");console.log('1e again over',await J("HIST.length+' hsv='+S.hsv"));
// 2 display answer
await J("start();0");await sl(300);
await J("window.__m=[];pub=function(m){window.__m.push(m)};0");
await J("pick(0,0);0");await sl(400);
console.log('2a before',await J("(()=>{const m=window.__m.filter(x=>x.type=='state').pop();const q=m.S.bank[S.cur.team][S.cur.cat][S.cur.d];return JSON.stringify({a:q.a,ex:q.ex,real:!!S.bank[S.cur.team][S.cur.cat][S.cur.d].a})})()"));
await J("S.cur.ans=true;render();0");await sl(300);
console.log('2b after reveal',await J("(()=>{const m=window.__m.filter(x=>x.type=='state').pop();const q=m.S.bank[S.cur.team][S.cur.cat][S.cur.d];return JSON.stringify({a:q.a&&q.a.length>0})})()"));
// 3 pic
await J("document.body.insertAdjacentHTML('beforeend','<img id=pp alt=\"علم مصر\">');picErr(document.getElementById('pp'));0");
console.log('3 pic',await J("document.querySelector('.nopic').textContent"));
// 4 key repeat
const s0=await J("JSON.stringify(S.score)");
await J("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',repeat:true}));0");await sl(300);
console.log('4 repeat ignored',s0===await J("JSON.stringify(S.score)"));
// 5 timer zero
await J("tmr.left=0;paintTimer();0");console.log('5 zero class',await J("document.getElementById('tw').className+' tz='+!!document.getElementById('tz')"));
// 3b throttle
await J("window.__w=0;const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.__w++;return o.apply(this,arguments)};tmr.left=30;for(let i=0;i<10;i++){tmr.left--;keepLeft()};0");
console.log('6 saves in 10 ticks',await J("window.__w"));
console.log('errors',await J("window.__e"));
b.close()})();
