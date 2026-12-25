import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map(
    (f) =>
      f.parentPath.slice(4).replaceAll('\\', '/').replace(/^\//, '') +
      (f.parentPath.length > 4 ? '/' : '') +
      f.name,
  )
  .sort()
// Include the worker implementation so a cache fix also rotates the cache
// when no application asset changed.
const hash = createHash('sha256').update(await readFile(new URL(import.meta.url)))
for (const path of files) hash.update(path).update(await readFile('dist/' + path))
// Pages redirects index.html to the scope root. A cached response that
// followed that redirect cannot be returned to a navigation in Chromium.
const paths = files.map((path) => (path === 'index.html' ? './' : path))
const version = hash.digest('hex').slice(0, 14)
await writeFile(
  'dist/sw.js',
  `
const base=self.registration.scope
const prefix='kanemori:'+base+':'
const name=prefix+'${version}'
const urls=${JSON.stringify(paths)}.map(f=>new URL(f,base).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(name)
 await cache.addAll(urls.map(url=>new Request(url,{
   cache:'reload',redirect:url===base?'error':'follow'
 })))
 // Recover clients running the old, broken navigation cache. Normal updates
 // still wait for open tabs to close.
 const old=await caches.match(new URL('index.html',base).href)
 if(old?.redirected)await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(base))return
 const url=req.mode==='navigate'?base:req.url
 if(!urls.includes(url))return
 event.respondWith((async()=>{
   const cached=await caches.open(name).then(cache=>cache.match(url)).catch(()=>undefined)
   if(!cached||(req.mode==='navigate'&&cached.redirected))return fetch(req)
   return cached
 })())
})`,
)
