const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));const b=await launch(390,844,process.argv[2],true);const J=b.ev;await sl(1500);
await J("window.__e='';window.onerror=(m)=>{window.__e+=m+';'};localStorage.removeItem('fqemseen');MSEEN={};sample();miniOpen();0");
// tf: 6 games x 10 of TFS.length: no repeat until exhausted
const n=await J("TFS.length");const seen=new Set();let dup=0,games=Math.floor(n/10);
for(let g=0;g<games;g++){await J("MF.go('tf')");const idx=JSON.parse(await J("JSON.stringify(M.t.idx)"));idx.forEach(i=>{if(seen.has(i))dup++;seen.add(i)})}
console.log('tf pool',n,'games',games,'dups',dup,'unique',seen.size);
await J("MF.go('tf')");console.log('tf after exhaust still 10',await J("M.t.idx.length"));
// buzz questions no repeat within pool
const mq=await J("MQS.length");const bs=new Set();let bd=0;for(let i=0;i<mq;i++){await J("MF.go('buzz');MF.bnext()");const q=await J("MQS.indexOf(M.t.q)");if(bs.has(q))bd++;bs.add(q)}
console.log('buzz pool',mq,'dups',bd);
// who: words unused first
await J("MF.go('who');MF.whostart()");const w1=await J("M.t.cur");await J("MF.whook();MF.whook();MF.whook()");
await J("MSEEN={};localStorage.removeItem('fqemseen');MF.go('who');MF.whostart();MF.whook();MF.whook();MF.whook();MF.whook();0");
await J("MF.go('who')");console.log('who ordering: first 4 words unused', await J("(()=>{const u=MSEEN['who:'+WHOW.length]||[];const f=M.t.words.slice(0,4).map(w=>WHOW.indexOf(w));return f.every(i=>!u.includes(i))})()"));
console.log('persisted',await J("!!localStorage.getItem('fqemseen')"));
console.log('in backup keys',await J("BKKEYS().includes('fqemseen')"));
// result line
await J("S.names=['فريق 1','فريق 2'];MF.go('bus');MF.busstart();MF.busstop();MF.bussc(0,0);MF.busdone()");
console.log('msg',await J("JSON.stringify(M.t.msg)"));await sl(300);
await J("MF.go('bus');MF.busstart();MF.busstop();0");await sl(300);await b.shot(SD+'/bus_score_phone_95.png');
console.log('bus layout fits',await J("(()=>{const g=document.querySelector('.busg').getBoundingClientRect();const btn=document.querySelector('.mbs .mbtn').getBoundingClientRect();return Math.round(btn.bottom)+'<='+innerHeight+' '+(btn.bottom<=innerHeight)})()"));
console.log('bus cell tap size',await J("(()=>{const r=document.querySelector('.bs').getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)})()"));
console.log('errors',await J("window.__e"));b.close()})();
