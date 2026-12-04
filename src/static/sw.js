// build: %%BUILD%%
// Family quiz service worker. It opens the saved game offline AND is the main updater:
// its bytes change every build, so the browser itself notices a new release even if the page code is broken.
// Install downloads the new index.html, checks it, and only then replaces the saved copy. The old copy stays as fq-prev.
const BUILD=%%BUILD%%,C='fq-app',P='fq-prev',SCOPE=self.registration.scope,INDEX=SCOPE+'index.html';
const done=t=>t.length>200000&&t.lastIndexOf('</html>')>t.length-40;
const good=t=>{const m=/const APP_BUILD=(\d+)/.exec(t);return done(t)&&!!m&&+m[1]===BUILD};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
self.addEventListener('install',e=>{e.waitUntil((async()=>{
 const c=await caches.open(C);const old=await c.match(INDEX);let t='';
 for(let i=0;i<3&&!t;i++){
  try{const r=await fetch(INDEX+'?b='+BUILD,{cache:'reload'});
   if(r.ok){const x=await r.text();if(good(x)||(!old&&done(x)))t=x}}catch(x){}
  if(!t&&i<2)await wait(i?3000:1000)}
 if(!t)throw new Error('new index.html not ready');
 if(old)await (await caches.open(P)).put(INDEX,old.clone());
 await c.put(INDEX,new Response(t,{headers:{'Content-Type':'text/html; charset=utf-8'}}));
 for(const f of ['manifest.webmanifest','icon-192.png','icon-512.png']){try{const r=await fetch(SCOPE+f,{cache:'reload'});if(r.ok)await c.put(SCOPE+f,r)}catch(x){}}
 self.skipWaiting()})())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();
 for(const cl of await self.clients.matchAll({type:'window'}))cl.postMessage({type:'UPDATE_READY',build:BUILD})})()));
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const u=new URL(q.url);if(u.origin!==location.origin)return;
 if(u.pathname.endsWith('/version.json')||u.pathname.endsWith('/bank.json'))return;
 if(q.mode!=='navigate'&&(u.pathname.endsWith('/index.html')||u.pathname.endsWith('/')))return;
 if(q.mode==='navigate'){e.respondWith((async()=>{const c=await caches.open(C);const m=await c.match(INDEX)||await (await caches.open(P)).match(INDEX);if(m)return m;try{const r=await fetch(q);if(r.ok)c.put(INDEX,r.clone());return r}catch(x){return new Response('offline',{status:503})}})());return}
 e.respondWith((async()=>{const c=await caches.open(C);const m=await c.match(q,{ignoreSearch:true});if(m)return m;return fetch(q)})())});
