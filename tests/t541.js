// Migration of the old text-keyed seen store onto real question ids (9.54). The seeded test in t540 proves the
// logic; this one proves it on a real bank file with real ids, whatever page it is pointed at.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 // 1099: the bank is a file now, and a file:// page cannot fetch one. The gate exports FQ_PAGE_URL, the page served
 // over http from the built directory.
 const b=await launch(1280,800,(process.env.FQ_PAGE_URL||process.argv[2]),false);const J=b.ev;await sl(1500);
 const r=await J(`(async()=>{try{
   // 1099: the bank is a file now; the page's embed carries its version and nothing else. Seed from the same file the
   // app fetches, which is the bank this page actually plays.
   const raw=await (await fetch('bank.json',{cache:'no-store'})).json();
   S.bank=[0,1].map(()=>raw.cats.map(c=>['easy','medium','hard'].flatMap(t=>(c[t]||[]).map(FQ.normQ))));
   const seeded=[]; let ci=0;
   for(const c of S.bank[0]){ let d=0; for(const q of c){ if(q&&q.id&&d%5===0) seeded.push([String(ci),q]); d++; } ci++; }
   localStorage.removeItem('fqeseenmig'); SEEN={}; SEEN2={};
   seeded.forEach(([c,q])=>{ SEEN[seenTextKey(c,q)]=1; });
   seenMigrate();
   const hit=seeded.filter(([c,q])=>SEEN2['id:'+q.id]).length;
   const noid=S.bank[0].flat().filter(q=>q&&q.q&&!q.id).length;
   return JSON.stringify({seeded:seeded.length,hit:hit,ids:Object.keys(SEEN2).length,noid:noid});
 }catch(e){return 'ERR '+e.message}})()`);
 if(r.startsWith('ERR')){ok('migration ran ('+r+')',false);}
 else{const R=JSON.parse(r);
  ok('every seeded old key landed on its question id ('+R.hit+' of '+R.seeded+')',R.seeded>50&&R.hit===R.seeded);
  ok('no question in the bank is missing an id ('+R.noid+' without)',R.noid===0);}
 ok('no page errors',(await J("window.__e||''"))==='');
 console.log(fails?('MIGRATION 954 FAILED '+fails):'MIGRATION 954 ALL PASSED');
 b.close();process.exit(fails?1:0);
})();
