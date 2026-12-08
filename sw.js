// Network-first; cache only the app shell. API calls (supabase.co) are never cached.
const C='ibnmember-v8';
const SHELL=['./','index.html','manifest.json','icon.svg','apple-touch-icon.png','aadhaar-qr.js','chit-core.js','lib/supabase.js','lib/pako_inflate.min.js','lib/zxing.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});
