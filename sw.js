// Family quiz service worker: opens the saved game offline. The game updates itself (see app update code in index.html).
const C='fq-app',SCOPE=self.registration.scope,INDEX=SCOPE+'index.html';
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(C);if(!(await c.match(INDEX))){const r=await fetch(INDEX,{cache:'reload'});if(r.ok)await c.put(INDEX,r)}
 for(const f of ['manifest.webmanifest','icon-192.png','icon-512.png']){try{const r=await fetch(SCOPE+f,{cache:'reload'});if(r.ok)await c.put(SCOPE+f,r)}catch(x){}}self.skipWaiting()})())});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const u=new URL(q.url);if(u.origin!==location.origin)return;
 if(u.pathname.endsWith('/version.json')||u.pathname.endsWith('/bank.json'))return;
 if(q.mode!=='navigate'&&(u.pathname.endsWith('/index.html')||u.pathname.endsWith('/')))return;
 if(q.mode==='navigate'){e.respondWith((async()=>{const c=await caches.open(C);const m=await c.match(INDEX);if(m)return m;try{const r=await fetch(q);if(r.ok)c.put(INDEX,r.clone());return r}catch(x){return new Response('offline',{status:503})}})());return}
 e.respondWith((async()=>{const c=await caches.open(C);const m=await c.match(q,{ignoreSearch:true});if(m)return m;return fetch(q)})())});
