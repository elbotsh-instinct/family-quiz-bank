// Measures the board-level answer de-dupe on the real embedded bank: how many boards still carry a
// repeated answer, and where. Prints counts and category names only, never question or answer text.
const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
 for(const [rows,allCats] of [[3,0],[7,0],[3,1],[7,1]]){
  const out=await J(`(()=>{
    let emb=null;try{emb=JSON.parse(document.getElementById('bbemb').textContent)}catch(e){}
    if(!emb)return JSON.stringify({err:'no embedded bank'});
    S.bank=[0,1].map(()=>CATS.map(()=>Array(NRMAX).fill(null)));
    setRows(${rows});
    if(${allCats})CATS.forEach((_,i)=>{if(!ACT().includes(i))togCat(i,true)});
    BB.snap=emb;BB.msg='';bbApply();
    const boards={0:0,1:0};const bad=[];const byCat={};
    [0,1].forEach(t=>{
      const all=[];
      ACT().forEach(c=>{for(let d=0;d<NR();d++){const q=S.bank[t][c][d];
        if(q&&q.a)all.push({c:CATS[c],k:bbAnsKey(q.a),alt:0});
        if(q&&q.alt&&q.alt.a)all.push({c:CATS[c],k:bbAnsKey(q.alt.a),alt:1})}});
      boards[t]=all.length;
      const seen={};let dup=0;
      all.forEach(x=>{if(seen[x.k]){dup++;byCat[x.c]=(byCat[x.c]||0)+1}else seen[x.k]=1});
      if(dup)bad.push({t:t,dup:dup});
    });
    return JSON.stringify({rows:${rows},cats:ACT().length,cells:boards,badBoards:bad,byCat:byCat,msg:BB.msg})
  })()`);
  console.log(out);
 }
 b.close()})().catch(e=>{console.log('crash '+e);process.exit(1)});
