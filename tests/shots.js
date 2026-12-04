// usage: node shots.js index.html outdir vp [themes,comma]   vp = phone|tablet|tv
const {launch}=require('./cdp.js');const fs=require('fs');
const [,,file,out,vp,thArg]=process.argv;const V={phone:[390,844,true],tablet:[820,1180,true],tv:[1920,1080,false]}[vp];
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));fs.mkdirSync(out,{recursive:true});
const b=await launch(V[0],V[1],file,V[2]);const J=b.ev;await sl(1500);
await J("window.__skipCount=1;window.__e='';window.onerror=m=>{window.__e+=m+';'};CFG.rm=true;if(window.applyRm)applyRm();sample();start();0");
await J("(()=>{let x=12345;window.__sr=()=>{x=(x*1103515245+12345)&0x7fffffff;return x/0x7fffffff};Math.random=window.__sr;const st=document.createElement('style');st.textContent='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}';document.head.appendChild(st);return 0})()");
const themes=thArg?thArg.split(','):JSON.parse(await J("JSON.stringify(THEMES.map(t=>t[0]))"));
const S={
 setup:"tStop();S.view='setup';S.cur=null;render();0",
 board:"tStop();S.view='board';S.cur=null;S.score=[30,20];render();0",
 question:"tStop();S.view='board';S.cur=null;pick(1,1);tStop();render();0",
 answer:"tStop();S.view='board';S.cur=null;pick(1,2);tStop();S.cur.ans=true;render();0",
 over:"tStop();S.view='over';S.cur=null;S.score=[40,25];render();0",
 mini:"tStop();S.view='board';S.cur=null;render();miniOpen();0",
 mgame:"miniOpen();MF.go('tf');0",
 settings:"openHome();hShow('set');sxOpen('app');0",
};
for(const th of [themes[0],...themes]){await J(`setTheme('${th}');0`);
 for(const [n,code] of Object.entries(S)){try{await J("(()=>{try{document.getElementById('home')&&document.getElementById('home').remove()}catch(e){};document.querySelectorAll('.md').forEach(e=>e.remove());return 0})()");}catch(e){}
  try{await J('(()=>{let x=12345;Math.random=()=>{x=(x*1103515245+12345)&0x7fffffff;return x/0x7fffffff};return 0})()');await J(code)}catch(e){console.log('ERR',th,n,(String(e).match(/description":"[^\\]*/)||[''])[0].slice(0,160))}
  await sl(450);await b.shot(`${out}/${vp}_${th}_${n}.png`);}
}
console.log('done',vp,themes.length,'themes errs:',await J("window.__e"));b.close()})();
