const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const fs=require('fs');fs.mkdirSync(SD,{recursive:true});
// 9.81: a relative page path resolved to a page this test was not measuring, and the export test then reported a
// missing export helper that the real page defines. The path is resolved once, here, so the test always opens the file
// it was given, whether the caller passed a relative or an absolute path.
const PAGE = require('path').resolve(process.argv[2] || 'dist/index.html');
(async()=>{let b=await launch(1280,800,PAGE,true);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
// The real bank is private and never published. The committed fixture carries the cases that break an
// exporter (a script close tag inside a question, quotes, U+2028, diacritics, emoji, an empty option, a very
// long option), so this test runs in CI instead of skipping exactly where it matters.
const path=require('path');
const CANDS=[process.env.FQ_FINAL_BANK,'final_bank.json','../final_bank.json',path.join(__dirname,'fixtures','export_bank.json')].filter(Boolean);
const BANKP=CANDS.find(p=>{try{return fs.existsSync(p)}catch(e){return false}});
if(!BANKP){if(process.env.CI){console.log('FAIL t66: no bank found anywhere in '+CANDS.join(', ')+' and CI is set, so a skip is not allowed');process.exit(1)}console.log('SKIP t66: no bank found anywhere in '+CANDS.join(', ')+' (set FQ_FINAL_BANK to run against the real bank)');return}
const fb=fs.readFileSync(BANKP,'utf8');
// 9.81: the first evaluation ran against a page that had not finished loading, and the ReferenceError read as a broken
// export path. The suite's convention is a settle wait after launch (t586, t590), so the same wait is here.
await sl(2000);
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};window.__blob=null;const OB=Blob;window.Blob=function(p,o){window.__blob=p[0];return new OB(p,o)};HTMLAnchorElement.prototype.click=function(){};0");
await J("(()=>{const fb="+fb+";S.bank=normBank(fb);S.names=['فريق الأبطال','فريق النجوم'];S.pl=[['أ','ب'],['ج','د','هـ','و']];S.chal=true;save()})();0");
console.log('exp',await J("exportFinal();document.getElementById('exr').innerText.slice(0,150)"));
// exportFinal hands the blob back after it returns, so wait for it instead of racing it.
const waitBlob=async()=>{for(let i=0;i<50;i++){const v=await J("window.__blob");if(v)return v;await sl(120)}return null};
const h=await waitBlob();
// Determinism: the same page exported twice must produce the same bytes.
await J("window.__blob=null;exportFinal();0");
const h1b=await waitBlob();
// Two exports from the same page differ by one thing on purpose: the state carries a timestamp (v). Everything
// else must be byte identical, so the check zeroes the stamp and compares the whole state.
const stamp=(x,y)=>{const g=(s)=>{const m=s.match(/atob\('([^']+)'\)/);if(!m)return null;try{return JSON.parse(Buffer.from(m[1],'base64').toString('utf8'))}catch(e){return null}};const A=g(x),B=g(y);if(!A||!B)return 'no state found in the export';const va=A.v,vb=B.v;A.v=0;B.v=0;const eq=JSON.stringify(A)===JSON.stringify(B);A.v=va;B.v=vb;return eq?'identical apart from the state stamp':'state differs at v '+va+'/'+vb};
console.log('exporttwice',h1b?stamp(h,h1b):'second export produced nothing');
fs.writeFileSync(SD+'/exported.html',h);console.log('size',h&&h.length,'slice='+((h.indexOf('const TYS=')-h.indexOf('const SAMPLE=['))));
b.close();
if(!h)return;
b=await launch(1280,800,SD+'/exported.html',true);const J2=e=>b.ev(e);
await J2("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};0");
console.log('view',await J2("S.view+' names='+S.names+' pl='+JSON.stringify(S.pl)+' chal='+S.chal+' hasEditor='+(typeof pasteBox!=='undefined')+' txt='+/ابدأ المسابقة/.test(document.body.innerText)+' edTab='+/نسخة التحرير|استيراد/.test(document.body.innerText)+' leak='+document.documentElement.outerHTML.includes('عاصمة')"));
await b.shot(SD+'/shots/ex1.png');
await J2("start()");await sl(200);
let n=0;while(await J2("S.view")==='board'&&n<60){await J2("(()=>{for(let c=0;c<7;c++)for(let d=0;d<3;d++)if(!S.used[S.turn][c][d]){pick(c,d);return}})()");await J2("award()");n++}
console.log('played',n,await J2("S.view+' '+S.score+' e='+window.__e+' done '+done(0)+','+done(1)+' players '+player(0)+','+player(1)"));
// Round trip. A byte-for-byte re-export from the exported copy is impossible on purpose: the final file
// carries no source text, so exportFinal refuses there instead of rebuilding a wrong copy. What is proved
// here is the pair that matters: the exported file opens, carries its own bank and plays, and it refuses to
// re-export with a stated reason rather than producing something different.
const exr=await J2("(()=>{try{exportFinal();return ((document.getElementById('exr')||{}).innerText||'').slice(0,80)}catch(e){return 'threw '+e.message}})()");
console.log('reexport',exr);
console.log('roundtrip refused by design',/الكود الأصلي/.test(exr)&&!await J2("!!window.__blob"));
b.close()})();
