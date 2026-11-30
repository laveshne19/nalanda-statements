const SHELL='ne-shell-v2', DATA='ne-data-v2';
self.addEventListener('install',e=>{self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==SHELL&&k!==DATA).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// network first for everything (so the app and the data are always the latest); cached copy only when offline
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const u=new URL(e.request.url), store=u.pathname.endsWith('data.enc')?DATA:SHELL, key=u.pathname;
  e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r&&r.ok){const cp=r.clone();caches.open(store).then(c=>c.put(key,cp));}return r;}).catch(()=>caches.open(store).then(c=>c.match(key)).then(m=>m||caches.match(e.request,{ignoreSearch:true}))));
});
