// Backup 9.17: schemaVersion, newer backups refused, safety snapshot, undo import, share/copy
const {launch}=require('./cdp.js');const sl=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{
 const b=await launch(1000,800,process.argv[2],true);const J=b.ev;await sl(1500);
 await J("sample();S.names=['فريق الصقور','فريق النمور'];save();0");
 await J("window.__t=null;HTMLAnchorElement.prototype.click=function(){fetch(this.href).then(r=>r.text()).then(t=>{window.__t=t;window.__fn=this.download})};bkExport();0");await sl(600);
 ok('file has schemaVersion 1 and v 1',await J("(()=>{const j=JSON.parse(window.__t);return j.schemaVersion===1&&j.v===1&&j.app==='fq-backup'})()"));
 // newer schema refused, nothing changed
 await J("window.__n=JSON.parse(window.__t);window.__n.schemaVersion=2;window.__n.keys[SK]=JSON.stringify(Object.assign(JSON.parse(window.__n.keys[SK]),{names:['X','Y']}));window.__mod=0;const o=window.ask;window.ask=function(){window.__mod=1;return o.apply(this,arguments)};bkImport(new File([JSON.stringify(window.__n)],'n.json'));0");await sl(400);
 ok('newer backup refused, no confirm dialog, no snapshot',await J("window.__mod===0&&!localStorage.getItem('fqebkprev')&&document.body.innerText.includes('أحدث')"));
 // old file without schemaVersion (v1 only) is accepted
 await J("window.__o=JSON.parse(window.__t);delete window.__o.schemaVersion;window.__o.keys[SK]=JSON.stringify(Object.assign(JSON.parse(window.__o.keys[SK]),{names:['قديم','ملف']}));window.ask=function(m,l,cb){window.__cb=cb};bkImport(new File([JSON.stringify(window.__o)],'o.json'));0");await sl(400);
 ok('old file (no schemaVersion) reaches confirm',await J("typeof window.__cb==='function'"));
 await J("window.__cb();0");await sl(100);
 ok('snapshot saved before write, holds old names',await J("(()=>{const p=JSON.parse(localStorage.getItem('fqebkprev'));return JSON.parse(p.keys[SK]).names[0]==='فريق الصقور'})()"));
 ok('device data replaced',await J("JSON.parse(localStorage.getItem(SK)).names[0]==='قديم'"));
 // quota failure on snapshot aborts and changes nothing
 await J("localStorage.setItem(SK,JSON.stringify(Object.assign(JSON.parse(localStorage.getItem(SK)),{names:['باقي','هنا']})));const si=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='fqebkprev')throw new Error('quota');return si.apply(this,arguments)};window.__r=bkApply(window.__o);Storage.prototype.setItem=si;0");
 ok('snapshot failure aborts and keeps data',await J("window.__r===false&&JSON.parse(localStorage.getItem(SK)).names[0]==='باقي'"));
 // undo import path
 await J("window.__noSave=false;0");
 await J("window.__cb=null;bkUndoImport();0");await sl(200);
 await J("window.__cb();0");await sl(100);
 ok('undo restores pre-import data',await J("JSON.parse(localStorage.getItem(SK)).names[0]==='فريق الصقور'"));
 // share / copy (feature-detected); the undo reloads the page
 await sl(1800);
 ok('share hidden on non-touch/no support: bkCanShare is boolean',await J("typeof bkCanShare()==='boolean'"));
 await J("window.__sh=null;Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{value:(d)=>{window.__sh=d;return Promise.reject(Object.assign(new Error('x'),{name:'AbortError'}))},configurable:true});window.__toasts=[];const ot=window.toast;window.toast=m=>{window.__toasts.push(m)};bkShare();0");await sl(300);
 ok('share passes a json file; AbortError is silent',await J("window.__sh&&window.__sh.files[0].name.endsWith('.json')&&window.__toasts.length===0"));
 await J("Object.defineProperty(navigator,'share',{value:()=>Promise.reject(Object.assign(new Error('x'),{name:'NotAllowedError'})),configurable:true});bkShare();0");await sl(300);
 ok('other share failure tells to use download',await J("window.__toasts.some(m=>m.includes('حفظ ملف'))"));
 await J("window.__cp=null;Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp=t;return Promise.resolve()}},configurable:true});bkCopy();0");await sl(300);
 ok('copy puts valid backup JSON on the clipboard',await J("JSON.parse(window.__cp).app==='fq-backup'"));
 await J("Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true});document.execCommand=()=>true;window.__toasts=[];bkCopy();0");await sl(200);
 ok('copy fallback without clipboard API',await J("window.__toasts.some(m=>m.includes('اتنسخت'))"));
 // settings rows + sizes
 await J("openHome();hShow('set');0");await sl(500);
 await J("window.toast=window.toast;0");
 b.close();console.log(fails?'FAILED '+fails:'ALL BACKUP TESTS PASSED');process.exit(fails?1:0)})();
