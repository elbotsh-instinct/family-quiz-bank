const {launch}=require('./cdp_freeze.js');
(async()=>{const W=+process.argv[3],H=+process.argv[4],min=+process.argv[5];const b=await launch(W,H,process.argv[2],W<800);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
const aud=`(()=>{const r={};document.querySelectorAll('body *').forEach(e=>{const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return;const b=e.getBoundingClientRect();if(b.width<2||b.height<2)return;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const f=parseFloat(cs.fontSize);if(f<${min}){const k=(e.parentElement.className||'')+' > '+e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\\s+/).join('.'):'')+' '+f;r[k]=(r[k]||0)+1}});return JSON.stringify(r)})()`;
const steps=[['home','openHome()'],['setup','openHome();hShow("main");document.querySelector(".hbtns2 button,.hnew")&&0'],['board',"sample();S.names=['فريق الصقور','فريق النمور'];save();start()"],['q',"pick(0,0)"],['qa',"toggleAns()"],['set',"openHome();hShow('set')"]];
for(const [n,c] of steps){await J(c+";0");await sl(700);console.log('##',n,await J(aud))}
b.close()})();
