// usage: node styles.js index.html out.json [themes]  -> computed-style snapshot (tablet 820x1180), incl. forced hover/focus-visible/active on sample controls
const {launch}=require('./cdp.js');const fs=require('fs');
const [,,file,out,thArg,VW,VH]=process.argv;
const P=['color','background-color','background-image','box-shadow','border-top-color','border-top-width','border-top-left-radius','opacity','font-size','font-weight','line-height','letter-spacing','padding-top','padding-right','margin-top','margin-bottom','width','height','display','transform','outline-color','outline-width','outline-offset','text-shadow','filter','backdrop-filter','cursor','position','z-index'];
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
const b=await launch(+VW,+VH,file,true);const J=b.ev;await sl(1500);
await J("(()=>{const D=Date;const T=1796400000000;class FD extends D{constructor(...a){a.length?super(...a):super(T)}static now(){return T}}window.Date=FD;try{BB.at=T}catch(e){}window.__skipCount=1;CFG.rm=true;if(window.applyRm)applyRm();sample();start();let x=12345;Math.random=()=>{x=(x*1103515245+12345)&0x7fffffff;return x/0x7fffffff};const st=document.createElement('style');st.textContent='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}';document.head.appendChild(st);return 0})()");
let themes=thArg?thArg.split(','):JSON.parse(await J("JSON.stringify(THEMES.map(t=>t[0]))"));if(!thArg)themes=themes.concat(['warm+light','tiles+light','lantern+light']);
const SC={
 setup:"tStop();S.view='setup';S.cur=null;render();0",
 board:"tStop();S.view='board';S.cur=null;S.score=[30,20];render();0",
 question:"tStop();S.view='board';S.cur=null;pick(1,1);tStop();render();0",
 q_tl1:"tStop();S.view='board';S.cur=null;pick(1,1);tStop();render();document.querySelector('.qtext').className='text qtext tl1';0",
 q_tl2:"tStop();S.view='board';S.cur=null;pick(1,1);tStop();render();document.querySelector('.qtext').className='text qtext tl2';0",
 answer:"tStop();S.view='board';S.cur=null;pick(1,2);tStop();S.cur.ans=true;render();0",
 over:"tStop();S.view='over';S.cur=null;S.score=[40,25];render();0",
 mini:"tStop();S.view='board';S.cur=null;render();miniOpen();0",
 home:"openHome();0",
 set_app:"openHome();hShow('set');sxOpen('app');0",
 set_data:"openHome();hShow('set');sxOpen('data');0",
 f_topics:"W.source='own';W.step='topics';S.view='setup';render();0",
};
const SNAP=`(()=>{const r=[];document.querySelectorAll('body *').forEach(e=>{const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||e.classList.contains('cf'))return;const rc=e.getBoundingClientRect();if(!rc.width||!rc.height)return;let t=0;e.childNodes.forEach(n=>{if(n.nodeType===3&&n.textContent.trim())t+=n.textContent.trim().length});if(!t)return;let o=(e.className&&typeof e.className==='string')?e.className.trim().split(/\\s+/).join('.'):'';r.push([e.tagName.toLowerCase()+(o?'.'+o:''),parseFloat(cs.fontSize),t,Math.round(rc.height)])});return JSON.stringify(r)})()`;
const res={};
for(const th of themes){await J(`CFG.light=false;setTheme('${th}');applyTheme();0`);res[th]={};
 for(const [n,code] of Object.entries(SC)){
  try{await J("(()=>{try{document.getElementById('home')&&document.getElementById('home').remove();W.step='mode'}catch(e){};document.querySelectorAll('.md').forEach(e=>e.remove());return 0})()");await J(code);await sl(350);
   res[th][n]=JSON.parse(await J(SNAP));}catch(e){res[th][n]={err:String(e).slice(0,100)}}}}
fs.writeFileSync(out,JSON.stringify(res));console.log('written',out);b.close()})();
