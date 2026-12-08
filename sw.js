const CACHE='aqvero-shell-v8';
const CORE=['/','/index.html','/styles.css','/script.js','/manifest.webmanifest','/icons/aqvero-fresh-tech.svg'];
const PRIVATE_PREFIXES=['/api/','/auth/','/functions/'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aqvero-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  if(PRIVATE_PREFIXES.some(prefix=>url.pathname.startsWith(prefix))||url.search)return;
  event.respondWith(
    fetch(req).then(response=>{
      const policy=(response.headers.get('Cache-Control')||'').toLowerCase();
      if(response.ok&&!policy.includes('no-store')&&!policy.includes('private')){
        const copy=response.clone();
        event.waitUntil(caches.open(CACHE).then(cache=>cache.put(req,copy)));
      }
      return response;
    }).catch(()=>caches.match(req).then(cached=>{
      if(cached)return cached;
      if(req.mode==='navigate')return caches.match('/');
      return Response.error();
    }))
  );
});
