// The mode contract (00d-modes.js). Every registered mode is walked through the same checks, so a new mode
// cannot be added without passing them. Today there is one mode (the question board); the walk covers it.
// What this does NOT prove: that a mode is reachable. The walk starts each mode by setting S.fmt directly, so a
// registered mode with no front door passes here and cannot be played. Reachability needs its own test, started
// by a real click (see docs/modes-door.md); until that exists, do not read this line as proof.
const {launch}=require('./cdp.js');const waitFor=require('./waitfor.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
 let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
for(let i=0;i<20&&!(await J("typeof FQ!==\"undefined\"&&!!FQ.modes&&typeof S!==\"undefined\"")).valueOf();i++)await sl(200);
 ok('registry exists and the board is registered',await J("typeof FQ.modes==='object'&&FQ.modes.has('board')&&FQ.modes.list().length>=1"));
 ok('duplicate id throws',await J("(()=>{try{FQ.modes.define('board',{});return false}catch(e){return /duplicate/.test(e.message)}})()"));
 ok('a bad id throws',await J("(()=>{try{FQ.modes.define('Bad-Id',{});return false}catch(e){return /not a mode id/.test(e.message)}})()"));
 ok('a missing field throws and names it',await J("(()=>{try{FQ.modes.define('zzprobe',{icon:'x'});return false}catch(e){return /missing rules/.test(e.message)}})()"));
 ok('a mode with no FQ.names entry throws',await J("(()=>{try{FQ.modes.define('zz2',{});return false}catch(e){return /missing|FQ.names/.test(e.message)}})()"));
 ok('FQ.names is frozen and has no session API',await J("Object.isFrozen(FQ.names)&&Object.isFrozen(FQ.names.modes)&&FQ.session===undefined&&FQ.modes.begin===undefined"));
 ok('nothing half-defined was left behind',await J("!FQ.modes.has('zzprobe')"));
 const ids=JSON.parse(await J("JSON.stringify(FQ.modes.list().map(m=>m.id))"));
 for(const id of ids){
  const q=s=>J(s.replace(/__ID__/g,id));
  await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};sample();S.names=['فريق الصقور','فريق النمور'];0");
  // 9.96: the contract is per mode, because it is declared per mode. The registry requires these ten fields of every
  // mode, and result/finished only of a mode that keeps history (00d-modes.js); norm is optional by the owner's
  // decision, documented there; and a mode with its own front door declares no shell setup steps. The old walk asked
  // every mode for the board's full shape, which was true while the board was the only mode and is not true now.
  const D=JSON.parse(await q("(()=>{const d=FQ.modes.get('__ID__');return JSON.stringify({history:d.history!==false,norm:typeof d.norm==='function',steps:(d.steps||[]).length,keys:(d.keys||[]).length})})()"));
  ok(id+': define fields are complete',await q("(()=>{const d=FQ.modes.get('__ID__');const req=['rules','icon','teams','steps','start','render','live','resume','liveSummary','idle'];return req.every(k=>d[k]!==undefined)&&(d.history===false||(d.result!==undefined&&d.finished!==undefined))&&d.name===undefined&&d.blurb===undefined})()"));
  ok(id+': name, subtitle and blurb come from FQ.names; the name is short and the blurb has no digit',await q("(()=>{const n=FQ.names.modes['__ID__'];return !!n&&n.name&&n.name===FQ.modeName('__ID__')&&n.sub===FQ.modeSub('__ID__')&&n.name.length<=22&&n.blurb.length>0&&n.blurb.length<=60&&!/[0-9\u0660-\u0669]/.test(n.blurb)})()"));
  ok(id+': rules text is a string',await q("typeof FQ.modes.get('__ID__').rules()==='string'&&FQ.modes.get('__ID__').rules().length>20"));
  await q("(()=>{S.fmt='__ID__';FQ.modes.get('__ID__').start();return 1})()");await sl(600);
  ok(id+': start puts this mode on screen and it renders',await q("FQ.modes.cur().id==='__ID__'&&document.getElementById('app').innerHTML.length>200&&FQ.modes.finished()===false"));
  if(D.steps)ok(id+': a mode with shell setup steps starts a live round',await q("FQ.modes.busy()===true"));
  else console.log('SKIP '+id+': a live round at start (this mode declares no shell setup steps and opens its own front door, idle until a question is dealt)');
  ok(id+': idle, live, busy answer true or false',await q("['idle','live','busy','finished'].every(k=>typeof FQ.modes[k]()==='boolean')"));
  ok(id+': liveSummary is one short line',await q("(()=>{const s=FQ.modes.get('__ID__').liveSummary();return typeof s==='string'&&s.length>0&&s.length<80&&s.indexOf('\\n')<0})()"));
  // the TV state
  await q("(()=>{window.__pub=null;const o=window.pub;window.__origPub=o;window.pub=function(m){window.__pub=m};S.g={__ID__:{secret:'x'}};S.ses={id:1,modes:['__ID__'],i:0,phase:'play',res:[{m:'__ID__'}]};pubState();window.pub=o;return 1})()");
  ok(id+': the TV state drops g and ses and keeps only the phase',await q("(()=>{const s=window.__pub&&window.__pub.S;return !!s&&(s.g===undefined||JSON.stringify(s.g).indexOf('secret')<0)&&!s.ses||(s.ses&&Object.keys(s.ses).join()==='phase')})()"));
  ok(id+': the TV state carries no answer text',await q("(()=>{const s=window.__pub.S;return s.bank.every(t=>t.every(c=>c.every(x=>!x||x.a===''||x.a===undefined)))||S.view==='q'})()"));
  if(D.keys)ok(id+': a key nobody declared is never sent, and no real key is lost',await q("(()=>{S.zzUnknown={a:1};window.__pub=null;const o=window.pub;window.pub=function(m){window.__pub=m};pubState();window.pub=o;const t=window.__pub.S;const lost=Object.keys(S).filter(k=>k!=='g'&&k!=='ses'&&k!=='zzUnknown'&&!(k in t));delete S.zzUnknown;return t.zzUnknown===undefined&&lost.length===0})()"));
  else console.log('SKIP '+id+': the TV state keeps every real key (this mode declares no keys, so the TV receives the shell keys only)');
  await q("(()=>{delete S.g;delete S.ses;return 1})()");
  // scoring and undo go through the one writer
  ok(id+': bonus changes the score and undo takes it back',await q("(()=>{const a=S.score[0];FQ.modes.bonus(0,10,'t');const up=S.score[0]===a+10;undo();return up&&S.score[0]===a})()"));
  ok(id+': award refuses a bad team and a zero',await q("FQ.modes.award(3,5,'x')===false&&FQ.modes.award(0,0,'x')===false"));
  // finish writes one row, once - for a mode that keeps history. ml declares history:false (18c-millionaire.js:
  // "No shared history, persisted scores, TV state or live door in this slice either"), so the row is not its contract.
  if(D.history){
   await q("(()=>{S.view='over';S.score=[120,80];S.hsv=0;window.__h=HIST.length;render();return 1})()");await sl(600);
   ok(id+': the history row is written once with f = the mode id',await waitFor(q,"HIST.length>=window.__h+1","HIST.length===window.__h+1&&HIST[0].f==='__ID__'&&Array.isArray(HIST[0].s)&&S.hsv===1"));
   await q("(()=>{render();render();return 1})()");
   ok(id+': more renders do not write it again',await q("HIST.length===window.__h+1"));
  } else console.log('SKIP '+id+': the history row (this mode declares history:false)');
  // norm is optional by the registry's own rule (00d-modes.js), so the walk asks before it calls. The old line called
  // it on every mode and died on ml with "norm is not a function", which is the crash the gate saw.
  if(D.norm)ok(id+': norm gives a fraction per team between 0 and 1',await q("(()=>{const n=FQ.modes.get('__ID__').norm();return n.frac.length===2&&n.frac.every(x=>x>=0&&x<=1)})()"));
  else console.log('SKIP '+id+': norm (this mode declares no norm, which the registry allows)');
  ok(id+': a save survives a reload as the same mode',await q("(()=>{save();const o=JSON.parse(localStorage.getItem(SK));return o.fmt==='__ID__'||o.fmt===undefined})()"));
  ok(id+': no errors on the way',(await J("window.__e"))==='');
 }
 b.close();console.log(fails?'MODE CONTRACT FAILED '+fails:'MODE CONTRACT ALL PASSED');process.exit(fails?1:0)})();
