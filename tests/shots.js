// usage: node shots.js index.html outdir vp [themes,comma]   vp = phone|tablet|tv
const {launch}=require('./cdp.js');const fs=require('fs');
const [,,file,out,vp,thArg,onlyArg]=process.argv;const ONLY=onlyArg?onlyArg.split(','):null;const V={phone:[390,844,true],phone360:[360,640,true],tablet:[820,1180,true],tv:[1920,1080,false],w1056x660:[1056,660,false],w1024x600:[1024,600,false],w1056x620:[1056,620,false],land915:[915,412,true]}[vp];
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));fs.mkdirSync(out,{recursive:true});
const b=await launch(V[0],V[1],file,V[2]);const J=b.ev;await sl(1500);
await J("(()=>{const D=Date;const T=1796400000000;class FD extends D{constructor(...a){a.length?super(...a):super(T)}static now(){return T}}window.Date=FD;try{BB.at=T}catch(e){}return 0})()");
await J("(()=>{try{localStorage.clear()}catch(e){}S.names=['الفريق 1','الفريق 2'];S.pl=[['لاعب 1','لاعب 2','لاعب 3'],['لاعب 1','لاعب 2','لاعب 3']];return 0})()");
await J("window.__skipCount=1;window.__e='';window.onerror=m=>{window.__e+=m+';'};CFG.rm=true;if(window.applyRm)applyRm();sample();start();0");
await J("(()=>{let x=12345;window.__sr=()=>{x=(x*1103515245+12345)&0x7fffffff;return x/0x7fffffff};Math.random=window.__sr;const st=document.createElement('style');st.textContent='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}';document.head.appendChild(st);return 0})()");
const known=JSON.parse(await J("JSON.stringify(THEMES.map(t=>t[0]))"));
const themes=thArg?thArg.split(','):known;
// an unknown theme name used to render whatever the page fell back to and then label the file with the wrong name
const bad=themes.filter(t=>known.indexOf(t)<0);
if(bad.length){console.error('unknown theme name(s): '+bad.join(', ')+' | known: '+known.join(', '));process.exit(2)}
const S={
 setup:"tStop();S.view='setup';S.cur=null;render();0",
 board:"tStop();S.view='board';S.cur=null;S.score=[30,20];render();0",
 question:"tStop();S.view='board';S.cur=null;pick(1,1);tStop();render();0",
 answer:"tStop();S.view='board';S.cur=null;pick(1,2);tStop();S.cur.ans=true;render();0",
 over:"tStop();S.view='over';S.cur=null;S.score=[40,25];render();0",
 mini:"tStop();S.view='board';S.cur=null;render();miniOpen();0",
 mgame:"miniOpen();MF.go('tf');0",
 settings:"openHome();hShow('set');sxOpen('app');0",
 set_snd:"openHome();hShow('set');sxOpen('snd');0",
 set_rules:"openHome();hShow('set');sxOpen('rules');0",
 set_data:"openHome();hShow('set');sxOpen('data');0",
 set_about:"openHome();hShow('set');sxOpen('about');0",
 home:"openHome();0",
 f_mode:"W.source='own';W.step='mode';S.view='setup';render();0",
 f_topics:"W.source='own';W.step='topics';S.view='setup';render();0",
 f_teams:"W.source='own';W.step='teams';S.view='setup';render();0",
 // modals: these keep the .md dialog on screen, so the confirm and dialog screens get photographed too
 md_life:["tStop();S.view='board';S.cur=null;pick(1,1);tStop();S.lf[S.cur.team].ch=1;S.cur.halved=false;render();askLf(0);0",'keep'],
 md_hint:["tStop();S.view='board';S.cur=null;pick(1,1);tStop();if(!String((S.bank[S.cur.team][S.cur.cat][S.cur.d]||{}).hint||'').trim())S.bank[S.cur.team][S.cur.cat][S.cur.d].hint='تلميح تجريبي';S.lf[S.cur.team].hint=1;render();askLf(1);0",'keep'],
 md_adj:["tStop();S.view='board';S.cur=null;render();adjUI();0",'keep'],
 md_keys:["tStop();S.view='board';S.cur=null;render();keysUI();0",'keep'],
};
for(const th of [themes[0],...themes]){await J(`setTheme('${th}');0`);
 for(const [n,v] of Object.entries(S)){if(ONLY&&!ONLY.includes(n))continue;const keep=Array.isArray(v),code=keep?v[0]:v;
  try{await J("(()=>{try{if(typeof miniClose==='function')miniClose()}catch(e){}document.querySelectorAll('#mini').forEach(e=>e.remove());return 0})()")}catch(e){}try{await J("(()=>{try{document.getElementById('home')&&document.getElementById('home').remove();W.step='mode'}catch(e){};"+(keep?"":"document.querySelectorAll('.md').forEach(e=>e.remove());")+"return 0})()");}catch(e){}
  try{await J('(()=>{let x=12345;Math.random=()=>{x=(x*1103515245+12345)&0x7fffffff;return x/0x7fffffff};return 0})()');await J(code)}catch(e){console.log('ERR',th,n,(String(e).match(/description":"[^\\]*/)||[''])[0].slice(0,160))}
  await sl(450);await b.shot(`${out}/${vp}_${th}_${n}.png`);}
}
console.log('done',vp,themes.length,'themes errs:',await J("window.__e"));b.close()})();
