/* Grid Patrol service worker, build m10-fca8e33f87. Network-first for the page (new rounds always show), cache-first for build files and campus GLBs; old build caches are deleted on activate. ?nosw on the page unregisters it. */
const V='gp-m10-fca8e33f87',PRE=['./','./game.fca8e33f87.html','./gp8lib.436f9afd.js','./basis-8a04c3ad/basis_transcoder.js','./basis-8a04c3ad/basis_transcoder.wasm','./apple-touch-icon.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(PRE)).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('gp-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.endsWith('/sw.js'))return;
 if(r.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('/index.html')){e.respondWith(fetch(r).then(s=>{if(s.ok){const c=s.clone();caches.open(V).then(k=>k.put('./',c))}return s}).catch(()=>caches.open(V).then(k=>k.match('./')).then(m=>m||Response.error())));return}
 if(/\.(glb|wasm|js|html|png|txt)$/.test(u.pathname)){e.respondWith(caches.open(V).then(k=>k.match(r).then(m=>m||fetch(r).then(s=>{if(s.ok&&s.status===200)k.put(r,s.clone());return s}))))}});
