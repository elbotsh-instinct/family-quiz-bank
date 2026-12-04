const {launch}=require('./cdp.js');
(async()=>{const b=await launch(1280,800,process.argv[2],true);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};miniOpen();0");
const st=()=>J("JSON.stringify({g:M.g,ph:M.t&&M.t.phase,sc:M.sc,e:window.__e})");
await b.shot('/downloads/shots/mn_menu.png');
const touch=async(pts)=>{await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts.map((p,i)=>({x:p[0],y:p[1],id:i+1}))});await sl(40);await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
const center=sel=>J(`(()=>{const e=[...document.querySelectorAll('#mini ${sel}')].filter(x=>!x.disabled);return JSON.stringify(e.map(x=>{const r=x.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2),x.textContent.trim()]}))})()`).then(JSON.parse);
// BID
await J("MF.go('bid')");let t=J("M.t.turn");const turn=await J("M.t.turn");
let bs=await center('.mbtn');console.log('bid buttons',JSON.stringify(bs.map(x=>x[2])));
// tap on the active side +1 via touch
const side0=await center('.s0 .mbtn'),side1=await center('.s1 .mbtn');
console.log('active',turn,side0.length,side1.length);
const act=turn===0?side0:side1;await touch([[act[0][0],act[0][1]]]);console.log('after +1',await J("M.t.bid+' turn '+M.t.turn"));
// simultaneous touches both sides: only the active side's enabled button should act
const s0=await center('.s0 .mbtn'),s1=await center('.s1 .mbtn');
await touch([[ (s0[0]||[0,0])[0],(s0[0]||[0,0])[1]],[(s1[0]||[0,0])[0],(s1[0]||[0,0])[1]]]);console.log('simul',await J("M.t.bid+' turn '+M.t.turn"));
await J("MF.bidup(M.t.turn,2)");await J("MF.bidpass(M.t.turn)");console.log('named',await J("M.t.phase+' bidder '+M.t.bidder+' bid '+M.t.bid"));await b.shot('/downloads/shots/mn_bid.png');
await J("MF.bidres(0)");console.log('res',await J("M.t.phase+' w '+M.t.w+' sc '+M.sc"));
// MARA
await J("MF.go('mara');MF.tstart()");await sl(100);await J("MF.tsay(M.t.turn);MF.tsay(M.t.turn)");console.log('mara',await J("M.t.count+' '+M.t.phase"));await b.shot('/downloads/shots/mn_mara.png');
await J("MF.tbad()");console.log('mara end',await st());
// timeout
await J("MF.go('mara');MF.tstart()");await sl(10600);console.log('mara timeout',await st());
// CHAIN
await J("MF.go('chain');MF.tstart();MF.tword('مدرسة')");console.log('chain letter',await J("M.t.letter"));await b.shot('/downloads/shots/mn_chain.png');await J("MF.tbad()");
// BUZZ with real simultaneous touches
await J("MF.go('buzz');MF.bnext()");await sl(2200);
console.log('buzz phase',await J("M.t.phase"));
for(let i=0;i<20&&await J("M.t.phase")!=='armed';i++)await sl(200);
console.log('armed',await J("M.t.phase"));await b.shot('/downloads/shots/mn_buzz.png');
const b0=await center('.s0 .mbtn'),b1=await center('.s1 .mbtn');
await touch([[b0[0][0],b0[0][1]],[b1[0][0],b1[0][1]]]);console.log('simul buzz',await J("M.t.phase+' buzzer '+M.t.buzzer"));
await J("MF.bres(0)");console.log('second',await J("M.t.phase+' buzzer '+M.t.buzzer+' second '+M.t.second"));await J("MF.bres(1)");console.log('r',await J("JSON.stringify(M.t.r)+M.t.phase"));
// early tap
await J("MF.bnext()");await sl(300);const e0=await center('.s0 .mbtn');await touch([[e0[0][0],e0[0][1]]]);console.log('early',await J("JSON.stringify(M.t.locked)+M.t.phase"));
for(let i=0;i<25&&await J("M.t.phase")!=='armed';i++)await sl(200);
const e1=await center('.s0 .mbtn');console.log('locked btn disabled',e1.length);
await J("MF.bbuzz(0);MF.bbuzz(1)");console.log('locked can\'t buzz',await J("M.t.buzzer"));
// first to 3
await J("MF.bres(1);while(M.t.phase!=='end'){MF.bnext();M.t.phase='answer';M.t.buzzer=1;MF.bres(1)}");console.log('buzz end',await st());
// TF
await J("MF.go('tf');MF.fstart()");const ans=await J("TFS[M.t.idx[0]][1]");
const t0=await center('.s0 .mbtn'),t1=await center('.s1 .mbtn');console.log('tf btns',t0.map(x=>x[2]),t1.map(x=>x[2]));
await b.shot('/downloads/shots/mn_tf.png');
// simultaneous: player0 taps correct, player1 taps correct at same time
const cor=(arr)=>arr[ans?0:1];
await touch([[cor(t0)[0],cor(t0)[1]],[cor(t1)[0],cor(t1)[1]]]);console.log('simul tf',await J("JSON.stringify(M.t.s)+M.t.phase"));
await sl(1700);
// wrong tap penalty
const w0=await center('.s0 .mbtn');const ans2=await J("TFS[M.t.idx[M.t.i]][1]");await touch([[w0[ans2?1:0][0],w0[ans2?1:0][1]]]);console.log('wrong',await J("JSON.stringify(M.t.s)+JSON.stringify(M.t.locked)"));
await J("while(M.t.phase!=='end'){if(M.t.phase==='play')MF.fans(1,TFS[M.t.idx[M.t.i]][1]);else{clearTimeout(M.to);mTfNext()}}");console.log('tf end',await st());await b.shot('/downloads/shots/mn_end.png');
// mute check + flip
await J("CFG.mute=true;MF.flip();MF.go('tf');MF.fstart()");await b.shot('/downloads/shots/mn_flip.png');
console.log('final',await st());
b.close()})();
