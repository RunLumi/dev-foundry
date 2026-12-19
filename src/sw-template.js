// Generated release constants precede this source. Scope: /dev-tools/ only.
const CACHE_PREFIX='lumi-dev-offline-v1-';
const CACHE_NAME=CACHE_PREFIX+RELEASE;
const PATHS=new Set(ASSETS.map(a=>a.path));
async function digest(buffer){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(x=>x.toString(16).padStart(2,'0')).join('')}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE_NAME);
 try{
  for(let i=0;i<ASSETS.length;i+=6){
   const results=await Promise.allSettled(ASSETS.slice(i,i+6).map(async asset=>{
    const req=new Request(new URL(asset.path,self.location.origin),{credentials:'omit',cache:'reload',redirect:'error'});
    const res=await fetch(req);
    if(!res.ok||res.redirected||res.type!=='basic'||res.headers.get('vary')?.includes('*'))throw Error('Asset unavailable: '+asset.path);
    const bytes=await res.clone().arrayBuffer();
    if(bytes.byteLength!==asset.bytes||await digest(bytes)!==asset.sha256)throw Error('Asset integrity mismatch: '+asset.path);
    await cache.put(req,res);
   }));
   const failed=results.find(x=>x.status==='rejected');if(failed)throw failed.reason;
  }
 }catch(e){await caches.delete(CACHE_NAME);throw e}
 // Do not skipWaiting: existing tabs keep the old release until they close.
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 const path=selectCachePath({method:event.request.method,origin:u.origin,pathname:u.pathname,query:[...u.searchParams.entries()]},self.location.origin,PATHS,PUBLIC_SCENARIOS);
 if(!path||event.request.headers.has('range'))return;
 event.respondWith((async()=>await caches.match(new URL(path,self.location.origin).href,{cacheName:CACHE_NAME,ignoreVary:true})||fetch(event.request))());
});
