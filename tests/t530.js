// The action registry: one listener on the document, names registered once, and one real screen driven
// through it. The screen under test is the punishment wheel, which exists in the app and is tested by t380.
const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
 let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
 ok('registry exists',await J("typeof FQ.act==='function'"));
 ok('no stray global',await J("typeof act==='undefined'&&typeof fire==='undefined'"));
 ok('duplicate name throws',await J("(()=>{try{FQ.act('wheel.spin',()=>{});return false}catch(e){return /duplicate/.test(e.message)}})()"));
 ok('empty name throws',await J("(()=>{try{FQ.act('',()=>{});return false}catch(e){return true}})()"));
 ok('non function throws',await J("(()=>{try{FQ.act('x.y','nope');return false}catch(e){return true}})()"));
 ok('names are listed',await J("FQ.act.names().includes('wheel.spin')&&FQ.act.names().includes('modal.close')"));
 await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};sample();S.names=['فريق الصقور','فريق النمور'];start();0");await sl(400);
 await J("S.view='over';S.score=[120,80];CFG.wh=true;render();0");await sl(800);
 await J("wheelOpen();0");await sl(400);
 ok('wheel markup has no inline handler',await J("!/[ \t]on[a-z]+=/.test(document.getElementById('md').innerHTML)"));
 ok('spin button is a data-action',await J("document.getElementById('whgo').getAttribute('data-action')==='wheel.spin'"));
 // a real click, not a direct call: the element was created after load, so only delegation can see it
 await J("document.getElementById('whgo').click();0");await sl(5200);
 const r=await J("JSON.stringify({res:document.getElementById('whres').textContent,btn:document.getElementById('whgo').textContent,list:wheelList()})");
 const o=JSON.parse(r);
 ok('real click spun the wheel',o.list.includes(o.res));
 ok('button offered a second spin',o.btn==='لفّة تانية');
 ok('wheel.close closes the dialog and the registry',await J("(()=>{document.querySelector('[data-action=\"wheel.close\"]').click();return !document.getElementById('md')&&!FQ.extras.isOpen('wheel')})()"));
 // data-event: a non-click action fires on its own event only
 await J("(()=>{const d=document.createElement('div');d.id='t530x';d.innerHTML='<input id=\"t530i\" data-action=\"t530.probe\" data-event=\"change\">';document.body.appendChild(d);window.__probe=0;FQ.act('t530.probe',()=>{window.__probe++});return 1})()");
 await J("document.getElementById('t530i').click();0");await sl(200);
 ok('click does not fire a change action',await J("window.__probe===0"));
 await J("(()=>{const i=document.getElementById('t530i');i.value='x';i.dispatchEvent(new Event('change',{bubbles:true}));return 1})()");await sl(200);
 ok('change fires the change action',await J("window.__probe===1"));
 ok('no page errors',await J("window.__e===''"));
 b.close();console.log(fails?'FAILED '+fails:'ACTIONS ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL t530 crashed: '+((e&&e.message)||e));const st=String((e&&e.stack)||'').split('\n').slice(0,8).join('\n');if(st)console.log(st);process.exit(1)});
