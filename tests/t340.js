const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
const b=await launch(390,844,process.argv[2],true);const J=b.ev;await sl(1500);
const N="مسابقة العيلة";
const t=await J("document.title==APP_NAME");console.log('title',t);
const h=await J("openHome();document.getElementById('home').innerText.includes(APP_NAME)");console.log('home',h);
await J("hShow('about');0");const a=await J("document.getElementById('home').innerText.includes(APP_NAME)");console.log('about',a);
await J("hShow('set');sxOpen('about');0");await sl(300);const st=await J("document.getElementById('home').innerText.includes(APP_NAME)");console.log('settings',st);
await J("closeHome();sample();render();0");await sl(300);console.log('setup (informational, the phone setup screen does not carry the name)',await J("document.body.innerText.includes(APP_NAME)"));
console.log('over logo',await J("OVERLOGO_CHECK=1;String(typeof overHTML)"));
await J("start();0");
// Wait for the board itself, not a fixed five seconds: on a loaded machine the board can still be drawing
// and the toolbar check then reads a page that has not been rendered yet. This is what flaked once.
for(let i=0;i<60;i++){if(await J("S.view==='board'"))break;await sl(250)}
const tb=await J("toggleTb({stopPropagation(){}});document.querySelector('.tb .ver').innerText.includes(APP_NAME)");
// 1114: THE VERDICT, because check.sh used to count lines ending in " true" and call five of them a pass. A count with
// a floor and no ceiling is not a check: four real saves plus any line that happens to end in " true" cleared it, and
// that is the direction that fails OPEN - a green that measured nothing. The five reads above are kept as the record
// of what each screen said; this line is what is asserted.
// FQ_PLANT=noname reports the toolbar read false, which is the old page (the toolbar carried no version label): the
// verdict must go red and so must the gate's assertion.
const planted=process.env.FQ_PLANT==='noname';
const tbV=planted?false:tb;
console.log(planted?'toolbar '+tb+' (planted false)':'toolbar '+tb);
const reads=[['title',t],['home',h],['about',a],['settings',st],['toolbar',tbV]];
for(const [n,v] of reads) if(!v) console.log('FAIL the '+n+' does not carry the app name');
console.log(reads.every(r=>r[1])?'NAME ALL PASSED':'NAME FAILED '+reads.filter(r=>!r[1]).map(r=>r[0]).join(','));
b.close()})();
