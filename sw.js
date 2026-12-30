const cacheName='pace-trainer';
const root=self.registration.scope;
const files=['./','manifest.json','icon-180.png','icon-192.png','icon-512.png',
 'barlow400.woff2','barlow500.woff2','barlow600.woff2','condensed700.woff2','condensed800.woff2'];
const keys=new Set(files.map(file=>new URL(file,root).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll([...keys].map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||!url.href.startsWith(root))return;
 const refresh=url.searchParams.has('refresh');
 url.search='';
 const key=url.href===root+'index.html'?root:url.href;
 if(!keys.has(key))return;
 const cache=caches.open(cacheName).catch(()=>null);
 const saved=cache.then(c=>c?.match(key)).catch(()=>null);
 if(key.endsWith('.woff2')){event.respondWith(saved.then(r=>r||fetch(request)));return}
 const network=fetch(request,{cache:refresh?'no-store':'no-cache'}).catch(()=>null);
 event.waitUntil(network.then(async response=>{
  if(response?.ok&&!response.redirected){
   const copy=response.clone();
   await (await cache)?.put(key,copy);
  }
 }).catch(()=>{}));
 event.respondWith((async()=>{
  const timeout=new Promise(resolve=>setTimeout(resolve,3000,null));
  const response=await Promise.race([network,timeout]);
  if(response?.ok)return response;
  const fallback=await saved;
  if(!fallback)return response||await network||Response.error();
  if(!refresh)return fallback;
  const headers=new Headers(fallback.headers);
  headers.set('X-Pace-Offline','1');
  return new Response(fallback.body,{headers});
 })());
});
