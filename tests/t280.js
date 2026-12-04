const {launch}=require('./cdp_freeze.js');
(async()=>{const W=+process.argv[3],H=+process.argv[4],out=process.argv[5];const b=await launch(W,H,process.argv[2],W<800);const sl=ms=>new Promise(r=>setTimeout(r,ms));const J=e=>b.ev(e);
await sl(1500);console.log('ok',await J("ROOM.ok+' '+Object.keys(ROOM.urls)"));
await J("openHome();localStorage.getItem('x');setRoomStyle('img');0");await sl(600);console.log(await J("document.querySelectorAll('.hscene image').length"));await b.shot(out+'_img.png');
await J("openHome();hShow('set');sxOpen('app');0");await sl(600);await J("document.querySelector('.sxrp').scrollIntoView({block:'center'})");await sl(300);await b.shot(out+'_set.png');
b.close()})();
