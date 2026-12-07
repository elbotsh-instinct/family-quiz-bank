// t567: "team X" sentences never double the word: «دور فريق الفريق 2» was printed for the default team name.
// teamRef(t) is the one helper that adds the word «فريق» to a name, and only when the name does not already start with
// it («فريق» or «الفريق»). The three mini-game strings that used to carry the word themselves (turn, playing, time up)
// are checked with default names, with a name that already says «فريق», and with a plain name.
// What it cannot prove: every screen that prints a team name, only the helper and the sentences built from it.
const {launch}=require('./cdp.js');
const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
process.on('uncaughtException',e=>{console.log('FAIL uncaught: '+e.message);process.exit(1)});
(async()=>{
 const b=await launch(412,915,process.env.FQ_PAGE||'/tmp/w/repo/dist/index.html',true);const J=b.ev;await sl(1500);
 const cases=[[['',''],'default names'],[['فريق النجوم','الصقور'],'one name already says فريق'],[['النجوم','الصقور'],'plain names'],[['الفريق الأحمر','x'],'name starts with الفريق']];
 for(const [names,label] of cases){
  const r=JSON.parse(await J(`(()=>{S.names=${JSON.stringify(names)};const o=[];for(const t of [0,1]){const strip=h=>h.replace(/<[^>]+>/g,'');
   o.push(strip(STR('mini.who.turn',{team:teamRef(t)})),strip(STR('mini.who.playing',{team:teamRef(t),score:3})),strip(STR('mini.who.time_up',{team:teamRef(t)})))}
   return JSON.stringify(o)})()`));
  const dbl=r.filter(x=>/فريق\s+(ال)?فريق/.test(x));
  const once=r.every(x=>/فريق/.test(x));
  ok(label+': no doubled word, the word is present ('+r.slice(0,3).join(' | ')+')',dbl.length===0&&once);
 }
 console.log(fails?'FAILED '+fails:'TEAM WORD ALL PASSED');process.exit(fails?1:0)})();
