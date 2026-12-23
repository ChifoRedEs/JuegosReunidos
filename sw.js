// Guía GTA 6: service worker. Cambia VERSION en cada actualización.
const VERSION='1.27.0',PRE='guia-gta6-',APP=PRE+VERSION;
const BASE=['./','index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
// Solo borra las cachés de esta guía: en github.io el dominio se comparte con otras apps
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith(PRE)&&n!==APP).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const u=new URL(q.url);
if(u.origin!==location.origin)return;
if(q.mode==='navigate'){e.respondWith((async()=>{const c=await caches.open(APP),m=await c.match('./');
const red=fetch(q).then(r=>{if(r.ok)c.put('./',r.clone());return r});if(!m)return red;red.catch(()=>{});
return Promise.race([red.then(r=>r.ok?r:m).catch(()=>m),new Promise(s=>setTimeout(()=>s(m),2500))])})());return}
e.respondWith(caches.open(APP).then(async c=>await c.match(q)||fetch(q)))});
