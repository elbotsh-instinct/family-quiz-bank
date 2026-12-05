const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
const b=await launch(390,844,process.argv[2],true);const J=b.ev;await sl(1500);
const N="مسابقة العيلة";
console.log('title',await J("document.title==APP_NAME"));
console.log('home',await J("openHome();document.getElementById('home').innerText.includes(APP_NAME)"));
await J("hShow('about');0");console.log('about',await J("document.getElementById('home').innerText.includes(APP_NAME)"));
await J("hShow('set');sxOpen('about');0");await sl(300);console.log('settings',await J("document.getElementById('home').innerText.includes(APP_NAME)"));
await J("closeHome();sample();render();0");await sl(300);console.log('setup (informational, the phone setup screen does not carry the name)',await J("document.body.innerText.includes(APP_NAME)"));
console.log('over logo',await J("OVERLOGO_CHECK=1;String(typeof overHTML)"));
await J("start();0");
// Wait for the board itself, not a fixed five seconds: on a loaded machine the board can still be drawing
// and the toolbar check then reads a page that has not been rendered yet. This is what flaked once.
for(let i=0;i<60;i++){if(await J("S.view==='board'"))break;await sl(250)}
console.log('toolbar',await J("toggleTb({stopPropagation(){}});document.querySelector('.tb .ver').innerText.includes(APP_NAME)"));
b.close()})();
