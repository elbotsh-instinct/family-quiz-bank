const {launch}=require('./cdp.js');
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));const b=await launch(1280,800,process.argv[2],true);const J=b.ev;await sl(1500);
await J("window.__skipCount=1;window.__e='';window.onerror=(m)=>{window.__e+=m+';'};sample();start();0");await sl(500);
await J("document.querySelector('button').focus();window.__op=document.activeElement;S.score=[5,3];ask('تمسح؟','امسح',()=>{window.__did=1});0");await sl(200);
console.log('role',await J("document.getElementById('md').getAttribute('role')+' '+document.getElementById('md').getAttribute('aria-modal')+' labelled='+document.getElementById('md').getAttribute('aria-labelledby')"));
console.log('focus in dialog',await J("document.getElementById('md').contains(document.activeElement)+' active='+document.activeElement.className"));
// Enter must not confirm
await b.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await b.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await sl(200);
console.log('enter did not confirm',await J("!window.__did&&!!document.getElementById('md')"));
// Tab cycles inside
await J("(()=>{const k=()=>document.getElementById('md').dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));for(let i=0;i<5;i++){k();}})();0");
console.log('tab trap',await J("document.getElementById('md').contains(document.activeElement)"));
await J("closeModal();0");console.log('focus restored',await J("document.activeElement===window.__op"));
await J("toast('تمام');0");console.log('toast role',await J("document.querySelector('.fx').getAttribute('role')"));
console.log('errors',await J("window.__e"));b.close()})();
