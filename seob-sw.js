/* SMETRIC offline v60: root cache covers home and all four modules. */
const CACHE='smetric-offline-v294-fast-home';
const CORE=["./sarch-text-entry-v285.js","./sarch-pen-v283.js","./sarch-mybox-files-v282.js","./sarch-home-shinchan-v250.css","./sarch-ink-v233.js","./sarch-ink-v233.css","./sarch-shinchan-tilt-survey.jpg","./sarch-totodile-158.png","./sarch-theme-v214.js?v=294","./sarch-theme-v214.css?v=294","./sarch-v214-pokemon-background.webp","./sarch-v204-shinchan-atlas.webp","./sarch-v204-pokemon-atlas.webp","./sarch-v204-digimon-atlas.webp","./sarch-v204-marvel-atlas.webp","./sarch-v202-shin-scene-0.webp","./sarch-v202-shin-scene-1.webp","./sarch-v202-shin-scene-2.webp","./sarch-v202-shin-scene-3.webp","./sarch-theme-shinchan-0.webp","./sarch-theme-shinchan-1.png","./sarch-theme-shinchan-2.png","./sarch-theme-shinchan-3.webp","./sarch-theme-shinchan-4.png","./sarch-theme-pokemon-0.png","./sarch-theme-pokemon-1.png","./sarch-theme-pokemon-2.png","./sarch-theme-pokemon-3.png","./sarch-theme-pokemon-4.png","./sarch-theme-pokemon-5.png","./sarch-theme-pokemon-6.png","./sarch-theme-pokemon-7.png","./sarch-theme-digimon-0.png","./sarch-theme-digimon-1.png","./sarch-theme-digimon-2.png","./sarch-theme-digimon-3.png","./sarch-theme-marvel-0.jpg","./sarch-theme-marvel-1.jpg","./sarch-theme-marvel-2.jpg","./sarch-theme-marvel-3.jpg","./sarch-global-theme-v206.css?v=246","./sarch-global-theme-v217.js?v=244","./sarch-fandom-v198.css","./sarch-home-art-v198.css","./sarch-home-art-v197.css","./sarch-brand-v196.css","./sarch-report-mark.svg","./sarch-shell-v145.css?v=147","./sarch-shell-v145.js?v=145","./sarch-drawing-tools-v144.css?v=248","./sarch-drawing-tools-v144.js?v=248","./recovery-v92.js?v=143","./sarch-workspace-v142.css?v=143","./sarch-transfer-v156.js?v=156","./sarch-defect-status-v157.js?v=294","./sarch-repair-xlsx-v172.js?v=189","./sarch-repair-exceljs-v190.js?v=255","./survey/vendor/exceljs.min.js?v=190","./sarch-workspace-v142.js?v=161","./sarch-home-v139.css","./sarch-home-v139.css?v=139","./sarch-home-v139.js","./sarch-home-v139.js?v=139","./sarch-theme.css?v=108","./sarch-icon.svg?v=196","./smetric-icon-180.png?v=196","./smetric-icon-192.png?v=196","./smetric-icon-512.png?v=196","./sarch-quick-nav-v139.css","./sarch-quick-nav-v139.js","./sarch-layout-v135.css?v=143","./sarch-layout-v135.js?v=143","./","./index.html","./receive.html","./manifest.webmanifest","./sarch-theme.css","./sarch-unified-v121.css","./sarch-icon.svg","./smetric-icon-180.png","./smetric-icon-192.png","./smetric-icon-512.png","./survey/","./survey/index.html","./survey/estimate-rates-v182.js?v=182","./survey/cost-data.json","./survey/jszip.min.js","./survey/manifest.webmanifest","./survey/icon-180.png","./survey/icon-192.png","./survey/icon-512.png","./survey/photo_album_template.hwpx","./drawing/","./drawing/index.html","./schmidt/","./schmidt/index.html","./tilt/","./tilt/index.html"];
const OPTIONAL=["https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await c.addAll(CORE.map(path=>new Request(new URL(path,self.registration.scope),{cache:"reload"})));
 // PDF.js is optional: a CDN failure must not prevent offline installation.
 await Promise.allSettled(OPTIONAL.map(async u=>{let r=await fetch(u,{mode:'no-cors',cache:'reload',signal:AbortSignal.timeout(4000)});if(r.ok||r.type==='opaque')await c.put(u,r)}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('smetric-offline-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));

/* S:ARCH v152 Android Web Share Target.
   Incoming files are stored ONLY inside the origin's Cache Storage inbox.
   No upload, and no changes to any module data before user approval. */
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='POST'||new URL(req.url).pathname!==new URL('share-target',self.registration.scope).pathname)return;
 event.respondWith((async()=>{
  const destination=new URL('receive.html',self.registration.scope);
  try{
   const form=await req.formData();
   const file=form.getAll('project').find(x=>x&&typeof x.name==='string'&&typeof x.size==='number');
   if(!file)throw Error('file-missing');
   if(!file.size||file.size>300*1024*1024)throw Error('file-size');
   const id=typeof crypto.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
   const cache=await caches.open('sarch-share-inbox-v1');
   const target=new URL('inbox/'+id,self.registration.scope);
   const filename=String(file.name||'received.json').slice(0,160);
   await cache.put(target.href,new Response(file,{headers:{
    'Content-Type':'application/octet-stream',
    'X-SARCH-Filename':encodeURIComponent(filename)
   }}));
   const keys=await cache.keys();
   if(keys.length>8)await Promise.all(keys.slice(0,keys.length-8).map(key=>cache.delete(key)));
   destination.searchParams.set('id',id);
  }catch(err){
   console.warn('S:ARCH share inbox:',err);
   destination.searchParams.set('error',err&&err.message||'share-receive-failed');
  }
  return Response.redirect(destination.href,303);
 })());
});

self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);if(!['http:','https:'].includes(url.protocol))return;
 if(url.origin!==self.location.origin&&!OPTIONAL.includes(url.href))return;if(url.pathname.endsWith('/version.json')){event.respondWith(fetch(req,{cache:'no-store'}));return;}
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(req.mode==='navigate'){
   // Home is release-coherent cache-first: no network round trip before first paint.
   const root=new URL(self.registration.scope);
   if(url.pathname===root.pathname||url.pathname===root.pathname+'index.html'){
    const home=await cache.match(new URL('index.html',root).href);
    if(home&&!url.searchParams.has("sarch-refresh"))return home;
   }
   try{const net=await fetch(req,{cache:'no-cache'});if(net.ok){event.waitUntil(cache.put(req,net.clone()));return net}}catch(e){}
   return await cache.match(req,{ignoreSearch:true})||await cache.match(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname,{ignoreSearch:true})||await cache.match('./index.html');
  }
  const hit=await cache.match(req,{ignoreSearch:!url.searchParams.has("v")});if(hit)return hit;
  try{const net=await fetch(req);if(net.ok||net.type==='opaque')event.waitUntil(cache.put(req,net.clone()));return net}catch(e){return Response.error()}
 })());
});

// SMETRIC v66: respond only after essential offline assets are cached.
self.addEventListener('message',event=>{
 if(!event.data||!['SMETRIC_OFFLINE_STATUS','S:ARCH_OFFLINE_STATUS'].includes(event.data.type))return;
 const port=event.ports&&event.ports[0];if(!port)return;
 event.waitUntil((async()=>{
  try{const cache=await caches.open(CACHE);const checks=await Promise.all(CORE.map(u=>cache.match(new URL(u,self.registration.scope).href)));
   port.postMessage({version:'v294',ready:checks.every(Boolean),count:checks.filter(Boolean).length,total:CORE.length});
  }catch(e){port.postMessage({version:'v294',ready:false});}
 })());
});
