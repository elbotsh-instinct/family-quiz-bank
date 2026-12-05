const {launch}=require('./cdp.js');const SD=require('os').tmpdir()+'/fqshots';const sl=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{for(const [n,w,h,m] of [['phone',390,844,true],['tablet',820,1180,true],['tv',1920,1080,false]]){
 const b=await launch(w,h,process.argv[2],m);const J=b.ev;await sl(1500);
 await J("sample();save();localStorage.setItem('fqebkprev',JSON.stringify({at:'2026-12-04T18:00:00Z',ver:'9.16',keys:{}}));Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{value:()=>Promise.resolve(),configurable:true});window.bkCanShare=()=>true;0");
 await J("openHome();hShow('set');sxOpen('data');0");await sl(600);
 await J("document.querySelector('[data-k=bke]').scrollIntoView({block:'start'});0");await sl(400);
 console.log(n,JSON.stringify(await J("[...document.querySelectorAll('[data-k=bke],[data-k=bks],[data-k=bkc],[data-k=bki],[data-k=bku]')].map(r=>{const bt=r.querySelector('button');const x=bt.getBoundingClientRect();return r.dataset.k+':'+Math.round(x.width)+'x'+Math.round(x.height)+' f'+getComputedStyle(r.querySelector('small')).fontSize})")));
 await b.shot(SD+'/backup917_'+n+'.png');b.close();await sl(500)}})();
