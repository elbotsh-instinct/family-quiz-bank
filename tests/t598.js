// t598: the mini-game content lists are pinned. A list of topics, words or letters is content, and content that
// shrinks silently is a defect no geometry test can see: between the live 9.85 and the 9.86 that shipped, the مزاد
// topic list went from 47 entries to 44, and only an auditor diffing the two live pages caught it.
//
// What it proves: every list in the shipped page is exactly the set recorded in tests/fixtures/mini-content.json, in
// order, and no list repeats an entry. It reads the page's own bytes (the file, or the URL it is given), so it
// measures the artifact that ships rather than a module on disk. What it cannot prove: that a topic is a good
// topic, or that two differently worded topics are not the same subject to a player. Only that nothing moved
// without someone writing it down.
//
// A deliberate change updates the fixture in the same commit, which is the record of the decision:
//   node tests/t598.js <dist/index.html> --write
// A run without --write is the contract. FQ_PLANT=droptopic drops one topic before measuring, which must fail.
require('./crashguard.js'); // 10.3 (1068): a run that dies says CRASH, not silence - see the file
const fs=require('fs'),path=require('path');
const PG = require('./plantguard.js');
const FIX=path.join(__dirname,'fixtures','mini-content.json');
const LISTS=['BIDT','MARAT','MQS','TFS','CHL','WHOW','BUSC','BUSL'];
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const readPage=async p=>p.startsWith('http')?(await fetch(p)).text():fs.readFileSync(p,'utf8');
const parseList=(src,name)=>{
  const m=src.match(new RegExp('const '+name+' = \\[([\\s\\S]*?)\\n\\];'));
  if(!m) return null;
  try{ return Function('return ['+m[1]+']')() }catch(e){ return null }
};
(async()=>{
  const PAGE=process.argv[2];const WRITE=process.argv.includes('--write');
  if(!PAGE){console.log('FAIL no page given');process.exit(1)}
  const src=await readPage(PAGE);
  const got={};
  for(const n of LISTS) got[n]=parseList(src,n);
  if(process.env.FQ_PLANT==='droptopic'){
    PG.guardEnv('FQ_PLANT', process.env.FQ_PLANT || '');
    // 10.3 (1068): the plant must actually shorten the list it claims to shorten
    const had=Array.isArray(got.BIDT)?got.BIDT.length:-1;
    if(Array.isArray(got.BIDT)) got.BIDT=got.BIDT.slice(0,got.BIDT.length-1);
    const now=Array.isArray(got.BIDT)?got.BIDT.length:-1;
    PG.assertApplied(had>0&&now===had-1,'droptopic',{before:had,after:now});
  }
  const missing=LISTS.filter(n=>!Array.isArray(got[n]));
  ok('every content list is in the page ('+LISTS.length+' lists, '+missing.length+' missing'+(missing.length?': '+missing.join(' '):'')+')',missing.length===0);
  if(WRITE){fs.writeFileSync(FIX,JSON.stringify(got,null,1)+'\n');console.log('WROTE '+FIX);process.exit(missing.length?1:0)}
  if(!fs.existsSync(FIX)){console.log('FAIL no fixture at '+FIX+' (run with --write once, and review the diff)');process.exit(1)}
  const want=JSON.parse(fs.readFileSync(FIX,'utf8'));
  for(const n of LISTS){
    // entries can be a plain string or a pair, so they are compared by their JSON form rather than by reference
    const key=x=>JSON.stringify(x);
    const a=(got[n]||[]).map(key),w=(want[n]||[]).map(key);
    const gone=w.filter(x=>!a.includes(x)),added=a.filter(x=>!w.includes(x));
    const show=v=>v.slice(0,3).join(' / ').slice(0,120);
    ok(n+' is exactly the pinned set ('+a.length+' of '+w.length+(gone.length?', gone: '+show(gone):'')+(added.length?', added: '+show(added):'')+')',
       a.length===w.length&&gone.length===0&&added.length===0&&a.every((x,i)=>x===w[i]));
    const dup=a.filter((x,i)=>a.indexOf(x)!==i);
    ok(n+' repeats nothing ('+(dup.length?show(dup):'none')+')',dup.length===0);
  }
  console.log(fails?'FAILED '+fails:'MINI CONTENT PINNED');
  process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL t598 crashed: '+((e&&e.message)||e));process.exit(1)});
