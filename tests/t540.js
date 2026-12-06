// The seen store (9.54). What this proves: the question id travels through normQ, history is keyed by id and
// records count and misses, a starved pool is ordered by least-recently-seen instead of being wiped, the old
// text store migrates to ids once, and an id that has left the bank for 60 days is pruned.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
 ok('normQ carries the id',await J("(()=>{const q=FQ.normQ({id:'c01-0001',q:'x',a:'y'});return q.id==='c01-0001'})()")===true);
 ok('normQ carries the alt id too',await J("(()=>{const q=FQ.normQ({id:'a1',q:'x',a:'y',alt:{id:'a2',q:'z',a:'w'}});return !!(q.alt&&q.alt.id==='a2')})()")===true);
 const mark=await J("(()=>{try{localStorage.removeItem('fqeseen2');SEEN2={};const q={id:'t-1',q:'zzz',a:'1'};seenMark('c',q,true);seenMark('c',q,false);const r=SEEN2['id:t-1'];return JSON.stringify({k:Object.keys(SEEN2),rec:r})}catch(e){return 'ERR '+e.message}})()");
 const M=JSON.parse(mark.startsWith('ERR')?'{"k":[]}':mark);
 ok('history is keyed by id and records count and misses ('+mark+')',M.k[0]==='id:t-1'&&M.rec[1]===2&&M.rec[2]===1);
 const ord=await J(`(()=>{try{
   SEEN2={};
   const pool=[{id:'p1',q:'a',a:'1'},{id:'p2',q:'b',a:'2'},{id:'p3',q:'c',a:'3'}];
   SEEN2['id:p1']=[Date.now()-3000,1,0]; SEEN2['id:p2']=[Date.now()-1000,1,0];
   const out=seenOrder('c',pool).map(x=>x.id);
   const kept=Object.keys(SEEN2).length;
   return JSON.stringify({out:out,kept:kept});
 }catch(e){return 'ERR '+e.message}})()`);
 const O=JSON.parse(ord.startsWith('ERR')?'{"out":[]}':ord);
 ok('unseen first, then the oldest seen, and nothing is wiped ('+ord+')',O.out[0]==='p3'&&O.out[1]==='p1'&&O.out[2]==='p2'&&O.kept===2);
 const mig=await J(`(()=>{try{
   const q0=FQ.normQ({id:'mig-1',q:'نص تجريبي',a:'1'});
   S.bank[0][0][0]=q0;
   localStorage.removeItem('fqeseenmig'); SEEN={}; SEEN2={};
   SEEN[seenTextKey('0',q0)]=1;
   seenMigrate();
   const got=Object.keys(SEEN2).filter(k=>k==='id:mig-1').length;
   seenMigrate();
   const twice=Object.keys(SEEN2).length;
   return JSON.stringify({got:got,twice:twice,flag:localStorage.getItem('fqeseenmig'),backup:Object.keys(SEEN).length});
 }catch(e){return 'ERR '+e.message}})()`);
 const G=JSON.parse(mig.startsWith('ERR')?'{"got":0}':mig);
 ok('an old text key migrates to the question id once, backup kept ('+mig+')',G.got===1&&G.flag==='1'&&G.twice===1&&G.backup>=1);
 const prune=await J(`(()=>{try{
   const keepId='keep-1';
   S.bank[0][0][0]=FQ.normQ({id:keepId,q:'نص تجريبي',a:'1'});
   SEEN2={}; localStorage.removeItem('fqeseenprune');
   SEEN2['id:gone-forever']=[Date.now()-70*86400e3,1,0];
   if(keepId) SEEN2['id:'+keepId]=[Date.now()-70*86400e3,1,0];
   SEEN2['id:new-one']=[Date.now(),1,0];
   seenPrune();
   const ks=Object.keys(SEEN2);
   return JSON.stringify({keepId:keepId,ks:ks,hasGone:ks.indexOf('id:gone-forever')>=0,hasKeep:!!keepId&&ks.indexOf('id:'+keepId)>=0,hasNew:ks.indexOf('id:new-one')>=0});
 }catch(e){return 'ERR '+e.message}})()`);
 const P=JSON.parse(prune.startsWith('ERR')?'{"hasGone":true}':prune);
 ok('an id absent from the bank for 60 days is pruned, a present one and a fresh one stay ('+prune+')',P.hasGone===false&&P.hasKeep===true&&P.hasNew===true);
 ok('no page errors',(await J("window.__e||''"))==='');
 console.log(fails?('SEEN 954 FAILED '+fails):'SEEN 954 ALL PASSED');
 b.close();process.exit(fails?1:0);
})();
