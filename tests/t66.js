const {launch}=require('./cdp.js');const fs=require('fs');
(async()=>{let b=await launch(1280,800,process.argv[2],true);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
const CANDS=[process.env.FQ_FINAL_BANK,'final_bank.json','../final_bank.json'].filter(Boolean);
const BANKP=CANDS.find(p=>{try{return fs.existsSync(p)}catch(e){return false}});
if(!BANKP){console.log('SKIP t66: no final_bank.json anywhere in '+CANDS.join(', ')+' (a real bank file is not published; set FQ_FINAL_BANK to run this test)');return}
const fb=fs.readFileSync(BANKP,'utf8');
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};window.__blob=null;const OB=Blob;window.Blob=function(p,o){window.__blob=p[0];return new OB(p,o)};HTMLAnchorElement.prototype.click=function(){};0");
await J("(()=>{const fb="+fb+";S.bank=normBank(fb);S.names=['فريق الأبطال','فريق النجوم'];S.pl=[['أ','ب'],['ج','د','هـ','و']];S.chal=true;save()})();0");
console.log('exp',await J("exportFinal();document.getElementById('exr').innerText.slice(0,150)"));
const h=await J("window.__blob");fs.writeFileSync(require('path').join(require('os').tmpdir(),'fq-exported.html'),h);console.log('size',h&&h.length,'slice='+((h.indexOf('const TYS=')-h.indexOf('const SAMPLE=['))));
b.close();
if(!h)return;
b=await launch(1280,800,'/tmp/w/exported.html',true);const J2=e=>b.ev(e);
await J2("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};0");
console.log('view',await J2("S.view+' names='+S.names+' pl='+JSON.stringify(S.pl)+' chal='+S.chal+' hasEditor='+(typeof pasteBox!=='undefined')+' txt='+/ابدأ المسابقة/.test(document.body.innerText)+' edTab='+/نسخة التحرير|استيراد/.test(document.body.innerText)+' leak='+document.documentElement.outerHTML.includes('عاصمة')"));
await b.shot('/downloads/shots/ex1.png');
await J2("start()");await sl(200);
let n=0;while(await J2("S.view")==='board'&&n<60){await J2("(()=>{for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[S.turn][c][d]){pick(c,d);return}})()");await J2("award()");n++}
console.log('played',n,await J2("S.view+' '+S.score+' e='+window.__e+' done '+done(0)+','+done(1)+' players '+player(0)+','+player(1)"));
b.close()})();
