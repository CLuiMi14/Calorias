const VERSION='calorias-v33';
const FILES=['./','index.html','styles.css','medidas.js','guardar.js','mantenimiento.js','actualizacion.js','luilab-firma.js','mant-config.js','grafico.js','plan.js','voz.js','app.js','manifest.webmanifest','icon-192.png','icon-512.png','data/curated.json','data/off_cl.json','data/usda.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
// Solo borra cachés propias (calorias-*): las demás apps del mismo dominio usan las suyas.
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('calorias-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const _alBuscar = e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(e.request,cp))}return res}).catch(()=>e.request.mode==='navigate'?caches.match('index.html'):Response.error())))};
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.waitUntil(ensure().catch(() => {})); _alBuscar(e); });

// Autorreparación: si el navegador borró archivos guardados, se bajan de nuevo al abrir la app con internet.
async function ensure(){const c=await caches.open(VERSION);const falta=[];for(const u of FILES)if(!(await c.match(u)))falta.push(u);await Promise.allSettled(falta.map(u=>c.add(new Request(u,{cache:'reload'}))))}
// Aviso de actualización: permite activar de inmediato una versión nueva que esté esperando.
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
