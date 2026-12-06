// usage: node styles.js index.html out.json [themes]  -> computed-style snapshot (tablet 820x1180), incl. forced hover/focus-visible/active on sample controls
const {launch}=require('./cdp.js');const fs=require('fs');
const [,,file,out,thArg]=process.argv;
const P=['color','background-color','background-image','box-shadow','border-top-color','border-top-width','border-top-left-radius','opacity','font-size','font-weight','line-height','letter-spacing','padding-top','padding-right','margin-top','margin-bottom','width','height','display','transform','outline-color','outline-width','outline-offset','text-shadow','filter','backdrop-filter','cursor','position','z-index'];
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
const b=await launch(820,1180,file,true);const J=b.ev;await sl(1500);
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
const SNAP=`(()=>{const P=${JSON.stringify(P)};const r=[];let i=0;document.querySelectorAll('body *').forEach(e=>{const cs=getComputedStyle(e);if(cs.display==='none'||e.classList.contains('cf'))return;const rc=e.getBoundingClientRect();if(!rc.width&&!rc.height)return;const sig=(i++)+'|'+e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\\s+/).filter(c=>c!=='fan').join('.'):'');r.push(sig+'='+P.map(p=>cs.getPropertyValue(p)).join('~'))});return r})()`;
const res={};
await b.send('DOM.enable');await b.send('CSS.enable');
for(const th of ['warm',...themes]){{const [tb,lt]=th.split('+');await J(`CFG.light=${lt==='light'};setTheme('${tb}');applyTheme();0`);}res[th]={};
 for(const [n,code] of Object.entries(SC)){
  try{await J("(()=>{try{document.getElementById('home')&&document.getElementById('home').remove();W.step='mode'}catch(e){};document.querySelectorAll('.md').forEach(e=>e.remove());return 0})()");await J(code);await sl(350);
   const base=await J(SNAP);const st={};
   // states on up to 3 sample controls
   const sel='button,.tile,.ftc,.sxb,[role=button]';
   const doc=await b.send('DOM.getDocument',{depth:0});const rt=doc.result.root.nodeId;
   const q=await b.send('DOM.querySelectorAll',{nodeId:rt,selector:sel});const ids=(q.result.nodeIds||[]).slice(0,3);
   for(const [ix,id] of ids.entries()){for(const ps of [['hover'],['focus','focus-visible'],['active']]){
     await b.send('CSS.forcePseudoState',{nodeId:id,forcedPseudoClasses:ps});
     const v=await b.send('CSS.getComputedStyleForNode',{nodeId:id});
     const m={};(v.result.computedStyle||[]).forEach(x=>{if(P.includes(x.name))m[x.name]=x.value});
     st[ix+':'+ps.join('+')]=P.map(p=>m[p]).join('~');
     await b.send('CSS.forcePseudoState',{nodeId:id,forcedPseudoClasses:[]});}}
   res[th][n]={base,states:st};
  }catch(e){res[th][n]={err:String(e).slice(0,100)}}}}
if(thArg&&!thArg.split(',').includes('warm'))delete res.warm;fs.writeFileSync(out,JSON.stringify({props:P,res}));console.log('written',out,Object.keys(res).length,'themes');b.close()})();
