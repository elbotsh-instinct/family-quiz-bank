const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';
(async()=>{const W=+process.argv[3]||1280,H=+process.argv[4]||800;const b=await launch(W,H,process.argv[2],W<800);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};sample();miniOpen();0");
const st=()=>J("JSON.stringify({g:M.g,ph:M.t&&M.t.phase,sc:M.sc,got:M.t&&M.t.got,e:window.__e})");
const clip=()=>J("(()=>{const bad=[...document.querySelectorAll('#mini *')].filter(e=>e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible'&&e.clientWidth>0).length;return bad})()");
// WHO
await J("MF.go('who');M.t.secs=2;0");console.log('who ready',await st());await b.shot(SD+'/shots/mn_who_ready.png');
await J("MF.whostart()");console.log('who play',await J("M.t.phase+' word='+(M.t.cur?'yes':'NO')"));
await J("MF.whook();MF.whook();MF.whoskip();MF.whook()");await b.shot(SD+'/shots/mn_who_play.png');
await sl(2600);console.log('who sum (timer ended)',await st());
await J("MF.whonext()");console.log('team2 ready',await J("M.t.phase+' ri='+M.t.ri"));
await J("MF.whostart()");await J("MF.whook()");await sl(2600);await J("MF.whonext()");console.log('who end',await st());await b.shot(SD+'/shots/mn_who_end.png');
console.log('who clip',await clip());
// BUS untimed
await J("MF.go('bus')");await J("MF.busstart()");console.log('bus play letter',await J("M.t.letter"));await J("MF.busstop()");
await J("MF.bussc(0,0);MF.bussc(0,0);MF.bussc(1,1);MF.bussc(2,1)");console.log('bus score',await J("JSON.stringify(M.t.sc)"));await b.shot(SD+'/shots/mn_bus_score.png');
await J("MF.busdone()");console.log('bus end',await st());
// BUS timed
await J("MF.go('bus');MF.bustimed(1);M.t.secs=2;MF.busstart()");await sl(2700);console.log('bus timed auto-stop',await J("M.t.phase"));await J("MF.busdone()");console.log('bus timed end',await st());
console.log('bus clip',await clip());
// reward box
console.log('reward box shown',await J("document.body.innerText.includes('+10')"));
console.log('errors',await J("window.__e"));
b.close()})();
