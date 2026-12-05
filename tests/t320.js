const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
const b=await launch(1600,900,process.argv[2],true);const J=b.ev;await sl(1500);
await J("sample();S.names=['فريق الصقور','فريق النمور'];save();CFG.rm=true;saveCfg();localStorage.setItem('fqeseen','{\"x\":1}');0");
await J("window.__t=null;HTMLAnchorElement.prototype.click=function(){fetch(this.href).then(r=>r.text()).then(t=>{window.__t=t;window.__fn=this.download})};bkExport();0");await sl(600);
console.log('file',await J("window.__fn+' '+(window.__t||'').length+' '+JSON.stringify(Object.keys(JSON.parse(window.__t).keys))"));
// wipe
await J("S=fresh();save();CFG.rm=false;saveCfg();localStorage.removeItem('fqeseen');0");
console.log('wiped',await J("JSON.stringify(S.names)+' '+CFG.rm"));
// bad file
await J("bkImport(new File(['{\"a\":1}'],'x.json'));0");await sl(300);console.log('bad toast',await J("document.body.innerText.includes('مش ملف نسخة')"));
// good restore
await J("window.__ok=0;bkImport(new File([window.__t],'b.json'));0");await sl(400);
console.log('ask shown',await J("!!document.querySelector('.modal, #modal, .mb')||document.body.innerText.includes('ترجّع النسخة')"));
await b.shot(SD+'/bk_confirm.png');
await J("closeModal();window.__cb();0");await sl(2500);
console.log('after',await J("JSON.stringify(S.names)+' rm='+CFG.rm+' seen='+localStorage.getItem('fqeseen')+' bank='+(S.bank?S.bank.length:0)"));
b.close()})();
