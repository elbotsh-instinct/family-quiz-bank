
(()=>{const w=(n,f)=>{const o=window[n];if(typeof o!=='function')return;window[n]=function(){const r=o.apply(this,arguments);try{f()}catch(e){}return r}};
 w('useCh',()=>{beep(700,.09,'triangle',.4);setTimeout(()=>beep(930,.12,'triangle',.4),90)});
 w('useHint',()=>{beep(700,.09,'triangle',.4);setTimeout(()=>beep(930,.12,'triangle',.4),90)});
 w('change',()=>{beep(520,.07,'triangle',.35);setTimeout(()=>beep(640,.09,'triangle',.35),80)});
 w('undo',()=>{beep(420,.08,'triangle',.3);setTimeout(()=>beep(320,.1,'triangle',.3),80)})})();
