// build: %%BUILD%%
// Family quiz service worker. It opens the saved game offline AND is the main updater:
// its bytes change every build, so the browser itself notices a new release even if the page code is broken.
// 9.54: the question history is keyed by question id, so a question is never served again just because its text moved
// 9.55: the cache name also carries the bank version (fq-app-<BUILD>-<bank version>), so a bank-only publish changes it too.
// 9.53: the page cache is keyed by build (fq-app-<BUILD>), so a half-finished update can never mix two builds,
// and bank.json lives in that same cache so an offline player gets the newest bank this device ever saw.
const BUILD=%%BUILD%%,BANKV='%%BANKV%%',C='fq-app-'+BUILD+'-'+BANKV,P='fq-prev',SCOPE=self.registration.scope,INDEX=SCOPE+'index.html',BANK=SCOPE+'bank.json';
const done=t=>t.length>200000&&t.lastIndexOf('</html>')>t.length-40;
const good=t=>{const m=/const APP_BUILD=(\d+)/.exec(t);return done(t)&&!!m&&+m[1]===BUILD};
const whole=t=>!!t&&done(t)&&t.indexOf('id="bbemb"')>=0;
// 1113: A BANK THAT IS NOT THIS BUILD'S BANK IS NOT THIS BUILD'S BANK. This used to accept any parseable bank with
// categories, so a page and worker fetched inside the CDN's ten-minute window could store the PREVIOUS deploy's bank
// under the new cache name (fq-app-1112-v625 holding v624, measured) and then serve it as current. The bank names its
// own version and the build writes the same one into BANKV, so the worker can tell.
const goodBank=(t,want)=>{try{const j=JSON.parse(t);return !!(j&&j.cats&&j.cats.length&&j.version===want)}catch(x){return false}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const putText=(c,u,t,ty)=>c.put(u,new Response(t,{headers:{'Content-Type':ty||'text/html; charset=utf-8'}}));
async function getIndex(){
 for(let i=0;i<3;i++){
  try{const r=await fetch(INDEX+'?b='+BUILD,{cache:'reload'});
   if(r.ok){const x=await r.text();if(good(x))return x;if(i===2&&whole(x))return x}}catch(x){}
  if(i<2)await wait(i?3000:1000)}
 return null;
}
async function getBank(){
 for(let i=0;i<2;i++){
  try{const r=await fetch(BANK+'?b='+BUILD,{cache:'reload'});
   if(r.ok){const x=await r.text();if(goodBank(x,BANKV))return x}}catch(x){}
  if(!i)await wait(1500)}
 return null;
}
self.addEventListener('install',e=>{e.waitUntil((async()=>{
 const c=await caches.open(C);
 const old=await c.match(INDEX);
 const t=await getIndex();
 if(!t)throw new Error('new index.html not ready');
 if(old)await (await caches.open(P)).put(INDEX,old.clone());
 await putText(c,INDEX,t);
 const b=await getBank();
 if(b)await putText(c,BANK,b,'application/json; charset=utf-8');
 for(const f of ['manifest.webmanifest','icon-192.png','icon-512.png']){try{const r=await fetch(SCOPE+f,{cache:'reload'});if(r.ok)await c.put(SCOPE+f,r)}catch(x){}}
 self.skipWaiting()})())});
// 10.0 (1054): THE PAGE CAN ASK THE WORKER WHAT BUILD IT IS. Without this the page could see that the site serves a
// newer build and had no way to tell whether the worker it is running is the new one, the old one, or on its way - which
// is how a browser sat on 1051 while the site served 1052 with nothing telling the player.
self.addEventListener('message',e=>{const d=e.data||{};if(d.type==='BUILD?'&&e.source)e.source.postMessage({type:'BUILD',build:BUILD,bank:BANKV});});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
 // only the cache for this build survives; every other build's page and bank go
 try{const ks=await caches.keys();for(const k of ks){if(k!==C&&k!==P&&k.indexOf('fq-app-')===0)await caches.delete(k)}}catch(x){}
 await self.clients.claim();
 for(const cl of await self.clients.matchAll({type:'window'}))cl.postMessage({type:'UPDATE_READY',build:BUILD,bank:BANKV})})())});
// One background bank refresh per activation of the page, so a cached copy is replaced by a newer one next time.
let bankBusy=false;
async function bankRefresh(){
 if(bankBusy)return;bankBusy=true;
 try{
  const r=await fetch(BANK+'?b='+Date.now(),{cache:'no-store'});
  if(r.ok){const x=await r.text();if(goodBank(x,BANKV)){const c=await caches.open(C);await putText(c,BANK,x,'application/json; charset=utf-8')}}
 }catch(x){}
 bankBusy=false;
}
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const u=new URL(q.url);if(u.origin!==location.origin)return;
 if(u.pathname.endsWith('/version.json'))return;
 if(u.pathname.endsWith('/bank.json')){e.respondWith((async()=>{
  const c=await caches.open(C);
  const m=await c.match(BANK,{ignoreSearch:true});
  e.waitUntil(bankRefresh());
  if(m)return m;
  try{const r=await fetch(q);if(r.ok){const x=await r.clone().text();if(goodBank(x,BANKV))await putText(c,BANK,x,'application/json; charset=utf-8')}return r}catch(x){return new Response('',{status:503})}})());return}
 if(q.mode!=='navigate'&&(u.pathname.endsWith('/index.html')||u.pathname.endsWith('/')))return;
 if(q.mode==='navigate'){e.respondWith((async()=>{
  const H={'Content-Type':'text/html; charset=utf-8'};
  // a saved page is only served if it is whole: a half-downloaded one has no bank, no app and no buttons,
  // and serving it from cache is what makes a device stuck. Same rule for the network copy before saving it.
  const textOf=async m=>{if(!m)return null;try{const t=await m.clone().text();return whole(t)?t:null}catch(x){return null}};
  const c=await caches.open(C);
  let t=await textOf(await c.match(INDEX));
  if(!t)t=await textOf(await (await caches.open(P)).match(INDEX));
  if(t)return new Response(t,{status:200,headers:H});
  try{const r=await fetch(q);if(!r.ok)return r;
   let x=null;try{x=await r.clone().text()}catch(e){}
   const cl=r.headers.get('content-length'),enc=r.headers.get('content-encoding');
   const lenOk=!cl||!!enc||+cl===x.length;
   if(whole(x)&&lenOk){await c.put(INDEX,new Response(x,{headers:H}));return new Response(x,{status:200,headers:H})}
   return r;
  }catch(x){return new Response('offline',{status:503})}})());return}
 e.respondWith((async()=>{const c=await caches.open(C);const m=await c.match(q,{ignoreSearch:true});if(m)return m;return fetch(q)})())});
